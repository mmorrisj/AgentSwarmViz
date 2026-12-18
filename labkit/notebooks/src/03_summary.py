# %% [markdown]
# # Lab 3 in code: Return the summary
#
# This notebook is the coded version of **Lab 3, Return the summary**. It goes
# with **Lesson 3: Context isolation**.
#
# **The idea:** each agent has its own context window. What a subagent reads
# stays in its own window. Only what it sends back reaches the orchestrator.
#
# A worker checks 1,999 files and writes a report of about 8,000 words. The
# lead can hold only 1,000. We send the lead the whole report, then only a
# one-line summary.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
from swarmlab import Agent, pause, runs, show_table, show_viewer

PROBLEMS = {412: "the title is missing", 1087: "the file is empty", 1650: "the date is wrong"}


def make_report():
    """The worker's own work: one line per file it checked, and a summary at the end."""
    lines = [
        f"file-{n:04d}.txt checked: " + (f"PROBLEM {PROBLEMS[n]}" if n in PROBLEMS else "no problems")
        for n in range(1, 2000)
    ]
    lines.append("Summary: 1999 files checked, 3 problems found, in files 412, 1087 and 1650.")
    return "\n".join(lines)


REPORT = make_report()
print("The report has", len(REPORT.splitlines()), "lines and", len(REPORT.split()), "words.")
print("Its last line:", REPORT.splitlines()[-1])

# %% [markdown]
# ## Predict
#
# The lead has a budget of 1,000 words. What happens to it if the whole
# report is sent back?

# %%
my_prediction = "I think the lead will ..."

# %% [markdown]
# ## The run
#
# `send_back` does the same work both times. Only what the worker returns
# changes. `raw=` tells the viewer how much work a summary stands for.

# %%
def send_back(run, returned):
    runs.new_run(run, replace=True)
    lead = Agent(run, "lead", 1000, orchestrator=True)
    lead.status("working")
    pause()
    worker = Agent(run, "worker", 10000, parent=lead)
    lead.brief(worker, "Check every file in the archive and tell me what you find.")
    lead.status("waiting")
    worker.status("working")
    worker.read(REPORT)                 # the worker's own work fills the worker's own context window
    pause(2)
    worker.send_result(lead, returned, raw=len(REPORT.split()))
    worker.finish()
    pause()
    sent = len(returned.split())
    lead.finish(ok=(sent <= lead.budget))
    show_table(run)
    print(f"\nThe lead has room for {lead.budget} words and was sent {sent}.")

# %% [markdown]
# ## Do and watch, part 1: send back everything

# %%
send_back("nb3-full", REPORT)
show_viewer("nb3-full")

# %% [markdown]
# ## Do and watch, part 2: send back a summary
#
# Make the summary from the report. The summary is the report's **last**
# line. In Python, `[-1]` means "the last one".

# %%
SUMMARY = REPORT.splitlines()[-1]
print(SUMMARY)

send_back("nb3-summary", SUMMARY)
show_viewer("nb3-summary")

# %% [markdown]
# Watch for the block that shrinks on its way back: that is a summary.
#
# ## Explain
#
# The worker did the same work both times. Why was the lead fine the second
# time?

# %%
my_explanation = "The lead was fine because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Use `REPORT.splitlines()[0]`, the first line, as the summary. It is
#    short, so the lead is fine. Is it still a good summary?
# 2. Send back only the lines with a problem:
#    `"\n".join(l for l in REPORT.splitlines() if "PROBLEM" in l)`.
#    How many words is that?
#
# ## What to take away
#
# The worker's 8,000 words stayed in the worker's own context window. Only
# what it returned reached the lead. A subagent that returns a short summary
# keeps the orchestrator's context window almost empty, however much work it did.
