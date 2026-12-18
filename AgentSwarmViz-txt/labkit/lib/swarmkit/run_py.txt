"""Runs a plan: starts its agents, moves the data between them and records every step.

Each working agent has a shell command. The command gets its data on standard
input and whatever it prints is its result. The plan's shape decides how the
data moves:

  pipeline      Each agent passes its result straight to the next one in the list.
  orchestrator  A lead hands each worker its part and gets every result back.
"""

import json
import os
import subprocess
import time
from pathlib import Path
from typing import Optional, Tuple

from . import runs
from .plan import check_plan
from .runs import SwarmError, count_words

DEFAULT_BRIEF = "Do your part of the job and send me the result."


def _words(n: int) -> str:
    return f"{n} word{'s' if n != 1 else ''}"


def _command(command: str, data: str, folder: Path, run: str) -> Tuple[int, str]:
    """Run one agent's command in the plan's folder. Its error messages go straight to the screen."""
    done = subprocess.run(
        ["bash", "-o", "pipefail", "-c", command],
        cwd=str(folder), input=data, stdout=subprocess.PIPE, universal_newlines=True,
        env={**os.environ, "SWARM_RUN": run},
    )
    time.sleep(float(os.environ.get("PAUSE") or 1))  # so each step can be followed in the viewer
    return done.returncode, done.stdout


def _stopped(name: str, code: int, command: str) -> str:
    return f"{name} failed: its command stopped with exit code {code}. The command was: {command}"


def _verify(run: str, step: Optional[dict], data: str, folder: Path, lead: Optional[str], last: str, say) -> bool:
    """A separate agent checks the final result. Its command exits with 0 when the result passes."""
    if step is None:
        return True
    name = step["name"]
    runs.spawn(run, name, lead, False, step["budget"])
    if lead is None:
        runs.result(run, last, data, to=name)
    else:
        runs.brief(run, name, data)
    runs.status(run, name, "working")
    code, report = _command(step["command"], data, folder, run)
    passed = code == 0
    verdict = report.strip() or ("The result passed the check." if passed else "The result did not pass the check.")
    if lead is not None:
        runs.result(run, name, verdict)
    if not passed:
        runs.fail(run, name)
    runs.finish(run, name, passed)
    say(f"{name} checked the result: {verdict}")
    return passed


def _pipeline(run: str, plan: dict, data: str, folder: Path, say) -> Tuple[bool, str]:
    agents = plan["agents"]
    for agent in agents:
        runs.spawn(run, agent["name"], None, False, agent["budget"])
    previous = None
    for agent in agents:
        name = agent["name"]
        if "brief" in agent:
            runs.read(run, name, (folder / agent["brief"]).read_text(errors="replace"))
        if previous is None:
            runs.read(run, name, data)
            got = f"read {plan['input']} ({_words(count_words(data))})"
        else:
            # The same picture as the pipeline in lesson 5: a result block moves along the line.
            runs.result(run, previous, data, to=name)
            runs.finish(run, previous)
            got = f"was passed {_words(count_words(data))} by {previous}"
        runs.status(run, name, "working")
        code, out = _command(agent["command"], data, folder, run)
        if code != 0:
            runs.fail(run, name)
            runs.finish(run, name, False)
            say(_stopped(name, code, agent["command"]))
            return False, ""
        say(f"{name} {got} and produced {_words(count_words(out))}.")
        data, previous = out, name
    passed = _verify(run, plan.get("verify"), data, folder, None, previous, say)
    runs.finish(run, previous)
    return passed, data


def _orchestrator(run: str, plan: dict, data: str, folder: Path, say) -> Tuple[bool, str]:
    lead, workers = plan["agents"][0], plan["agents"][1:]
    runs.spawn(run, lead["name"], None, True, lead["budget"])
    runs.status(run, lead["name"], "working")
    first = True
    for agent in workers:
        name = agent["name"]
        runs.spawn(run, name, lead["name"], False, agent["budget"])
        words = (folder / agent["brief"]).read_text(errors="replace") if "brief" in agent else DEFAULT_BRIEF
        # The first worker reads the input file itself. Each later one is sent the result so far by the lead.
        sent = words if first else words + "\n" + data
        runs.brief(run, name, sent)
        runs.status(run, lead["name"], "waiting")
        runs.status(run, name, "working")
        if first:
            runs.read(run, name, data)
            got = f"read {plan['input']} ({_words(count_words(data))})"
        else:
            got = f"was sent {_words(count_words(sent))} by {lead['name']} (its brief and the result so far)"
        code, out = _command(agent["command"], data, folder, run)
        if code != 0:
            runs.fail(run, name)
            runs.finish(run, name, False)
            runs.finish(run, lead["name"], False)
            say(_stopped(name, code, agent["command"]))
            return False, ""
        runs.result(run, name, out)
        runs.finish(run, name)
        runs.status(run, lead["name"], "working")
        say(f"{name} {got} and returned {_words(count_words(out))} to {lead['name']}.")
        data, first = out, False
    passed = _verify(run, plan.get("verify"), data, folder, lead["name"], lead["name"], say)
    runs.finish(run, lead["name"], passed)
    return passed, data


def execute(path: Path, say=print) -> int:
    problems, _ = check_plan(path)
    if problems:
        count = len(problems)
        raise SwarmError(f"{path} has {count} problem{'s' if count != 1 else ''}, so it cannot be run yet. See them with: swarm check {path}")
    plan = json.loads(path.read_text())
    if "shape" not in plan:
        raise SwarmError(f'{path} has no shape, so it cannot be run. Add "shape": "pipeline" or "shape": "orchestrator".')
    folder, run = path.parent, plan["run"]
    data = (folder / plan["input"]).read_text(errors="replace")

    runs.new_run(run, replace=True)
    say(f"Started run '{run}' as {'a pipeline' if plan['shape'] == 'pipeline' else 'an orchestrator with workers'}.")
    passed, result = (_pipeline if plan["shape"] == "pipeline" else _orchestrator)(run, plan, data, folder, say)
    if result:
        out = folder / "work" / f"{run}.txt"
        out.parent.mkdir(exist_ok=True)
        out.write_text(result)
        say(f"\nThe final result, also saved in work/{run}.txt:\n")
        say(result.rstrip("\n"))
    for agent in runs.summarise(run)["agents"]:
        if agent["held"] > agent["budget"]:
            say(f"\n{agent['name']} was given {agent['held']} words but its budget is {agent['budget']}. A real agent would have lost the oldest {agent['held'] - agent['budget']} of them.")
    if not passed:
        say("\nThe run did not finish well. Read the lines above to see which agent had the problem.")
    return 0 if passed else 1
