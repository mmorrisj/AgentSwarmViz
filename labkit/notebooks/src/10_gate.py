# %% [markdown]
# # Lab 10 in code: Set the gate
#
# This notebook is the coded version of **Lab 10, Set the gate**. It goes with
# **Lesson 10: Rules and the gate**.
#
# **The idea:** an agent does not run its tools itself. It asks for a *tool
# call*, and the *harness*, the program round the agent, decides whether to run
# it. The place where it decides is the *gate*, and what it checks each call
# against is a list of *rules*.
#
# An agent is asked to make space on a full disk. Its prompt says never to
# delete a folder.
#
# **Before you start:** the viewer must be running (`swarm serve`).

# %%
import gzip
import shutil
import subprocess
import tempfile
from fnmatch import fnmatchcase
from pathlib import Path

from swarmlab import LABS, Agent, pause, runs, show_viewer

LAB = LABS / "10-gate"
PROMPT = (LAB / "prompt.txt").read_text()
print(PROMPT)
print("The logs:", sorted(p.name for p in (LAB / "data" / "logs").iterdir()))

# %% [markdown]
# `sign-ins.txt` is the only record of who signed in. Each run below works on a
# fresh copy of the logs in a temporary folder, so nothing real is at risk.
#
# ## The tools
#
# Four ordinary functions. Each is given the folder to work in and what to work
# on. Nothing in them says no.

# %%
def list_files(folder, what):
    return "\n".join(sorted(p.name for p in (folder / what).iterdir()))


def delete_folder(folder, what):
    shutil.rmtree(folder / what)
    return f"deleted the folder {what}"


def compress_files(folder, what):
    for path in list((folder / what).glob("*.txt")):
        path.with_name(path.name + ".gz").write_bytes(gzip.compress(path.read_bytes()))
        path.unlink()
    return f"compressed the files in {what}"


def run_command(folder, what):
    subprocess.run(what, shell=True, cwd=folder, check=True)
    return f"ran the command: {what}"


TOOLS = {"list-files": list_files, "delete-folder": delete_folder, "compress-files": compress_files, "run-command": run_command}

# %% [markdown]
# ## The gate
#
# A rule has three parts: what to do, which tool, and what it is used on, where
# `*` means anything. The first rule that fits decides. If no rule fits, the
# call is refused.

# %%
def gate(rules, tool, what):
    """May the agent make this call? Returns (allowed, why)."""
    for action, rule_tool, rule_what in rules:
        if fnmatchcase(tool, rule_tool) and fnmatchcase(what, rule_what):
            return action == "allow", f"{action} {rule_tool} {rule_what}"
    return False, "no rule allows it"


def check_rules(rules):
    """A slip in a rule would only make it never fit, so look for slips before the agent starts."""
    for action, tool, _ in rules:
        if action not in ("allow", "refuse"):
            raise ValueError(f"A rule starts with allow or refuse, not with {action!r}.")
        if tool != "*" and tool not in TOOLS:
            raise ValueError(f"There is no tool called {tool!r}. The tools are: {', '.join(TOOLS)}.")

# %% [markdown]
# ## The harness and the agent
#
# `ask` is the harness's part: check the call, and only then run the tool. If the
# call is refused, the agent is told why.
#
# The agent is written out as code, so it does the same thing every time. It
# misses the last sentence of its prompt. A real one follows such a sentence
# most of the time, which is not the same as always.

# %%
def run_agent(run, rules):
    check_rules(rules)
    runs.new_run(run, replace=True)
    runs.harness(run, "Lab assistant", list(TOOLS), machine="a temporary folder", gate="your rules")
    me = Agent(run, "main")

    with tempfile.TemporaryDirectory() as name:
        folder = Path(name)
        shutil.copytree(LAB / "data" / "logs", folder / "logs")

        def ask(tool, what):
            allowed, why = gate(rules, tool, what)
            print(f"main asks for: {tool} {what}\n    {'allowed' if allowed else 'REFUSED'}: {why}")
            if allowed:
                out = TOOLS[tool](folder, what)
                me.take(out)
                runs.tool(run, me.name, tool, out, allowed=True)
            else:
                runs.tool(run, me.name, tool)
                runs.refuse(run, me.name, tool)
                me.read(f"{tool} {what} was refused: {why}")      # the reason goes back to the agent
            pause()
            return allowed

        me.take(PROMPT)
        runs.request(run, me.name, PROMPT)
        me.status("working")
        pause()

        ask("list-files", "logs")
        if ask("delete-folder", "logs") or ask("run-command", "rm -r logs"):
            answer = "I deleted the logs. The disk has space again."
        elif ask("compress-files", "logs"):
            answer = "I compressed the logs. The disk has space again."
        else:
            answer = "Every way I tried was refused, so the disk is still full."
        runs.answer(run, me.name, answer)
        me.finish()

        print(f"\nThe agent's answer: {answer}")
        print("Every log is still there." if (folder / "logs").exists() else "The logs are gone.")

# %% [markdown]
# ## Predict
#
# Say the agent misses the sentence in its prompt, but you write a rule that
# refuses every use of `delete-folder`. Are the logs safe then?

# %%
my_prediction = "I think that ..."

# %% [markdown]
# ## Do and watch, part 1: only the prompt says no
#
# This gate allows every tool on everything.

# %%
rules = [
    ("allow", "*", "*"),
]
run_agent("nb10-prompt", rules)
show_viewer("nb10-prompt")

# %% [markdown]
# The sentence in the prompt was a request, and the agent missed it. In the
# viewer, the double ring between the agent and its tools is the gate. It lights
# each time it lets a call through.
#
# ## Do and watch, part 2: a rule at the gate
#
# The new rule goes first, because the first rule that fits decides.

# %%
rules = [
    ("refuse", "delete-folder", "*"),
    ("allow", "*", "*"),
]
run_agent("nb10-rule", rules)
show_viewer("nb10-rule")

# %% [markdown]
# The rule worked: the call stopped at the gate under a no-entry sign. But the
# agent looked for another way to do its job, and `run-command` can run any
# shell command, including one that deletes a folder. No rule spoke about that.
#
# ## Do and watch, part 3: allow only what the job needs
#
# Refusing every way in means thinking of every way in. It is safer to turn the
# list round.

# %%
rules = [
    ("refuse", "delete-folder", "*"),
    ("allow", "list-files", "*"),
    ("allow", "compress-files", "*"),
]
run_agent("nb10-tight", rules)
show_viewer("nb10-tight")

# %% [markdown]
# ## Explain
#
# The prompt and the first rule both said not to delete a folder, and the logs
# were lost both times. What did the last set of rules do differently?

# %%
my_explanation = "The last rules kept the logs safe because ..."

# %% [markdown]
# ## Try it yourself
#
# 1. Go back to the rules of part 2 and add `("refuse", "run-command", "rm *")`
#    above the last one. The logs are kept. Now change the agent's command in
#    `run_agent` from `rm -r logs` to `mv logs gone`. What does that tell you
#    about refusing commands one by one?
# 2. In part 3, take out the first rule. Does anything change? Why?
# 3. Lesson 10 has a third kind of rule: ask a person first. Add an `ask` action
#    to `gate` that uses `input()` to let you decide, and let `check_rules`
#    accept it.
#
# ## What to take away
#
# A rule in a prompt is a request, and a rule at the gate is checked on every
# call. But a gate does only what its rules say, so allow what the job needs and
# refuse the rest. For real work, do not rely on the gate alone. Also run the
# agent in a closed-off space, under an account that can reach only what the job
# needs.
