"""Run files: one JSON line per event, appended as the lab scripts work.

A run is a file called <name>.jsonl in the runs folder. The viewer reads the
same file, so the field names here match the viewer's event types exactly.
"""

import fcntl
import json
import os
import re
import time
from pathlib import Path
from typing import Dict, List, Optional

NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$")
NAME_RULE = "Use letters, numbers, - and _ only, starting with a letter or number, at most 40 characters."
# The viewer uses this word to mean "whichever run is current", so no run may be called it.
RESERVED = ("current",)
STATUSES = ("idle", "working", "waiting")
DEFAULT_BUDGET = 500


class SwarmError(Exception):
    """A problem to show the learner as one plain sentence, without a traceback."""


def runs_dir() -> Path:
    return Path(os.environ.get("SWARM_RUNS") or Path.home() / "swarm-runs")


def count_words(text: str) -> int:
    """In the labs one token is one word: anything separated by spaces or line breaks."""
    return len(text.split())


def check_name(name: str, what: str) -> None:
    if not NAME.match(name):
        raise SwarmError(f"'{name}' cannot be used as {what}. {NAME_RULE}")


def run_path(name: str) -> Path:
    return runs_dir() / f"{name}.jsonl"


def current_run() -> str:
    """The run that events go to: $SWARM_RUN if set, otherwise the last one started."""
    name = os.environ.get("SWARM_RUN") or ""
    if not name:
        pointer = runs_dir() / "current"
        name = pointer.read_text().strip() if pointer.exists() else ""
    if not name:
        raise SwarmError("There is no run yet. Start one first: swarm new my-run")
    check_name(name, "a run name")
    if not run_path(name).exists():
        raise SwarmError(f"There is no run called '{name}'. Start it first: swarm new {name}")
    return name


def new_run(name: str, replace: bool = False) -> Path:
    check_name(name, "a run name")
    if name in RESERVED:
        raise SwarmError(f"'{name}' is a word the viewer keeps for itself. Choose another run name.")
    folder = runs_dir()
    folder.mkdir(parents=True, exist_ok=True)
    path = run_path(name)
    if path.exists() and not replace:
        raise SwarmError(
            f"A run called '{name}' already exists. Choose another name, or start it again with: swarm new {name} --replace"
        )
    # Always a brand-new file, never the old one emptied: that is how the viewer's
    # live stream can tell that the run was started again.
    fresh = folder / f".{name}.new"
    fresh.write_text("")
    os.replace(fresh, path)
    (folder / "current").write_text(name + "\n")
    return path


def read_events(name: str) -> List[dict]:
    events = []
    for line in run_path(name).read_text().splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue  # A line someone edited by hand. The viewer reports it; recording carries on.
        if isinstance(event, dict):
            events.append(event)
    return events


def agents_in(events: List[dict]) -> Dict[str, dict]:
    """Every agent spawned so far, by name, with its spawn event."""
    return {e["agent"]: e for e in events if e.get("type") == "agent_spawned" and isinstance(e.get("agent"), str)}


def append(name: str, event: dict) -> dict:
    """Add one event as one line. Safe when several scripts record at the same moment."""
    record = {"ts": round(time.time(), 3), **event}
    line = json.dumps(record, separators=(",", ":")) + "\n"
    with open(run_path(name), "a") as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        handle.write(line)
        handle.flush()
    return record


def need_agent(agents: Dict[str, dict], agent: str, run: str) -> dict:
    if agent not in agents:
        raise SwarmError(f"No agent called '{agent}' has been spawned in run '{run}'. Spawn it first: swarm spawn {agent}")
    return agents[agent]


def spawn(run: str, agent: str, parent: Optional[str], orchestrator: bool, budget: int) -> dict:
    check_name(agent, "an agent name")
    agents = agents_in(read_events(run))
    if agent in agents:
        raise SwarmError(f"An agent called '{agent}' is already in run '{run}'. Each agent needs its own name.")
    if budget <= 0:
        raise SwarmError(f"A budget must be a whole number above 0, but {budget} was given.")
    event = {"type": "agent_spawned", "agent": agent, "budget": budget}
    if parent is not None:
        need_agent(agents, parent, run)
        event["parent"] = parent
    if orchestrator:
        event["orchestrator"] = True
    return append(run, event)


def _other_end(agents: Dict[str, dict], agent: str, given: Optional[str], flag: str, run: str) -> str:
    """Who is at the other end of a brief or result: the one named, or else the agent's parent."""
    if given is not None:
        need_agent(agents, given, run)
        return given
    parent = agents[agent].get("parent")
    if parent is None:
        raise SwarmError(f"'{agent}' has no parent, so say who the other agent is with {flag} NAME.")
    return parent


