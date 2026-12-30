"""Helpers for the lab notebooks: find the lab kit, record runs, and show the viewer.

The notebooks record what their agents do with the same code the `swarm`
command uses, so the viewer draws a notebook run exactly as it draws a lab run.
"""

import os
import sys
import time
import urllib.request
from collections import deque
from pathlib import Path
from typing import Callable, List, NamedTuple, Optional, Tuple

KIT = Path(__file__).resolve().parent.parent
LABS = KIT / "labs"
sys.path.insert(0, str(KIT / "lib"))

from swarmkit import runs  # noqa: E402  (the path above has to be set first)

PORT = int(os.environ.get("SWARM_PORT", "8000"))
VIEWER = f"http://localhost:{PORT}/"


def viewer_is_running() -> bool:
    # The viewer is on this machine, so never go through a web proxy to reach it.
    direct = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with direct.open(VIEWER, timeout=2):
            return True
    except OSError:
        return False


def show_viewer(run: str, height: int = 620):
    """The viewer, playing one run, inside the notebook."""
    if not viewer_is_running():
        print(f"The viewer is not running. In a terminal, run:  swarm serve\nThen run this cell again. (Looked at {VIEWER})\n"
              "If it runs on another port, such as 8001, stop Jupyter and start it again with:  SWARM_PORT=8001 python3 -m notebook")
        return None
    from IPython.display import IFrame

    return IFrame(f"{VIEWER}?run={run}&play=1", width="100%", height=height)


def show_table(run: str) -> None:
    """What each agent ended up holding, as `swarm show` prints it."""
    summary = runs.summarise(run)
    print(f"{'agent':<12}{'holds':>8}{'budget':>8}  status")
    for agent in summary["agents"]:
        over = agent["held"] - agent["budget"]
        note = f"  OVER BUDGET by {over}" if over > 0 else ""
        print(f"{agent['name']:<12}{agent['held']:>8}{agent['budget']:>8}  {agent['status']}{note}")
    print(f"\nTokens used by the whole run: {summary['total']}")


def pause(seconds: float = 1.0) -> None:
    """Wait a moment, so each step can be followed in the viewer. Set PAUSE=0 to skip the waits."""
    time.sleep(seconds * float(os.environ.get("PAUSE", "1")))


class Agent:
    """An agent in a recorded run: the class from notebook 1, with a few more actions.

    Its context window holds at most `budget` words. When it is full, the
    oldest words fall out. Every action is recorded, so the viewer draws it.
    """

    def __init__(self, run: str, name: str, budget: int = runs.DEFAULT_BUDGET, parent: Optional["Agent"] = None, orchestrator: bool = False):
        self.run, self.name, self.budget = run, name, budget
        self.context: deque = deque(maxlen=budget)
        runs.spawn(run, name, parent.name if parent else None, orchestrator, budget)

    def take(self, text: str) -> None:
        """Put words into the context window, without recording anything."""
        self.context.extend(text.split())

    def remembers(self) -> str:
        """Everything still in the context window."""
        return " ".join(self.context)

    def read(self, text: str) -> None:
        self.take(text)
        runs.read(self.run, self.name, text)

    def status(self, value: str) -> None:
        """working, waiting or idle."""
        runs.status(self.run, self.name, value)

    def brief(self, worker: "Agent", text: str) -> None:
        """Send `worker` its instructions."""
        worker.take(text)
        runs.brief(self.run, worker.name, text, sender=self.name)

    def send_result(self, to: "Agent", text: str, raw: Optional[int] = None) -> None:
        """Send work back (or on). `raw` is how many words the full work was, if `text` sums it up."""
        to.take(text)
        runs.result(self.run, self.name, text, to=to.name, raw=raw)

    def message(self, to: "Agent", text: str) -> None:
        """A message between peers: neither has to be in charge of the other."""
        to.take(text)
        runs.message(self.run, self.name, to.name, text)

    def finish(self, ok: bool = True) -> None:
        runs.finish(self.run, self.name, ok)


# ---------------------------------------------------------------------------
# Team shapes, used from notebook 5 on. They record the same events as
# `swarm run`, so a team made here looks the same as one made from a plan file.

DEFAULT_BRIEF = "Do your part of the job and send me the result."


class Stage(NamedTuple):
    """One working agent: its name, its budget, what it does to the text it is given, and its brief."""

    name: str
    budget: int
    work: Callable[[str], str]
    brief: str = DEFAULT_BRIEF


class Check(NamedTuple):
    """A separate agent that checks the final result. `test` returns (passed, what it says)."""

    name: str
    budget: int
    test: Callable[[str], Tuple[bool, str]]


def _words(text: str) -> str:
    n = runs.count_words(text)
    return f"{n} word{'s' if n != 1 else ''}"


def _check(run: str, check: Optional[Check], data: str, lead: Optional[Agent], last: Agent) -> bool:
    if check is None:
        return True
    checker = Agent(run, check.name, check.budget, parent=lead)
    if lead is None:
        last.send_result(checker, data)
    else:
        lead.brief(checker, data)
    checker.status("working")
    pause()
    passed, verdict = check.test(data)
    if lead is not None:
        checker.send_result(lead, verdict)
    if not passed:
        runs.fail(run, checker.name)
    checker.finish(passed)
    print(f"{checker.name} checked the result: {verdict}")
    return passed


def run_pipeline(run: str, data: str, stages: List[Stage], check: Optional[Check] = None) -> Tuple[bool, str]:
    """Each agent works on what the one before it passed on. Nobody is in charge."""
    runs.new_run(run, replace=True)
    agents = [Agent(run, s.name, s.budget) for s in stages]
    previous = None
    for stage, agent in zip(stages, agents):
        if stage.brief != DEFAULT_BRIEF:
            agent.read(stage.brief)
        if previous is None:
            agent.read(data)
            got = f"read the input ({_words(data)})"
        else:
            previous.send_result(agent, data)
            previous.finish()
            got = f"was passed {_words(data)} by {previous.name}"
        agent.status("working")
        pause()
        out = stage.work(data)
        print(f"{agent.name} {got} and produced {_words(out)}.")
        data, previous = out, agent
    passed = _check(run, check, data, None, previous)
    previous.finish()
    return passed, data


def run_orchestrator(run: str, data: str, lead_budget: int, stages: List[Stage], check: Optional[Check] = None) -> Tuple[bool, str]:
    """A lead hands each worker its part, and every result comes back to the lead."""
    runs.new_run(run, replace=True)
    lead = Agent(run, "lead", lead_budget, orchestrator=True)
    lead.status("working")
    first = True
    for stage in stages:
        worker = Agent(run, stage.name, stage.budget, parent=lead)
        # The first worker reads the input itself. Each later one is sent the result so far.
        sent = stage.brief if first else stage.brief + "\n" + data
        lead.brief(worker, sent)
        lead.status("waiting")
        worker.status("working")
        if first:
            worker.read(data)
        pause()
        out = stage.work(data)
        worker.send_result(lead, out)
        worker.finish()
        lead.status("working")
        print(f"{worker.name} was given {_words(data if first else sent)} and returned {_words(out)} to the lead.")
        data, first = out, False
    passed = _check(run, check, data, lead, lead)
    lead.finish(passed)
    return passed, data
