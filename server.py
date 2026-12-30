from fastapi import FastAPI, HTTPException
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from ai import AIError, ask_ai, get_scores, has_key, save_key

app = FastAPI()
# Only answer this computer, so other websites can't reach your key or interview.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
messages = []
TOPICS = ["approach", "complexity", "edge cases", "trade-offs"]
QUESTIONS_PER_TOPIC = 2
MAX_QUESTIONS = len(TOPICS) * QUESTIONS_PER_TOPIC

class Key(BaseModel):
    key: str


class Submission(BaseModel):
    question: str
    solution: str


class Answer(BaseModel):
    text: str

def questions_asked():
    return sum(m["role"] == "assistant" for m in messages)

def next_question(text):
    topic = TOPICS[questions_asked() // QUESTIONS_PER_TOPIC]
    messages.append({"role": "user", "content": text})
    try:
        reply = ask_ai(messages, topic)
    except AIError as e:
        messages.pop()
        raise HTTPException(status_code=502, detail=str(e))
    
    messages.append({"role": "assistant", "content": reply})
    return {
        "reply": reply,
        "topic": topic,
        "number": questions_asked(),
        "total": MAX_QUESTIONS,
    }

def get_verdict(scores):
    numbers = [
        scores.approach.score,
        scores.complexity.score,
        scores.edge_cases.score,
        scores.trade_offs.score,
    ]
    if scores.approach.score == 1:
        return "Fail"
    if min(numbers) < 3:
        return "No Hire"
    if numbers.count(4) >= 2:
        return "Strong Hire"
    return "Lean Hire"

@app.get("/key")
def key_status():
    return {"saved": has_key()}

@app.post("/key")
def add_key(body: Key):
    try:
        save_key(body.key.strip())
    except AIError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"saved": True}

@app.post("/start")
def start(submission: Submission):
    messages.clear()
    return next_question(f"Question:\n{submission.question}\n\nSolution:\n{submission.solution}")

@app.post("/answer")
def answer(body: Answer):
    if not messages:
        raise HTTPException(400, "Start an interview first.")
    if questions_asked() >= MAX_QUESTIONS:
        if messages[-1]["role"] == "user":
            raise HTTPException(400, "This interview is over. Start a new one.")
        messages.append({"role": "user", "content": body.text})
        try:
            scores = get_scores(messages)
        except AIError as e:
            messages.pop()
            raise HTTPException(status_code=502, detail=str(e))
        return {"done": True, "verdict": get_verdict(scores), "scores": scores}
    return next_question(body.text)

# Must stay last: it handles every address the routes above don't.
app.mount("/", StaticFiles(directory="static", html=True))