def brief(run: str, to: str, text: str, sender: Optional[str] = None) -> dict:
    agents = agents_in(read_events(run))
    need_agent(agents, to, run)
    source = _other_end(agents, to, sender, "--from", run)
    return append(run, {"type": "brief_sent", "from": source, "to": to, "tokens": count_words(text)})


def result(run: str, sender: str, text: str, to: Optional[str] = None, raw: Optional[int] = None) -> dict:
    agents = agents_in(read_events(run))
    need_agent(agents, sender, run)
    target = _other_end(agents, sender, to, "--to", run)
    event = {"type": "result_returned", "from": sender, "to": target, "tokens": count_words(text)}
    if raw is not None and raw > event["tokens"]:
        event["rawTokens"] = raw
    return append(run, event)


def read(run: str, agent: str, text: str) -> dict:
    """The agent reads something itself, which fills its own context window."""
    need_agent(agents_in(read_events(run)), agent, run)
    return append(run, {"type": "context_changed", "agent": agent, "delta": count_words(text)})


def status(run: str, agent: str, value: str) -> dict:
    need_agent(agents_in(read_events(run)), agent, run)
    if value not in STATUSES:
        raise SwarmError(f"'{value}' is not a status. Use one of: {', '.join(STATUSES)}.")
    return append(run, {"type": "agent_status_changed", "agent": agent, "status": value})


def finish(run: str, agent: str, ok: bool = True) -> dict:
    need_agent(agents_in(read_events(run)), agent, run)
    event = {"type": "agent_finished", "agent": agent}
    if not ok:
        event["ok"] = False
    return append(run, event)


def message(run: str, sender: str, to: str, text: str) -> dict:
    """One peer sends another a message. Neither has to be the other's parent."""
    agents = agents_in(read_events(run))
    need_agent(agents, sender, run)
    need_agent(agents, to, run)
    if sender == to:
        raise SwarmError(f"'{sender}' cannot send a message to itself. Name two different agents.")
    return append(run, {"type": "message_sent", "from": sender, "to": to, "tokens": count_words(text)})


def handoff(run: str, to: str, sender: Optional[str] = None) -> dict:
    """The baton moves to another agent. With no sender, the baton simply starts there."""
    agents = agents_in(read_events(run))
    need_agent(agents, to, run)
    event = {"type": "handoff", "to": to}
    if sender is not None:
        need_agent(agents, sender, run)
        if sender == to:
            raise SwarmError(f"'{to}' already holds the baton. Hand it to a different agent.")
        event["from"] = sender
    return append(run, event)


def check_key(key: str) -> None:
    if not key.strip() or len(key) > 40 or "\n" in key:
        raise SwarmError("The name of a note must be 1 to 40 characters on one line, for example: findings")


def memory_write(run: str, agent: str, key: str) -> dict:
    need_agent(agents_in(read_events(run)), agent, run)
    check_key(key)
    return append(run, {"type": "memory_write", "agent": agent, "key": key})


def memory_read(run: str, agent: str, key: str, text: Optional[str] = None) -> dict:
    need_agent(agents_in(read_events(run)), agent, run)
    check_key(key)
    event = {"type": "memory_read", "agent": agent, "key": key}
    if text is not None:
        event["tokens"] = count_words(text)
    return append(run, event)


def conflict(run: str, first: str, second: str, key: str) -> dict:
    agents = agents_in(read_events(run))
    need_agent(agents, first, run)
    need_agent(agents, second, run)
    if first == second:
        raise SwarmError("A conflict needs two different agents.")
    check_key(key)
    return append(run, {"type": "conflict", "agents": [first, second], "key": key})


def fail(run: str, agent: str) -> dict:
    need_agent(agents_in(read_events(run)), agent, run)
    return append(run, {"type": "failure", "agent": agent})


def retry(run: str, agent: str, attempt: int, text: Optional[str] = None) -> dict:
    """The agent is asked to try again. `attempt` counts the retries: the first retry is 1."""
    need_agent(agents_in(read_events(run)), agent, run)
    if attempt < 1:
        raise SwarmError(f"A retry number must be 1 or more, but {attempt} was given.")
    event = {"type": "retry", "agent": agent, "attempt": attempt}
    if text is not None:
        event["tokens"] = count_words(text)
    return append(run, event)


def tool(run: str, agent: str, name: str, text: Optional[str] = None, allowed: bool = False) -> dict:
    """An agent asks for a tool. `allowed` says that a gate checked the call and let it through."""
    need_agent(agents_in(read_events(run)), agent, run)
    check_key(name)
    event = {"type": "tool_call", "agent": agent, "tool": name}
    if text is not None:
        event["tokens"] = count_words(text)
    if allowed:
        event["gate"] = "allowed"
    return append(run, event)


def refuse(run: str, agent: str, name: str) -> dict:
    """The harness's gate refuses the agent's last call to this tool, so the tool never runs."""
    need_agent(agents_in(read_events(run)), agent, run)
    check_key(name)
    return append(run, {"type": "tool_failed", "agent": agent, "tool": name, "why": "denied"})


