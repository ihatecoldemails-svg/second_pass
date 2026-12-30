import os
from pathlib import Path
from typing import Literal

from anthropic import Anthropic, APIError, AuthenticationError, PaymentRequiredError
from dotenv import load_dotenv, set_key
from pydantic import BaseModel, ValidationError

load_dotenv()
PROMPT = Path("prompt.md").read_text() 

class AIError(Exception):
    pass

class TopicScore(BaseModel):
    score: Literal[1, 2, 3, 4]
    quote: str
    improve: str

class Scores(BaseModel):
    approach: TopicScore
    complexity: TopicScore
    edge_cases: TopicScore
    trade_offs: TopicScore

def has_key():
    return bool(os.getenv("ANTHROPIC_API_KEY"))

def save_key(key):
    if not (key.startswith("sk-ant-") and key.isascii()):
        raise AIError("That doesn't look like a Claude API key.")
    try:
        Anthropic(api_key=key).models.list(limit=1)
    except AuthenticationError:
        raise AIError("That API key didn't work. Check it and try again.")
    except APIError as e:
        print(e)
        raise AIError("Couldn't check that key. Try again in a minute.")
    set_key(".env", "ANTHROPIC_API_KEY", key)
    os.environ["ANTHROPIC_API_KEY"] = key

def call_claude(messages, system=PROMPT, **extra):
    if not has_key():
        raise AIError("Add your Claude API key first.")
    try:
        return Anthropic(max_retries=3).messages.parse(
            model="claude-opus-5-6",
            max_tokens=4000,
            system=system,
            messages=messages,
            **extra,
        )
    except AuthenticationError:
        raise AIError("Your API key didn't work. Check it and try again.")
    except PaymentRequiredError:
        raise AIError("You're out of API credit.")
    except ValidationError:
        raise AIError("Claude's scores came back incomplete. Try again.")
    except APIError as e:
        print(e)
        raise AIError("Something went wrong with Claude. Try again in a minute.")

def ask_ai(messages, topic):
    system = PROMPT + f"\n\nYour next question must be about {topic}."
    reply = call_claude(messages, system=system)
    return "".join(block.text for block in reply.content if block.type == "text")

def get_scores(messages):
    system = PROMPT + "\n\nThe interview is over. Score all four areas now."
    reply = call_claude(messages, system=system, output_format=Scores)
    if reply.parsed_output is None:
        raise AIError("Claude couldn't score this interview. Try again.")
    return reply.parsed_output

if __name__ == "__main__":
    submission = """
Question: find two numbers in a list that add up to a target.

def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
"""
    test = [{"role": "user", "content": submission}]
    print(ask_ai(test, "approach"))