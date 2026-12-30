from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from ai import AIError, ask_ai

app = FastAPI()
messages = []
MAX_QUESTIONS = 8

class Submission(BaseModel):
    question: str
    solution: str


class Answer(BaseModel):
    text: str

def next_question(text):
    messages.append({"role": "user", "content": text})
    try:
        reply = ask_ai(messages)
    except AIError as e:
        messages.pop()
        raise HTTPException(status_code=502, detail=str(e))
    
    messages.append({"role": "assistant", "content": reply})
    return {"reply": reply}


@app.post("/start")
def start(submission: Submission):
    messages.clear()
    return next_question(f"Question:\n{submission.question}\n\nSolution:\n{submission.solution}")

@app.post("/answer")
def answer(body: Answer):
    if not messages:
        raise HTTPException(400, "Start an interview first.")
    asked = sum(m["role"] == "assistant" for m in messages)
    if asked >= MAX_QUESTIONS:
        if messages[-1]["role"] == "user":
            raise HTTPException(400, "This interview is over. Start a new one.")
        messages.append({"role": "user", "content": body.text})
        return {"reply": "Interview over.", "done": True}
    return next_question(body.text)