# The harness of a lab run. The bridge calls its own "claude", which is how the viewer tells them apart.
LAB_HARNESS = "lab"


def _has_harness(run: str) -> bool:
    return any(e.get("type") == "harness_started" for e in read_events(run))


def harness(run: str, label: str, tools: List[str], machine: Optional[str] = None, gate: Optional[str] = None) -> dict:
    """The program round the agents starts, so the viewer draws its tools, its gate and the person who calls it."""
    if _has_harness(run):
        raise SwarmError(f"Run '{run}' already has a harness. A run can have only one.")
    if not tools:
        raise SwarmError("A harness needs at least one tool, for example: --tool list-files")
    for name in tools:
        check_key(name)
        if tools.count(name) > 1:
            raise SwarmError(f"The tool '{name}' is named twice. Name each tool once.")
    event = {"type": "harness_started", "harness": LAB_HARNESS, "label": label, "caller": "you", "tools": list(tools)}
    if machine is not None:
        event["machine"] = machine
    if gate is not None:
        event["gate"] = gate
    return append(run, event)


def _through_harness(run: str, kind: str, agent: str, text: str) -> dict:
    need_agent(agents_in(read_events(run)), agent, run)
    if not _has_harness(run):
        raise SwarmError(f"Run '{run}' has no harness yet. Start one first: swarm harness my-harness --tool list-files")
    return append(run, {"type": kind, "harness": LAB_HARNESS, "agent": agent, "tokens": count_words(text)})


def request(run: str, agent: str, text: str) -> dict:
    """The person asks for something, and the harness passes it to the agent."""
    return _through_harness(run, "request_received", agent, text)


def answer(run: str, agent: str, text: str) -> dict:
    """The agent answers the person, through the harness."""
    return _through_harness(run, "answer_sent", agent, text)


def list_runs() -> List[dict]:
    """Every run, newest first, for `swarm runs` and the viewer's "My runs"."""
    folder = runs_dir()
    if not folder.is_dir():
        return []
    pointer = folder / "current"
    current = pointer.read_text().strip() if pointer.exists() else ""
    found = []
    for path in folder.glob("*.jsonl"):
        if not NAME.match(path.stem):
            continue
        with open(path) as handle:
            events = sum(1 for line in handle if line.strip())
        found.append({"name": path.stem, "events": events, "modified": round(path.stat().st_mtime, 3), "current": path.stem == current})
    return sorted(found, key=lambda r: (-r["modified"], r["name"]))


def summarise(name: str) -> dict:
    """What a run adds up to: what each agent holds, and how long the run took.

    The sums follow the viewer: tokens count for whoever receives or reads them.
    """
    events = read_events(name)
    agents: Dict[str, dict] = {}
    total = 0

    def gain(agent: object, tokens: object) -> None:
        nonlocal total
        if isinstance(agent, str) and agent in agents and isinstance(tokens, (int, float)):
            agents[agent]["held"] = max(0, agents[agent]["held"] + tokens)
            if tokens > 0:
                total += tokens

    for e in events:
        kind = e.get("type")
        if kind == "agent_spawned" and e.get("agent") not in agents:
            agents[e["agent"]] = {"name": e["agent"], "parent": e.get("parent") or "", "budget": e.get("budget", DEFAULT_BUDGET), "held": 0, "status": "idle"}
        elif kind in ("brief_sent", "result_returned", "message_sent"):
            gain(e.get("to"), e.get("tokens"))
        elif kind == "context_changed":
            gain(e.get("agent"), e.get("delta"))
            # A real harness can say how big the window really is (Claude Code does, through the bridge).
            if e.get("agent") in agents and isinstance(e.get("budget"), int) and e["budget"] > 0:
                agents[e["agent"]]["budget"] = e["budget"]
        elif kind in ("tool_call", "memory_read", "retry", "request_received"):
            # A request (recorded from a real harness) reaches its agent as the viewer draws it.
            gain(e.get("agent"), e.get("tokens", 0))
        if kind == "agent_status_changed" and e.get("agent") in agents:
            agents[e["agent"]]["status"] = e.get("status")
        elif kind == "agent_finished" and e.get("agent") in agents:
            agents[e["agent"]]["status"] = "error" if e.get("ok") is False else "done"
        elif kind == "failure" and e.get("agent") in agents:
            agents[e["agent"]]["status"] = "error"
        elif kind == "retry" and e.get("agent") in agents:
            agents[e["agent"]]["status"] = "idle"

    stamps = [e["ts"] for e in events if isinstance(e.get("ts"), (int, float))]
    seconds = round(max(stamps) - min(stamps), 1) if stamps else 0
    return {"name": name, "events": len(events), "seconds": seconds, "total": total, "agents": list(agents.values())}
