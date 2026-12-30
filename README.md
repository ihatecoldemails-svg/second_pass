# Second Pass

Can someone who successfully solves a DSA problem actually explain it well enough to pass a technical interview?

## How it works

1. Solve a coding problem.
2. Give your solution to Second Pass.
3. An AI interviewer grills you on it exactly like a FAANG engineer would do.
4. Get a verdict: **Fail**, **No Hire**, **Lean Hire** or **Strong Hire**, and spots you can improve on.

Answer by voice or by typing. It's 8 questions on your approach, complexity, edge cases and trade-offs.

```text
Interviewer: Why a hash map?
You:         It's faster.
Interviewer: Faster than what?
```

## Run it

You need Python 3.11 or newer and a [Claude API key](https://platform.claude.com/keys/api-keys).

```bash
git clone https://github.com/ihatecoldemails-svg/second_pass.git
cd second_pass
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn server:app
```

Open http://localhost:8000 and paste your key. On Windows, activate with `.venv\Scripts\activate`.

## Privacy

- Your key is saved in a `.env` file on your computer. Git ignores it.
- Your question, code and answers go to Claude, using your own API credit.
- Voice uses your browser's speech recognition. Some browsers, like Chrome, send the audio to their own servers. You can type instead.
