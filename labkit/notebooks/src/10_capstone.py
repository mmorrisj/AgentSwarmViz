# %% [markdown]
# # Capstone in code: Design a swarm
#
# This notebook is the coded version of the **capstone**. It uses everything
# from the nine lessons.
#
# **The job:** a list of orders, some of them late. Work out how many items
# the late orders hold, and write a one-line report. A separate checker must
# agree with the report.
#
# You choose the shape of the team, split the job between agents, give each
# one a brief and a budget, and run it.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
from swarmlab import LABS, Check, Stage, run_orchestrator, run_pipeline, show_table, show_viewer

ORDERS = (LABS / "capstone" / "data" / "orders.txt").read_text()
print(len(ORDERS.split()), "words. The first five orders:")
print("\n".join(ORDERS.splitlines()[:5]))

# %% [markdown]
# ## The tools
#
# Each agent can use one tool. A tool takes text and returns text.

# %%
def find_late(text):
    """Keep only the late orders."""
    return "\n".join(line for line in text.splitlines() if line.split()[-1:] == ["late"])


def add_items(text):
    """Add up the items (the third word of each order), giving one number."""
    return str(sum(int(line.split()[2]) for line in text.splitlines() if line.strip()))


def write_report(text):
    """Turn one number into the one-line report."""
    total = text.splitlines()[0] if text.strip() else "no"
    return f"Late orders hold {total} items in all."


def check_report(report):
    """The checker works the answer out for itself from the orders."""
    total = add_items(find_late(ORDERS))
    if str(total) in report.split():
        return True, f"The report is right: {total} items."
    return False, f"The report is wrong. It should say {total} items."


# Try a tool by hand, and see how many words it gives the next agent:
print(len(find_late(ORDERS).split()), "words of late orders")

# %% [markdown]
# ## Predict
#
# Lesson 5 said: use a pipeline when the steps are known in advance, and an
# orchestrator when the next step depends on what is found. Which shape suits
# this job, and why?

# %%
my_prediction = "I will use a ... because ..."

# %% [markdown]
# ## Build your team
#
# Below is a team someone started. **It has a mistake**: run it, read what the
# checker says, and fix the team.
#
# - Each `Stage` is one agent: a name that says what it does, a budget (a
#   little more than the words it is given), the tool it uses, and its brief.
# - `run_pipeline` or `run_orchestrator` sets the shape. An orchestrator also
#   needs a budget for the lead: `run_orchestrator("nb-capstone", ORDERS, 100, MY_TEAM, CHECKER)`.
# - `CHECKER` is the separate check from lesson 8. Keep it.

# %%
MY_TEAM = [
    Stage("finder", 200, find_late, "Goal: keep only the late orders. Input: the orders. Expected output: the late orders."),
    Stage("reporter", 50, write_report, "Goal: write the one-line report. Input: the number of items. Expected output: one line."),
]
CHECKER = Check("checker", 50, check_report)

passed, report = run_pipeline("nb-capstone", ORDERS, MY_TEAM, CHECKER)
print("\nThe report:", report)
show_table("nb-capstone")
show_viewer("nb-capstone")

# %% [markdown]
# When the checker says the report is right, look at the table. Did any agent
# go over its budget? If so, raise that budget, or think about whether that
# agent was given more than it needed.
#
# ## Explain: present your team
#
# Write two or three sentences that someone who has not seen your team could
# follow: which shape you chose and why, what each agent does, and what the
# checker protects against.

# %%
my_presentation = """
...
"""

# %% [markdown]
# ## Try it yourself
#
# 1. Build the same team as an orchestrator. Compare the lead's tokens with
#    the pipeline's.
# 2. Break a tool on purpose (make `add_items` skip the first order). Does the
#    checker catch it?
# 3. If your machine has a command-line AI agent, a tool can call it, for
#    example with `subprocess.run`. Keep the checker exactly as it is: a real
#    agent can be wrong in ways a script cannot, and that is what the checker
#    is for.
#
# ## What to take away
#
# Designing a team is a set of choices you can now make on purpose: a shape
# that fits how the job unfolds, a brief that tells each agent all it needs, a
# budget each one can stay within, and a separate check on the result.
