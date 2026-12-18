# %% [markdown]
# # Lab 6 in code: Pass the baton
#
# This notebook is the coded version of **Lab 6, Pass the baton**. It goes with
# **Lesson 6: Peer swarms and handoffs**.
#
# **The idea:** in a *swarm*, agents are *peers* (equals). Nobody is in charge
# of the others, so they pass a *baton* to show whose turn it is. The rule:
# there is exactly one baton, and only its holder may act.
#
# Three peers share a job of six steps that must be done once each, in order.
# Each peer runs in its own *thread*, so they really do work at the same time.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
import os
import threading
import time

from swarmlab import Agent, runs, show_viewer

WORK_SECONDS = float(os.environ.get("WORK_SECONDS", "2"))
NAMES = ["peer-1", "peer-2", "peer-3"]

# %% [markdown]
# ## The peers
#
# `batons` is the set of peers that hold a baton right now. A peer waits until
# it holds one, does the next step, sends the next peer a message, and passes
# the baton on. How it passes the baton is the whole lab.

# %%
def move(batons, me, to):
    """The rule: the baton leaves me as it reaches the next peer."""
    batons.discard(me)
    batons.add(to)


def copy(batons, me, to):
    """Broken: the next peer gets a baton, and I keep mine."""
    batons.add(to)


def peer(run, me, to, batons, steps, pass_on, most):
    for turn in (1, 2):
        while me.name not in batons:
            time.sleep(0.05)
        step = len(steps) + 1             # "the next step" is one more than the steps done so far
        me.status("working")
        time.sleep(WORK_SECONDS)
        steps.append(f"step {step} done by {me.name} (its turn {turn})")
        me.status("idle")
        me.message(to, f"Step {step} is done. It is your turn.")
        pass_on(batons, me.name, to.name)
        runs.handoff(run, to.name, sender=me.name)
        most[0] = max(most[0], len(batons))


def run_swarm(run, pass_on):
    runs.new_run(run, replace=True)
    peers = [Agent(run, name) for name in NAMES]
    batons, steps, most = {"peer-1"}, [], [1]
    runs.handoff(run, "peer-1")
    threads = [
        threading.Thread(target=peer, args=(run, peers[i], peers[(i + 1) % 3], batons, steps, pass_on, most))
        for i in range(3)
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    for p in peers:
        p.finish()
    done = [int(line.split()[1]) for line in steps]
    print("\n".join(steps))
    print(f"\nMost batons at one moment: {most[0]}")
    print("Steps done twice:", sorted({s for s in done if done.count(s) > 1}) or "none")
    print("Steps never done:", [s for s in range(1, 7) if s not in done] or "none")

# %% [markdown]
# ## Predict
#
# Suppose two peers each believe they hold the baton and both do "the next
# step" at the same moment. What happens to the six steps?

# %%
my_prediction = "I think that ..."

# %% [markdown]
# ## Do and watch, part 1: with the rule

# %%
run_swarm("nb6-rule", move)
show_viewer("nb6-rule")

# %% [markdown]
# ## Do and watch, part 2: the rule broken
#
# The only change: the baton is copied, not moved.

# %%
run_swarm("nb6-broken", copy)
show_viewer("nb6-broken")

# %% [markdown]
# The viewer still draws one baton, because one baton is what the picture
# means. The lines printed above are where you can see that there were more.
#
# ## Explain
#
# Nothing printed an error. Why did the job still go wrong?

# %%
my_explanation = "The job went wrong because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. In `copy`, the peer keeps its baton. Which peer does the extra steps?
# 2. Set `WORK_SECONDS = 0` and run the broken swarm a few times. Does it
#    always go wrong in the same way? Why might that make this kind of fault
#    hard to find?
#
# ## What to take away
#
# The baton only works if there is exactly one. Moving it keeps that true, and
# copying it does not. With more than one baton, two peers each did "the next
# step" without knowing about the other, so some steps were done twice and
# others were never done, and no error told anyone.
