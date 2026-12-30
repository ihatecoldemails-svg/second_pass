from anthropic import Anthropic, APIError, AuthenticationError, PaymentRequiredError
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()
client = Anthropic(max_retries = 3)
PROMPT = Path("prompt.md").read_text() 

class AIError(Exception):
    pass

def ask_ai(messages):
    try:  
        reply = client.messages.create(
            model="claude-opus-5-6",
            max_tokens=1000,
            system=PROMPT,
            messages=messages,
        )
    except AuthenticationError:  
        raise AIError("Your API key didn't work. Check it and try again.")
    except PaymentRequiredError:
        raise AIError("You're out of API credit.")
    except APIError as e:
        print(e)
        raise AIError("Something went wrong with Claude. Try again in a minute.")
    return "".join(block.text for block in reply.content if block.type == "text")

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
    print(ask_ai(test))