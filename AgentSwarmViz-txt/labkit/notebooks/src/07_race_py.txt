# %% [markdown]
# # Lab 7 in code: The race
#
# This notebook is the coded version of **Lab 7, The race**. It goes with
# **Lesson 7: Shared memory**.
#
# **The idea:** *shared memory* is a place every agent can read and write,
# like a shared notes file. It saves sending messages, but two agents writing
# to the same place at the same moment can damage each other's work.
#
# Two workers each write five lines to one shared notes file. Each line is
# written in two parts with a short pause in the middle, as a real agent
# might write the start of a line, work out the rest, then write the end.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
import re
import threading
import time

from swarmlab import Agent, runs, show_viewer

WHOLE = re.compile(r"worker-[12] finding [1-5]: checked and fine")


def write_line(notes, name, number):
    notes.append(f"{name} finding {number}: ")
    time.sleep(0.3)                  # working out the rest of the line
    notes.append("checked and fine\n")


def writer(me, notes, lock):
    me.status("working")
    for number in range(1, 6):
        if lock is None:
            write_line(notes, me.name, number)
        else:
            with lock:               # only one writer at a time, for as long as one line takes
                write_line(notes, me.name, number)
        runs.memory_write(me.run, me.name, "findings")
    me.finish()


def run_writers(run, lock=None):
    runs.new_run(run, replace=True)
    lead = Agent(run, "lead", orchestrator=True)
    workers = [Agent(run, name, parent=lead) for name in ("worker-1", "worker-2")]
    for w in workers:
        lead.brief(w, "Write your five findings in the shared notes file.")
    lead.status("waiting")
    notes = []
    threads = [threading.Thread(target=writer, args=(w, notes, lock)) for w in workers]
    threads[0].start()
    time.sleep(0.15)
    threads[1].start()
    for t in threads:
        t.join()
    text = "".join(notes)
    whole = sum(1 for line in text.splitlines() if WHOLE.fullmatch(line))
    if whole < 10:
        runs.conflict(run, "worker-1", "worker-2", "findings")
    lead.status("working")
    runs.memory_read(run, "lead", "findings", text)
    lead.finish(ok=(whole == 10))
    print(text)
    print(f"Whole lines: {whole} of 10")

# %% [markdown]
# ## Predict
#
# Two workers each add five lines at the same time. How many of the ten lines
# do you think will come out whole?

# %%
my_prediction = "I think ... of the 10 lines will be whole."

# %% [markdown]
# ## Do and watch, part 1: the race

# %%
run_writers("nb7-race")
show_viewer("nb7-race")

# %% [markdown]
# ## Do and watch, part 2: with a lock
#
# A *lock* lets one writer say "wait until I have finished this line". Python's
# `threading.Lock` does the same job as `flock` in the shell lab.

# %%
run_writers("nb7-locked", threading.Lock())
show_viewer("nb7-locked")

# %% [markdown]
# ## Explain
#
# The two workers still ran at the same time in the second run. Why did their
# lines no longer get mixed up?

# %%
my_explanation = "The lines stayed whole because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Move `with lock:` so it wraps the whole `for` loop. The lines stay whole.
#    What did you lose?
# 2. Run the race a few times. Do you always get the same count?
#
# ## What to take away
#
# Shared memory saves sending messages, but two agents writing to the same
# place at the same moment damage each other's work, and no error is printed.
# A lock makes them take turns for the short time each write lasts. The rest
# of their work still happens side by side.
