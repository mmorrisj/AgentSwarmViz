# %% [markdown]
# # Lab 9 in code: Count the cost
#
# This notebook is the coded version of **Lab 9, Count the cost**. It goes
# with **Lesson 9: Cost, and when not to**.
#
# **The idea:** every agent you add costs *tokens*: its brief, everything it
# reads, and what it sends back. In these labs one token is one word. A team
# is only worth it when the job needs one.
#
# There are two jobs: count the errors in one small log, and in five large
# ones. Each is done by one agent alone and by a team, and we compare.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
from swarmlab import LABS, Agent, pause, runs, show_viewer

DATA = LABS / "09-cost" / "data"
JOBS = {"small": [DATA / "small.txt"], "large": sorted(DATA.glob("big-*.txt"))}
BUDGET = 1000   # every agent can hold this many words

for job, files in JOBS.items():
    print(job, "job:", sum(len(f.read_text().split()) for f in files), "words in", len(files), "file(s)")

# %% [markdown]
# ## Predict
#
# For each job, will one agent or a team be the better choice?

# %%
my_prediction = "Small job: ... Large job: ..."

# %% [markdown]
# ## The two ways of doing a job

# %%
def errors_in(text):
    """Count the errors in what an agent can hold: only the last BUDGET words of what it read."""
    return text.split()[-BUDGET:].count("ERROR")


def solo(run, files):
    me = Agent(run, "solo", BUDGET)
    me.status("working")
    for f in files:
        me.read(f.read_text())
        pause()
    return me, errors_in(" ".join(f.read_text() for f in files))


def team(run, files):
    lead = Agent(run, "lead", BUDGET, orchestrator=True)
    lead.status("working")
    # A small job has only one file, but a team still splits it, here between two workers.
    parts = files if len(files) > 1 else files * 2
    answers = []
    for n, f in enumerate(parts, start=1):
        worker = Agent(run, f"worker-{n}", BUDGET, parent=lead)
        lead.brief(worker, f"Count the lines that contain ERROR in data/{f.name} and send me the number.")
        worker.status("working")
        worker.read(f.read_text())
        pause()
        found = errors_in(f.read_text())
        worker.send_result(lead, str(found))
        worker.finish()
        answers.append(found)
    return lead, answers[0] if len(files) == 1 else sum(answers)


RESULTS = {}


def do(job, who):
    run = f"nb9-{job}-{who}"
    runs.new_run(run, replace=True)
    files = JOBS[job]
    truth = sum(f.read_text().split().count("ERROR") for f in files)
    agent, answer = (solo if who == "solo" else team)(run, files)
    agent.finish(ok=(answer == truth))
    tokens = runs.summarise(run)["total"]
    RESULTS[job, who] = f"{job} {who}: {tokens} tokens, answer {'right' if answer == truth else 'WRONG'}"
    print(RESULTS[job, who])

# %% [markdown]
# ## Do and watch

# %%
for job in ("small", "large"):
    for who in ("solo", "team"):
        do(job, who)

# %% [markdown]
# Watch any of the four runs in the viewer. Change the name to see another.

# %%
show_viewer("nb9-large-solo")

# %% [markdown]
# ## Decide
#
# For each job, which would you choose, solo or team, and why?

# %%
my_decision = {"small": "...", "large": "..."}

# %% [markdown]
# ## Explain
#
# The team cost more tokens than one agent on both jobs. Why was it still the
# right choice for one of them?

# %%
my_explanation = "The team was worth it for the ... job because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Set `BUDGET = 2000` and run everything again. Which choice changes?
# 2. Make each brief twice as long. How much does that add to each team's
#    cost? Which job does it matter more for?
#
# ## What to take away
#
# On the small job the team got the same answer as one agent for more than
# twice the tokens. On the large job one agent ran out of room and got the
# answer wrong, while the team got it right for only a little more. Use
# subagents when a job is too big for one context window, splits into
# separate parts, or needs a separate check.
