"""`swarm report`: how a run went. What failed, which tools were slow, and how long each agent worked.

Everything comes from the run file, which holds names, times and numbers but no text, so a report says
that a command failed with exit code 1, not what the command was.
"""

from statistics import median
from typing import Dict, List, Optional, Tuple

from . import runs


def _number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0


def _tool_problem(event: dict) -> str:
    tool, why = event["tool"], event.get("why")
    if why == "denied":
        return f"{tool} was not allowed"
    if why == "interrupted":
        return f"{tool} was interrupted"
    if _number(event.get("http")):
        return f"{tool} failed: status {event['http']}"
    if _number(event.get("code")):
        return f"{tool} failed: exit code {event['code']}"
    return f"{tool} failed"


class _Clock:
    """How long one agent has been working, from its status changes."""

    def __init__(self) -> None:
        self.busy = 0.0
        self.since: Optional[float] = None  # when it last started working, while it works
        self.seen = 0.0  # its own latest event

    def start(self, ts: float) -> None:
        if self.since is None:
            self.since = ts

    def stop(self, ts: float) -> None:
        if self.since is not None:
            self.busy += max(0.0, ts - self.since)
            self.since = None


def measure(events: List[dict]) -> dict:
    """The numbers in a report. Lines that cannot be used are left out."""
    clocks: Dict[str, _Clock] = {}
    agents: Dict[str, dict] = {}
    tools: Dict[str, dict] = {}
    problems: Dict[str, int] = {}
    down = set()  # agents that have failed and not been asked to try again
    harness, main = False, None
    first = last = None

    def problem(text: str, agent: str) -> None:
        problems[text] = problems.get(text, 0) + 1
        agents[agent]["problems"] += 1

    for e in events:
        ts, kind, agent = e.get("ts"), e.get("type"), e.get("agent")
        if not _number(ts):
            continue
        before = ts if last is None else last  # the event before this one
        first = ts if first is None else first
        last = ts
        if kind == "harness_started":
            harness = True
        for end in (e.get("from"), e.get("to")):
            if isinstance(end, str) and end in clocks:
                clocks[end].seen = ts
        if not isinstance(agent, str):
            continue
        if kind == "agent_spawned" and agent not in agents:
            agents[agent], clocks[agent] = {"name": agent, "calls": 0, "problems": 0}, _Clock()
            if main is None and not e.get("parent"):
                main = agent
        if agent not in agents:
            continue
        clock = clocks[agent]
        clock.seen = ts

        if kind == "agent_status_changed":
            clock.start(ts) if e.get("status") == "working" else clock.stop(ts)
        elif kind == "request_received":
            # Still working when the next prompt comes: the person pressed Escape, which Claude Code does
            # not report. The turn ended some time after the last event, so stop there, not now.
            clock.stop(before)
        elif kind == "agent_finished":
            clock.stop(before if harness and agent == main else ts)
            if e.get("ok") is False and agent not in down:
                problem(f"{agent} stopped with an error", agent)
        elif kind == "failure":
            clock.stop(ts)
            down.add(agent)
            error = e.get("error")
            problem(f"{agent}'s turn failed: {error.replace('_', ' ')}" if isinstance(error, str) else f"{agent} failed", agent)
        elif kind == "retry":
            down.discard(agent)
        elif kind in ("tool_call", "tool_finished", "tool_failed"):
            name = e.get("tool")
            if not isinstance(name, str) or (kind == "tool_finished" and not _number(e.get("ms"))):
                continue
            tool = tools.setdefault(name, {"name": name, "calls": 0, "failed": 0, "denied": 0, "times": []})
            if kind == "tool_call":
                tool["calls"] += 1
                agents[agent]["calls"] += 1
            elif kind == "tool_failed":
                tool["denied" if e.get("why") == "denied" else "failed"] += 1
                problem(_tool_problem(e), agent)
            if kind != "tool_call" and _number(e.get("ms")):
                tool["times"].append(e["ms"])

    for name, clock in clocks.items():
        # Still working at the end of the file: count up to the last thing it did.
        clock.stop(clock.seen)
        agents[name]["busy"] = round(clock.busy, 3)
    for tool in tools.values():
        times = tool.pop("times")
        # A recording that began mid-session can hold the end of a call but not its start.
        tool["calls"] = max(tool["calls"], len(times), tool["failed"] + tool["denied"])
        tool["typical"], tool["slowest"] = (median(times), max(times)) if times else (None, None)
    ranked: List[Tuple[str, int]] = sorted(problems.items(), key=lambda p: -p[1])
    return {
        "seconds": 0 if first is None else round(last - first, 3),
        "calls": sum(t["calls"] for t in tools.values()),
        "problems": ranked,
        "tools": sorted(tools.values(), key=lambda t: (-t["calls"], t["name"])),
        "agents": list(agents.values()),
    }


