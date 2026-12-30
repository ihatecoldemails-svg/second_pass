const $ = (id) => document.getElementById(id);

const MEANINGS = {
  "Fail": "You couldn't explain your own code.",
  "No Hire": "You know the basics, but the follow-ups found gaps.",
  "Lean Hire": "Solid, with a few gaps.",
  "Strong Hire": "Clear and correct, even under pressure.",
};

const TITLES = {
  approach: "Approach",
  complexity: "Complexity",
  edge_cases: "Edge cases",
  trade_offs: "Trade-offs",
};

let transcript = [];
let current = "";
let beforeKey = "submit";
let lastAnswerTyped = false;

// ---------- Helpers ----------

function show(name) {
  for (const screen of document.querySelectorAll("main > section")) {
    screen.hidden = screen.id !== `${name}-screen`;
  }
  current = name;
  scrollTo(0, 0);
}

async function api(path, body) {
  const options = body && {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("Can't reach the server. Is it still running?");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Try again.");
  }
  return data;
}

// Every form works the same way: lock the button, send, then show any error.
function onSubmit(screen, waitingText, send) {
  const form = $(screen).querySelector("form");
  const button = form.querySelector(".primary");
  const error = form.querySelector(".error");
  const label = button.textContent;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.textContent = "";
    button.disabled = true;
    button.textContent = waitingText;
    $(screen).classList.add("waiting");
    try {
      await send();
    } catch (problem) {
      error.textContent = problem.message;
    }
    button.disabled = false;
    button.textContent = label;
    $(screen).classList.remove("waiting");
  });
}

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

// ---------- Interview ----------

function showQuestion({ reply, topic, number, total }) {
  show("interview");
  $("reply").textContent = reply;
  $("topic").textContent = topic;
  $("count").textContent = `${number} of ${total}`;
  $("bar").style.width = `${(number / total) * 100}%`;
  $("answer").value = "";
  $(Recognition && !lastAnswerTyped ? "mic" : "answer").focus();
  transcript.push({ who: "interviewer", text: reply });
}

function showVerdict({ verdict, scores }) {
  show("verdict");
  $("verdict").replaceChildren(element(["Lean Hire", "Strong Hire"].includes(verdict) ? "mark" : "span", verdict));
  $("meaning").textContent = MEANINGS[verdict];

  $("scores").replaceChildren(...Object.entries(scores).map(([name, topic]) => {
    const pips = element("div", "", "pips");
    for (let i = 1; i <= 4; i++) pips.append(element("i", "", i <= topic.score ? "on" : ""));

    const left = document.createElement("div");
    left.append(element("h2", TITLES[name]), pips, element("p", `${topic.score} of 4`, "points"));

    const right = document.createElement("div");
    if (topic.quote) {
      const quote = document.createElement("p");
      quote.append(element("mark", `“${topic.quote}”`));
      right.append(quote);
    }
    right.append(element("p", topic.improve, "improve"));

    const row = element("div", "", "score");
    row.append(left, right);
    return row;
  }));

  $("transcript").replaceChildren(...transcript.map(({ who, text }) => element("p", text, who)));
}

onSubmit("key-screen", "Checking...", async () => {
  await api("/key", { key: $("key").value });
  $("key").value = "";
  show(beforeKey);
});

onSubmit("submit-screen", "Reading your code...", async () => {
  const first = await api("/start", { question: $("question").value, solution: $("solution").value });
  transcript = [];
  showQuestion(first);
});

onSubmit("interview-screen", "Thinking...", async () => {
  stopListening();
  const text = $("answer").value;
  const next = await api("/answer", { text });
  transcript.push({ who: "you", text });
  next.done ? showVerdict(next) : showQuestion(next);
});

$("answer").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) $("answer").form.requestSubmit();
});

$("again").addEventListener("click", () => show("submit"));

// Opens the key screen, or goes back to where you were.
$("change-key").addEventListener("click", () => {
  if (current === "key") return show(beforeKey);
  stopListening();
  beforeKey = current;
  show("key");
});

// Reloading loses the interview, so ask first.
addEventListener("beforeunload", (event) => {
  if (current === "interview") event.preventDefault();
});

// ---------- Voice ----------

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const BARS = 20;
let listener = null; // the speech recognizer in use, or null when the mic is off
let stopMeter = () => {};

function voiceError(message) {
  $("interview-screen").querySelector(".error").textContent = message;
}

function drawMic() {
  $("voice").classList.toggle("listening", !!listener);
  $("mic").setAttribute("aria-pressed", !!listener);
  $("mic-status").textContent = listener ? "Listening. Tap to stop." : "Tap to talk";
}

function drawWave(levels) {
  for (const wave of document.querySelectorAll(".wave")) {
    [...wave.children].forEach((bar, i) => { bar.style.height = `${4 + (levels[i] || 0) * 48}px`; });
  }
}

// Moves the bars with your real voice, so you can see that it hears you.
async function startMeter(mic) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return; // no bars, but speech still works
  }
  const release = () => stream.getTracks().forEach((track) => track.stop());
  if (listener !== mic) return release();

  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  audio.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const levels = Array(BARS).fill(0);

  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const loudness = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
    levels.unshift(Math.min(1, loudness * 8));
    levels.pop();
    drawWave(levels);
  }, 70);

  stopMeter = () => {
    clearInterval(timer);
    release();
    audio.close();
    drawWave([]);
    stopMeter = () => {};
  };
}

function stopListening() {
  const mic = listener;
  listener = null;
  mic?.abort();
  stopMeter();
  drawMic();
}

function startListening() {
  const mic = new Recognition();
  let before = $("answer").value.trim();
  let startedAt = 0;
  let failed = false;
  mic.lang = "en-US";
  mic.continuous = true;
  mic.interimResults = true;

  mic.onstart = () => {
    if (!startedAt) startMeter(mic);
    startedAt = Date.now();
  };
  mic.onresult = (event) => {
    if (listener !== mic) return;
    const spoken = [...event.results].map((result) => result[0].transcript.trim()).join(" ");
    $("answer").value = `${before} ${spoken}`.trim();
  };
  mic.onerror = ({ error }) => {
    if (listener !== mic || error === "no-speech") return;
    failed = true;
    voiceError(error === "not-allowed"
      ? "Your browser blocked the mic. Allow it in the address bar, or type instead."
      : "The mic stopped working. Try again, or type instead.");
  };
  // Browsers stop listening after a pause. Keep going, because people stop to think.
  mic.onend = () => {
    if (listener !== mic) return;
    if (failed || Date.now() - startedAt < 500) return stopListening();
    before = $("answer").value.trim();
    mic.start();
  };

  voiceError("");
  lastAnswerTyped = false;
  listener = mic;
  mic.start();
  drawMic();
}

for (const wave of document.querySelectorAll(".wave")) {
  for (let i = 0; i < BARS; i++) wave.append(document.createElement("i"));
}
if (!Recognition) {
  $("voice").hidden = true;
  $("answer").placeholder = "Type your answer";
}
$("mic").addEventListener("click", () => (listener ? stopListening() : startListening()));
$("answer").addEventListener("input", () => {
  lastAnswerTyped = true;
  if (listener) stopListening();
});

// ---------- Theme ----------

$("theme").addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = localStorage.theme = theme;
});

// ---------- Start ----------

drawMic();
api("/key").then(({ saved }) => show(saved ? "submit" : "key")).catch(() => show("submit"));
