# %% [markdown]
# # Lab 5 in code: Rewire the shape
#
# This notebook is the coded version of **Lab 5, Rewire the shape**. It goes
# with **Lesson 5: Pipeline or orchestrator**.
#
# **The idea:** a *pipeline* follows fixed steps, each agent passing its work
# straight to the next. With an *orchestrator*, one agent is in charge: it
# hands out each part and every result comes back to it.
#
# Three agents find the most common errors in a server log. We wire them up
# both ways and compare who saw what.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
from collections import Counter

from swarmlab import LABS, Stage, run_orchestrator, run_pipeline, show_table, show_viewer

LOG = (LABS / "05-shape" / "data" / "server-log.txt").read_text()
print("The log has", len(LOG.split()), "words. The first three lines:")
print("\n".join(LOG.splitlines()[:3]))

# %% [markdown]
# ## The three agents' work
#
# Each one takes text and returns text, like a command in a shell pipe.

# %%
def find_errors(text):
    """Keep only the error part of each line that has one."""
    return "\n".join(line[line.index("ERROR"):] for line in text.splitlines() if "ERROR" in line)


def count_kinds(text):
    """Count each kind of error, most common first."""
    return "\n".join(f"{n:7d} {kind}" for kind, n in Counter(text.splitlines()).most_common())


def keep_top_three(text):
    return "\n".join(text.splitlines()[:3])


TEAM = [
    Stage("finder", 600, find_errors),
    Stage("counter", 100, count_kinds),
    Stage("reporter", 100, keep_top_three),
]

# %% [markdown]
# ## Predict
#
# Only the first agent reads the log. How many words do you think reach the
# third agent?

# %%
my_prediction = "I think about ... words reach the third agent."

# %% [markdown]
# ## Do and watch, part 1: a pipeline
#
# `run_pipeline` is in `swarmlab.py`. Each agent gets only what the one
# before it produced.

# %%
passed, result = run_pipeline("nb5-pipeline", LOG, TEAM)
print("\nThe final result:\n" + result)
show_table("nb5-pipeline")
show_viewer("nb5-pipeline")

# %% [markdown]
# ## Do and watch, part 2: an orchestrator
#
# The same three agents, the same work. This time a lead hands each one its
# part, and every result comes back to the lead.

# %%
passed, result = run_orchestrator("nb5-orchestrator", LOG, 100, TEAM)
print("\nThe final result:\n" + result)
show_table("nb5-orchestrator")
show_viewer("nb5-orchestrator")

# %% [markdown]
# ## Explain
#
# In the pipeline, no agent saw both the log and the final report. Which agent
# saw every result with an orchestrator, and why?

# %%
my_explanation = "With an orchestrator, the ... saw every result because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Read the two runners: `import inspect, swarmlab` then
#    `print(inspect.getsource(swarmlab.run_pipeline))`. Find the one line
#    where the work moves on to the next agent.
# 2. An orchestrator can decide what to do next. Add a check after the
#    counter: if there is only one kind of error, skip the reporter. Which
#    shape lets you do that?
# 3. Give the lead a budget of 50. What happens to it?
#
# ## What to take away
#
# In a pipeline each agent sees only what the one before it passed on, so
# little is carried along, but the order of the steps is fixed. With an
# orchestrator every result passes through the lead's one context window. That
# costs more tokens, and in return the lead can read each result and decide
# what happens next.