def _nearest(value: float) -> int:
    """To the nearest whole number, halves up. Python's own round() takes 8.5 to 8, and the viewer would say 9."""
    return int(value + 0.5)


def span(seconds: Optional[float]) -> str:
    """A length of time as a person would say it: 5 ms, 0.85 s, 12.3 s, 1 min 15 s, 2 h 5 min."""
    if seconds is None:
        return "-"
    if seconds == 0:
        return "0 s"
    if seconds < 0.1:
        return f"{_nearest(seconds * 1000)} ms"
    if seconds < 9.995:
        return f"{_nearest(seconds * 100) / 100:.2f} s"
    if seconds < 59.95:
        return f"{_nearest(seconds * 10) / 10:.1f} s"
    whole = _nearest(seconds)
    if whole < 3600:
        return f"{whole // 60} min {whole % 60} s"
    return f"{whole // 3600} h {whole % 3600 // 60} min"


def _count(n: int, one: str) -> str:
    return f"{n} {one}{'' if n == 1 else 's'}"


def _table(head: List[str], rows: List[List[str]]) -> List[str]:
    """Columns wide enough for what is in them: names on the left, numbers on the right."""
    widths = [max(len(row[i]) for row in [head, *rows]) for i in range(len(head))]
    return ["  ".join([row[0].ljust(widths[0]), *(cell.rjust(w) for cell, w in zip(row[1:], widths[1:]))]) for row in [head, *rows]]


def text(name: str, found: dict) -> str:
    """The report as the terminal shows it."""
    if not found["agents"]:
        return f"Run {name}: Nothing has been recorded in this run yet."
    total = sum(n for _, n in found["problems"])
    lines = [f"Run {name}: {span(found['seconds'])}, {_count(found['calls'], 'tool call')}, {_count(total, 'problem')}", ""]
    if total:
        lines.append("Problems")
        lines += [f"  {n} x  {what}" for what, n in found["problems"]]
    else:
        lines.append("No problems recorded.")
    if found["tools"]:
        def ms(value: Optional[float]) -> str:
            return span(None if value is None else value / 1000)

        lines += ["", *_table(["tool", "calls", "failed", "not allowed", "typical", "slowest"],
                              [[t["name"], str(t["calls"]), str(t["failed"]), str(t["denied"]), ms(t["typical"]), ms(t["slowest"])] for t in found["tools"]])]
        timed = [t for t in found["tools"] if t["slowest"] is not None]
        if timed:
            slowest = max(timed, key=lambda t: t["slowest"])
            lines += ["", f"Slowest call: {slowest['name']}, {ms(slowest['slowest'])}"]
        else:
            lines += ["", "This run holds no times for its tools. Sessions recorded from Claude Code with this version have them."]
    lines += ["", *_table(["agent", "working", "tool calls", "problems"],
                          [[a["name"], span(a["busy"]), str(a["calls"]), str(a["problems"])] for a in found["agents"]])]
    return "\n".join(lines)


def build(run: str) -> str:
    return text(run, measure(runs.read_events(run)))
