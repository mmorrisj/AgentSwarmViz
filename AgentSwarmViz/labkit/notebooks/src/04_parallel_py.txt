# %% [markdown]
# # Lab 4 in code: Serial versus parallel
#
# This notebook is the coded version of **Lab 4, Serial versus parallel**. It
# goes with **Lesson 4: Fan-out and fan-in**.
#
# **The idea:** parts of a job that do not depend on each other can be handed
# out at once (*fan-out*) and gathered back in (*fan-in*).
#
# Three subagents each have a job that takes four seconds. We run them one
# after another (*in serial*), then all at once (*in parallel*), and time both.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
import os
import time
from concurrent.futures import ThreadPoolExecutor

from swarmlab import Agent, runs, show_viewer

WORK_SECONDS = float(os.environ.get("WORK_SECONDS", "4"))


def do_part(worker, lead):
    """One subagent's job. The sleep stands in for slow work."""
    worker.status("working")
    time.sleep(WORK_SECONDS)
    worker.send_result(lead, f"{worker.name} finished its part")
    worker.finish()


def start_team(run):
    runs.new_run(run, replace=True)
    lead = Agent(run, "lead", orchestrator=True)
    workers = [Agent(run, f"worker-{n}", parent=lead) for n in (1, 2, 3)]
    for worker in workers:
        lead.brief(worker, "Do your part of the job and tell me when it is done.")
    lead.status("waiting")
    return lead, workers

# %% [markdown]
# ## Predict
#
# Each worker takes four seconds. How long will all three take one after
# another, and how long at the same time?

# %%
my_prediction = "One after another: ... seconds. At the same time: ... seconds."

# %% [markdown]
# ## Do and watch, part 1: in serial
#
# A plain `for` loop: each worker starts only when the one before has finished.

# %%
start = time.time()
lead, workers = start_team("nb4-serial")
for worker in workers:
    do_part(worker, lead)
lead.finish()
serial = time.time() - start
print(f"In serial: {serial:.1f} seconds")
show_viewer("nb4-serial")

# %% [markdown]
# ## Do and watch, part 2: in parallel
#
# A *thread pool* runs several jobs at the same time. `pool.map` hands every
# worker its job at once (fan-out). Leaving the `with` block waits until all
# of them have finished (fan-in), like `wait` in the shell lab.

# %%
start = time.time()
lead, workers = start_team("nb4-parallel")
with ThreadPoolExecutor() as pool:
    list(pool.map(lambda w: do_part(w, lead), workers))
lead.finish()
parallel = time.time() - start
print(f"In parallel: {parallel:.1f} seconds")
show_viewer("nb4-parallel")

# %% [markdown]
# ## Explain
#
# The workers did the same amount of work both times. Why was the second run
# faster?

# %%
my_explanation = "It was faster because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Give one worker twice as long (`time.sleep(WORK_SECONDS * 2)` when its
#    name is `worker-2`). How long does the parallel run take now?
# 2. Use `ThreadPoolExecutor(max_workers=1)`. What happens, and why?
# 3. Suppose worker-2 needs worker-1's result before it can start. Could
#    they still run in parallel?
#
# ## What to take away
#
# Running the workers in parallel took about as long as the slowest one, not
# as long as all three added together. This only works because the three jobs
# did not depend on each other.
