# %% [markdown]
# # Lab 2 in code: Write the brief
#
# This notebook is the coded version of **Lab 2, Write the brief**. It goes
# with **Lesson 2: The brief**.
#
# **The idea:** a subagent knows only what its *brief* (its instructions)
# tells it. Whatever the brief leaves out, the subagent has to guess.
#
# The job: **find out how many words are in `data/meeting-notes.txt`, as a
# number and nothing else.** The lead will send a subagent a brief and see
# what comes back.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
import re

from swarmlab import LABS, Agent, pause, runs, show_viewer

FOLDER = LABS / "02-brief"
NEEDED = len((FOLDER / "data" / "meeting-notes.txt").read_text().split())

# %% [markdown]
# ## The subagent
#
# The `worker` function below plays the subagent. Read it: it is the whole
# of what the subagent "understands". It looks for three lines in the brief,
# `Goal:`, `Input:` and `Expected output:`, and guesses whatever is missing.
#
# It is only a few lines of Python, so it understands a brief by looking for
# a few words. A real AI agent reads much more flexibly, but it still has to
# guess anything the brief does not say.

# %%
def line_after(label, brief):
    """The text after a label such as 'Goal:', or '' if the brief has no such line."""
    found = re.search(rf"^\s*{label}\s*:\s*(.*)$", brief, re.IGNORECASE | re.MULTILINE)
    return found.group(1).strip().rstrip(".") if found else ""


def worker(brief):
    """Returns what the worker read, and its answer."""
    goal, name, expected = line_after("Goal", brief), line_after("Input", brief), line_after("Expected output", brief)

    path = FOLDER / name if name else None
    if not name or not path.is_file():
        guess = sorted((FOLDER / "data").iterdir())[0]
        print(f"worker: the brief does not name a file I can find, so I am guessing: data/{guess.name}")
        path = guess
    text = path.read_text()

    if "word" in goal.lower():
        what, count = "words", len(text.split())
    elif "line" in goal.lower():
        what, count = "lines", len(text.splitlines())
    else:
        print("worker: I cannot tell whether to count words or lines, so I am guessing: lines")
        what, count = "lines", len(text.splitlines())
    print(f"worker: I am counting the {what} in {path.relative_to(FOLDER)}")

    if re.search(r"number|digit|figure|count|total|[0-9]", expected, re.IGNORECASE):
        return text, str(count)
    print("worker: I cannot tell that the answer should be just a number, so I am writing a few sentences.")
    return text, f"I had a look at {path.name}. It was quite interesting. I counted the {what} and I believe there are {count} of them. I hope that helps."


def send(run, brief):
    """The lead starts a subagent, sends it the brief, and checks what comes back."""
    runs.new_run(run, replace=True)
    lead = Agent(run, "lead", 300, orchestrator=True)
    lead.status("working")
    pause()
    sub = Agent(run, "worker", 300, parent=lead)
    lead.brief(sub, brief)
    lead.status("waiting")
    sub.status("working")
    text, answer = worker(brief)
    sub.read(text)                       # reading the file fills the worker's context window
    pause()
    sub.send_result(lead, answer)
    sub.finish()
    lead.finish(ok=(answer == str(NEEDED)))
    print(f"\nThe worker's answer:  {answer}")
    print(f"What the lead needed: {NEEDED}")
    print("Exactly what the lead needed." if answer == str(NEEDED) else "That is not what the lead needed.")

# %% [markdown]
# ## Predict
#
# Here is a vague brief. The subagent gets only this sentence. What do you
# think it will send back?

# %%
VAGUE = "Have a look at the notes and tell me about them."
my_prediction = "I think the worker will ..."

# %% [markdown]
# ## Do and watch, part 1: the vague brief

# %%
send("nb2-vague", VAGUE)
show_viewer("nb2-vague")

# %% [markdown]
# Read the worker's lines above. Each "guessing" is something the brief
# should have said.
#
# ## Do and watch, part 2: your brief
#
# This brief says all three things: the goal, the input (with the file's
# full path, `data/meeting-notes.txt`) and what the answer should look like.
# Read it, then run it.

# %%
MY_BRIEF = """
Goal: count the words in the file
Input: data/meeting-notes.txt
Expected output: the number only
"""

send("nb2-mine", MY_BRIEF)
show_viewer("nb2-mine")

# %% [markdown]
# ## Explain
#
# What did your brief tell the worker that the vague one did not?

# %%
my_explanation = "My brief told the worker ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Write only `meeting-notes.txt` as the input, without `data/`. What happens?
# 2. Change "words" to "lines" in the goal. The worker is just as able, and
#    gives a different number. Whose mistake is that?
# 3. Leave out the expected output line. What comes back now?
#
# ## What to take away
#
# The subagent was just as able both times. The only thing that changed was
# the brief. A good brief says the goal, the input and what the answer should
# look like, because the subagent will guess anything you leave out.
