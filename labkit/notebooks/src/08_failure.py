# %% [markdown]
# # Lab 8 in code: Break it, then fix it
#
# This notebook is the coded version of **Lab 8, Break it, then fix it**. It
# goes with **Lesson 8: Failure and verification**.
#
# **The idea:** subagents fail. Some failures are loud: the agent stops and
# says so, and you can try again (a *retry*). Some are quiet: the agent
# finishes happily with a wrong answer, and only a separate *check* catches it.
#
# A lead asks one worker to add up fifteen amounts.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
from swarmlab import LABS, Agent, pause, runs, show_viewer

AMOUNTS = [int(n) for n in (LABS / "08-failure" / "data" / "amounts.txt").read_text().split()]
BRIEF = "Add up the amounts in data/amounts.txt and send me the total."


class WorkerFailed(Exception):
    """The worker stopped and said why: a loud failure."""


def worker(me, lead, attempt):
    """Fails loudly on its first two tries, then quietly gets it wrong on the third."""
    me.status("working")
    me.read("\n".join(map(str, AMOUNTS)))
    pause()
    if attempt <= 2:
        raise WorkerFailed("the adding tool is busy, so I cannot do the job")
    total = sum(AMOUNTS[:10]) if attempt == 3 else sum(AMOUNTS)   # try 3 skips the last five
    me.send_result(lead, str(total))
    return total


CHECKERS = {}   # one checker per run, started the first time it is needed


def checker(lead, answer):
    """A separate agent that adds the amounts up itself and compares."""
    if lead.run not in CHECKERS:
        CHECKERS[lead.run] = Agent(lead.run, "checker", parent=lead)
    check = CHECKERS[lead.run]
    lead.brief(check, str(answer))
    check.status("working")
    check.read("\n".join(map(str, AMOUNTS)))
    pause()
    right = answer == sum(AMOUNTS)
    verdict = f"The answer {answer} is {'right' if right else 'wrong'}."
    check.send_result(lead, verdict)
    if right:
        check.finish()
    else:
        check.status("idle")
    print(verdict)
    return right


def start(run):
    runs.new_run(run, replace=True)
    CHECKERS.pop(run, None)
    lead = Agent(run, "lead", orchestrator=True)
    me = Agent(run, "worker", parent=lead)
    lead.brief(me, BRIEF)
    lead.status("waiting")
    return lead, me


def try_worker(lead, me, attempt):
    """One try. Returns the answer, or None if the worker failed loudly."""
    if attempt > 1:
        runs.retry(lead.run, me.name, attempt - 1, BRIEF)   # the lead asks again
    try:
        answer = worker(me, lead, attempt)
    except WorkerFailed as problem:
        print(f"Try {attempt}: the worker failed: {problem}")
        runs.fail(lead.run, me.name)
        return None
    print(f"Try {attempt}: the worker finished and sent back {answer}.")
    return answer

# %% [markdown]
# ## Predict
#
# The worker reports that it has finished and sends back a number. Does that
# tell you the number is right?

# %%
my_prediction = "I think that ..."

# %% [markdown]
# ## Do and watch, part 1: one try

# %%
lead, me = start("nb8-once")
answer = try_worker(lead, me, 1)
lead.finish(ok=answer is not None)
print("The team's answer:", answer)
show_viewer("nb8-once")

# %% [markdown]
# ## Do and watch, part 2: retries
#
# Try up to five times, and stop at the first try that gives an answer.

# %%
lead, me = start("nb8-retry")
for attempt in range(1, 6):
    answer = try_worker(lead, me, attempt)
    if answer is not None:
        break
me.finish()
lead.finish()
print("The team's answer:", answer, "  The right answer:", sum(AMOUNTS))
show_viewer("nb8-retry")

# %% [markdown]
# The retry loop got an answer. Is it the right one?
#
# ## Do and watch, part 3: retries and a checker
#
# Now an answer only counts once the checker agrees with it.

# %%
lead, me = start("nb8-checked")
for attempt in range(1, 6):
    answer = try_worker(lead, me, attempt)
    if answer is not None and checker(lead, answer):
        break
    if answer is not None:
        me.status("idle")
        lead.status("waiting")
me.finish()
lead.finish()
print("The team's answer:", answer)
show_viewer("nb8-checked")

# %% [markdown]
# ## Explain
#
# The retry loop got an answer, but only the checker got the right one. What
# can a checker catch that a retry cannot?

# %%
my_explanation = "A checker can catch ... because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Change the loop to `range(1, 3)`: only two tries. What does the team end
#    up with?
# 2. Make the checker itself wrong (compare with `sum(AMOUNTS[:10])`). What
#    does that tell you about who checks the checker?
#
# ## What to take away
#
# A failure the agent knows about can be retried. It cannot tell you about an
# agent that finished happily with the wrong answer. Only a separate check
# catches that. Both cost extra tokens, so use them where a wrong answer would
# matter.
