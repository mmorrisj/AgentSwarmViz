# %% [markdown]
# # Lab 1 in code: Overflow
#
# This notebook is the coded version of **Lab 1, Overflow**. It goes with
# **Lesson 1: Why subagents**. Do the lab in the terminal first if you can:
# this notebook shows the same thing again, as Python you can read and change.
#
# **The idea:** an agent can only hold so much text at once. That space is
# its *context window*, and its size is the agent's *budget*. In these labs
# one *token* is one word.
#
# No real AI is used here. A small Python class plays the part of an agent,
# so you can see exactly what it does.
#
# **Before you start:** the viewer must be running. In a terminal, run
# `swarm serve` and leave it running.

# %%
from collections import deque

from swarmlab import LABS, runs, show_table, show_viewer

DATA = LABS / "01-overflow" / "data"
LOGS = sorted(DATA.glob("log-*.txt"))
BUDGET = 1000  # how many words one agent can hold at once

for log in LOGS:
    print(log.name, len(log.read_text().split()), "words")

# %% [markdown]
# ## Predict
#
# There are five log files of 300 words each. One agent has a budget of
# 1,000 words. What do you think happens when that one agent reads all five?
#
# Write your guess between the quotes, then run the cell.

# %%
my_prediction = "I think that ..."

# %% [markdown]
# ## An agent, in a few lines
#
# The class below is our stand-in for an agent. Read it before you run it.
#
# - `context` is the agent's context window. It is a `deque` with a maximum
#   length: when it is full and a new word arrives, the **oldest word falls
#   out**. That one line is the whole lesson.
# - `read` puts text into the context window.
# - Every `runs.` line records an *event*, which is what the viewer draws.

# %%
class Agent:
    def __init__(self, run, name, budget, parent=None, orchestrator=False):
        self.run, self.name = run, name
        self.context = deque(maxlen=budget)  # the context window
        runs.spawn(run, name, parent, orchestrator, budget)
        runs.status(run, name, "working")

    def read(self, text):
        """Take text into the context window. If it is full, the oldest words are lost."""
        self.context.extend(text.split())
        runs.read(self.run, self.name, text)

    def count_errors(self):
        """Count the errors this agent can still remember."""
        return sum(1 for word in self.context if word == "ERROR")

    def finish(self, ok=True):
        runs.finish(self.run, self.name, ok)


TRUTH = sum(log.read_text().count("ERROR") for log in LOGS)
print("The true number of errors in all five files:", TRUTH)

# %% [markdown]
# ## Do and watch, part 1: one agent alone
#
# One agent reads all five files, then counts the errors it remembers.

# %%
runs.new_run("nb1-solo", replace=True)

solo = Agent("nb1-solo", "solo", BUDGET)
for log in LOGS:
    solo.read(log.read_text())

answer = solo.count_errors()
solo.finish(ok=(answer == TRUTH))

show_table("nb1-solo")
print(f"\nsolo's answer:   {answer} errors")
print(f"The true answer: {TRUTH} errors")
show_viewer("nb1-solo")

# %% [markdown]
# Watch the ring round the agent. It fills as the agent reads, turns amber,
# then spills outside the ring: the agent has been given more than it can
# hold. It did not stop or complain. It answered, and the answer is wrong.
#
# ## Do and watch, part 2: a team
#
# Now an *orchestrator* (an agent that hands out work) gives each file to its
# own *subagent* (a helper agent). Each subagent gets a *brief* (its
# instructions), reads one file, and sends back one number.

# %%
runs.new_run("nb1-team", replace=True)

lead = Agent("nb1-team", "lead", BUDGET, orchestrator=True)
total = 0
for number, log in enumerate(LOGS, start=1):
    worker = Agent("nb1-team", f"worker-{number}", BUDGET, parent="lead")
    runs.brief("nb1-team", worker.name, f"Count the lines in {log.name} that contain the word ERROR. Reply with the number only.")
    worker.read(log.read_text())
    found = worker.count_errors()
    runs.result("nb1-team", worker.name, str(found))  # only the number goes back, not the file
    worker.finish()
    total += found

lead.finish(ok=(total == TRUTH))

show_table("nb1-team")
print(f"\nThe team's answer: {total} errors")
print(f"The true answer:   {TRUTH} errors")
show_viewer("nb1-team")

# %% [markdown]
# ## Explain
#
# Why did the single agent get the wrong answer, and why did the team get it
# right? Write one sentence in your own words.

# %%
my_explanation = "The single agent ... but the team ..."

# %% [markdown]
# ## Try it yourself
#
# Change one thing at a time, run the cells again from the top, and say what
# you expect before you look.
#
# 1. Set `BUDGET = 1500`. Does the single agent get it right now? Why?
# 2. Set `BUDGET = 250`. What happens to the team?
# 3. In the solo run, read the files in the opposite order
#    (`for log in reversed(LOGS):`). The answer changes. Why?
#
# ## What to take away
#
# One agent had to hold 1,500 words in a space for 1,000, so it lost the
# oldest ones, and with them three of the errors. On the team, each subagent
# held only one file, and the orchestrator held only five short answers.
