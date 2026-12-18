"""`swarm bridge`: record a real Claude Code session and turn it into a run.

Claude Code runs a command on each hook event (a tool call, a subagent starting
or stopping, a turn ending) and gives it the event as JSON on standard input.
`swarm bridge record` is that command. It keeps only what the viewer needs:
event names, agent ids and types, tool names, timings and word *counts*. It
never keeps prompt text, file contents, command lines or paths, so a recording
is safe to share and to show on a projector.

`swarm bridge convert` turns a recording into an ordinary run, timed by when
each event really happened, so the viewer can replay it at real speed
(`?run=NAME&pace=real`). `swarm bridge show` prints the recording as a
timeline, one event per line with its time and its JSON.

What the hooks tell us, from a recorded session (Claude Code 2.1):
  - Tool events inside a subagent carry `agent_id` and `agent_type`; the main
    agent's carry neither.
  - The `Agent` tool starts a subagent. Its PostToolUse `tool_response` names
    the new subagent (`agentId`), which links the brief to the subagent.
  - A background subagent's result reaches the main agent after
    `SubagentStop`, as a new turn whose prompt is a task notification.
  - A tool the session may not use gets a PreToolUse and no PostToolUse.
"""

from __future__ import annotations

import fcntl
import json
import os
import re
import time
from pathlib import Path
from typing import Dict, Iterable, List, Optional

from . import runs

MAIN = "main"
# The events worth recording. Others are ignored if a settings file sends them.
EVENTS = ("SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "SubagentStart", "SubagentStop", "Stop", "SessionEnd")
AGENT_TOOLS = ("Agent", "Task")  # "Task" is the tool's name before Claude Code 2.1.63.
NOTIFICATION = re.compile(r"^\s*<task-notification>")
DEFAULT_LOG = "claude-hooks.jsonl"
HARNESS = "claude"
# The tool ring the viewer draws, in order. Fixed, so no tool ever moves when a new one is first used.
# Other tools (connectors, skills, plugins) are still drawn, as a beam beside the agent that used them.
TOOLS = ["Read", "Glob", "Grep", "Edit", "Write", "Bash", "WebFetch", "Agent"]
STACK = {"label": "Claude Code", "caller": "you", "machine": "this computer", "tools": TOOLS}


def log_path() -> Path:
    """Where `record` writes: $SWARM_BRIDGE_LOG, or claude-hooks.jsonl in the runs folder."""
    named = os.environ.get("SWARM_BRIDGE_LOG")
    return Path(named) if named else runs.runs_dir() / DEFAULT_LOG


def _words(value: object) -> int:
    return runs.count_words(value) if isinstance(value, str) else 0


def clean(hook: dict, received: float) -> dict:
    """The parts of one hook input that the viewer uses. No text, no paths."""
    record: dict = {"recv": round(received, 3), "event": hook.get("hook_event_name")}
    for key in ("agent_id", "agent_type", "tool_name", "tool_use_id", "duration_ms", "source"):
        if hook.get(key) is not None:
            record[key] = hook[key]
    event = record["event"]
    tool_input = hook.get("tool_input") if isinstance(hook.get("tool_input"), dict) else {}
    if event == "UserPromptSubmit":
        prompt = hook.get("prompt")
        if isinstance(prompt, str) and NOTIFICATION.match(prompt):
            record["notification"] = True
        else:
            record["words"] = _words(prompt)
    if record.get("tool_name") in AGENT_TOOLS:
        # A subagent's description is a short label its caller chose ("code-counter"): a name, not content.
        if isinstance(tool_input.get("description"), str):
            record["description"] = tool_input["description"][:40]
        if isinstance(tool_input.get("subagent_type"), str):
            record["subagent_type"] = tool_input["subagent_type"]
        record["words"] = _words(tool_input.get("prompt"))
        response = hook.get("tool_response")
        if event == "PostToolUse" and isinstance(response, dict):
            if isinstance(response.get("agentId"), str):
                record["started"] = response["agentId"]
            if response.get("isAsync") is not None:
                record["background"] = bool(response["isAsync"])
    if event in ("Stop", "SubagentStop"):
        record["words"] = _words(hook.get("last_assistant_message"))
        tasks = hook.get("background_tasks")
        if isinstance(tasks, list):
            record["running"] = [t.get("id") for t in tasks if isinstance(t, dict) and t.get("status") == "running"]
    return record


def record(stdin_text: str, received: Optional[float] = None, path: Optional[Path] = None, run: Optional[str] = None) -> Optional[dict]:
    """Keep one hook input, and with `run`, draw it live in that run. Never raises: a hook must not
    disturb the session it watches."""
    try:
        hook = json.loads(stdin_text)
        if not isinstance(hook, dict) or hook.get("hook_event_name") not in EVENTS:
            return None
        line = clean(hook, time.time() if received is None else received)
        target = path or log_path()
        target.parent.mkdir(parents=True, exist_ok=True)
        with open(target, "a") as handle:
            # Hooks run in the background and can arrive together: one whole line at a time.
            fcntl.flock(handle, fcntl.LOCK_EX)
            handle.write(json.dumps(line, separators=(",", ":")) + "\n")
            handle.flush()
        if run is not None:
            draw_live(line, run)
        return line
    except Exception:  # noqa: BLE001 - see the docstring
        return None


def _state_path(run: str) -> Path:
    return runs.runs_dir() / f".{run}.bridge.json"


def draw_live(line: dict, run: str) -> List[dict]:
    """Add the run events for one record to `run` as it happens. A new session starts the run again;
    a resumed one carries on. Hooks run in the background and can arrive together, so one at a time."""
    runs.check_name(run, "a run name")
    folder = runs.runs_dir()
    folder.mkdir(parents=True, exist_ok=True)
    with open(folder / f".{run}.bridge.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        fresh = line["event"] == "SessionStart" and line.get("source") in (None, "startup", "clear")
        state_file = _state_path(run)
        if fresh or not runs.run_path(run).exists():
            runs.new_run(run, replace=True)
            state: Optional[dict] = None
        else:
            try:
                state = json.loads(state_file.read_text())
            except (OSError, ValueError):
                state = None
        bridge = Bridge(state)
        events = bridge.feed(line)
        with open(runs.run_path(run), "a") as handle:
            fcntl.flock(handle, fcntl.LOCK_EX)
            handle.write(run_events_text(events))
            handle.flush()
        state_file.write_text(json.dumps(bridge.state()))
        return events


def read_log(path: Path) -> List[dict]:
    """A recording, in the order the events arrived. Lines that are not records are skipped."""
    out = []
    for line in path.read_text().splitlines():
        try:
            item = json.loads(line)
        except ValueError:
            continue
        if isinstance(item, dict) and isinstance(item.get("recv"), (int, float)) and item.get("event") in EVENTS:
            out.append(item)
    return sorted(out, key=lambda r: r["recv"])


def _slug(text: str) -> str:
    slug = re.sub(r"[^A-Za-z0-9_-]+", "-", text).strip("-_")[:40]
    return slug if slug and runs.NAME.match(slug) else ""


class Bridge:
    """Turns hook records into run events, one record at a time.

    The same code runs live (the recorder keeps this state in a file between hook calls, because each
    hook is a separate process) and afterwards (`convert` runs it over a whole recording), so both give
    the same events. Nothing already written is ever changed: a subagent is named when it starts.
    """

    def __init__(self, state: Optional[dict] = None):
        s = state or {}
        self.started_main: bool = s.get("started_main", False)
        self.names: Dict[str, str] = s.get("names", {})  # subagent id -> its name in the run
        self.callers: Dict[str, str] = s.get("callers", {})  # subagent id -> the name of who started it
        self.calls: List[dict] = s.get("calls", [])  # Agent calls: tool_use_id, caller, words, label, type, agent
        self.finished: List[str] = s.get("finished", [])
        self.count: int = s.get("count", 0)  # subagents named so far, for "subagent-N"

    def state(self) -> dict:
        return {"started_main": self.started_main, "names": self.names, "callers": self.callers, "calls": self.calls, "finished": self.finished, "count": self.count}

    def _who(self, record: dict) -> str:
        return self.names.get(record.get("agent_id", ""), MAIN)

    def _name(self, label: str) -> str:
        self.count += 1
        base = _slug(label) or f"subagent-{self.count}"
        taken = {MAIN, *self.names.values()}
        name, n = base, 1
        while name in taken:
            n += 1
            name = f"{base[:36]}-{n}"
        return name

    def _call_for(self, agent_id: str, agent_type: str) -> Optional[dict]:
        """The Agent call that started this subagent: the one whose response named it, or else the
        oldest unmatched call of the same type (SubagentStart can arrive just before that response)."""
        for call in self.calls:
            if call.get("agent") == agent_id:
                return call
        for call in self.calls:
            if call.get("agent") is None and call.get("type") in (agent_type, None):
                call["agent"] = agent_id
                return call
        return None

    def feed(self, r: dict) -> List[dict]:
        """The run events one hook record adds, stamped with when it really happened."""
        ts, event = r["recv"], r["event"]
        out: List[dict] = []

        def add(**fields: object) -> None:
            out.append({"ts": ts, **fields})

        if not self.started_main:
            # The session's own agent. A recording that began mid-session starts it at the first record.
            self.started_main = True
            # Draw the whole stack, as the introduction does: the caller and screen, the harness, its tools.
            add(type="harness_started", harness=HARNESS, **STACK)
            add(type="agent_spawned", agent=MAIN, orchestrator=True, budget=runs.DEFAULT_BUDGET)
        tool = r.get("tool_name")
        if event == "UserPromptSubmit":
            if not r.get("notification"):
                # The person's prompt comes in through the screen. (A task notification is a subagent's
                # result reaching the main agent, already drawn when the subagent stopped.)
                add(type="request_received", harness=HARNESS, agent=MAIN, tokens=r.get("words", 0))
            add(type="agent_status_changed", agent=MAIN, status="working")
        elif event == "PreToolUse" and tool in AGENT_TOOLS:
            add(type="tool_call", agent=self._who(r), tool=tool)  # Starting a subagent is a tool call.
            self.calls.append({"tool_use_id": r.get("tool_use_id"), "caller": self._who(r), "words": r.get("words", 0), "label": r.get("description"), "type": r.get("subagent_type"), "agent": None})
        elif event == "PostToolUse" and tool in AGENT_TOOLS and r.get("started"):
            # The response names the subagent this call started; remember it, unless already matched.
            for call in self.calls:
                if call.get("tool_use_id") == r.get("tool_use_id") and call.get("agent") is None:
                    call["agent"] = r["started"]
        elif event == "SubagentStart" and r.get("agent_id") and r["agent_id"] not in self.names:
            agent_id = r["agent_id"]
            call = self._call_for(agent_id, r.get("agent_type"))
            name = self._name((call or {}).get("label") or r.get("agent_type") or "")
            caller = (call or {}).get("caller", MAIN)
            self.names[agent_id], self.callers[agent_id] = name, caller
            add(type="agent_spawned", agent=name, parent=caller, budget=runs.DEFAULT_BUDGET)
            add(type="brief_sent", **{"from": caller}, to=name, tokens=(call or {}).get("words", 0))
            add(type="agent_status_changed", agent=name, status="working")
        elif event == "PreToolUse" and tool:
            if r.get("agent_id") and r["agent_id"] not in self.names:
                return out  # A subagent we never saw start.
            add(type="tool_call", agent=self._who(r), tool=tool)
        elif event == "SubagentStop" and r.get("agent_id") in self.names and r["agent_id"] not in self.finished:
            self.finished.append(r["agent_id"])
            name = self.names[r["agent_id"]]
            add(type="result_returned", **{"from": name}, to=self.callers[r["agent_id"]], tokens=r.get("words", 0))
            add(type="agent_finished", agent=name)
        elif event == "Stop" and not r.get("agent_id"):
            if r.get("words"):
                add(type="answer_sent", harness=HARNESS, agent=MAIN, tokens=r["words"])  # Its reply, on the screen.
            add(type="agent_status_changed", agent=MAIN, status="waiting" if r.get("running") else "idle")
        elif event == "SessionEnd":
            add(type="agent_finished", agent=MAIN)
        return out


def to_events(records: List[dict]) -> List[dict]:
    """Run-file events for a whole recording: the same as feeding it live, one record at a time."""
    bridge = Bridge()
    return [event for r in records for event in bridge.feed(r)]


def convert(log: Path, name: str, replace: bool = False) -> int:
    """Write a recording as a run called `name`. Returns the number of events written."""
    events = to_events(read_log(log))
    runs.new_run(name, replace)
    with open(runs.run_path(name), "a") as handle:
        for event in events:
            handle.write(json.dumps(event, separators=(",", ":")) + "\n")
    return len(events)


def timeline(records: List[dict]) -> str:
    """One line per recorded event: seconds since the first, the event, and its JSON."""
    if not records:
        return "The recording is empty."
    start = records[0]["recv"]
    lines = []
    for r in records:
        rest = {k: v for k, v in r.items() if k not in ("recv", "event")}
        lines.append(f"{r['recv'] - start:8.3f}s  {r['event']:<17} {json.dumps(rest, separators=(',', ':'))}")
    return "\n".join(lines)


def settings(live: Optional[str] = None) -> dict:
    """Hook settings for Claude Code that record every event the bridge uses, and with `live`, draw
    the session in that run as it happens."""
    command = "swarm bridge record" if live is None else f"swarm bridge record --run {live}"
    hook = [{"hooks": [{"type": "command", "command": command, "async": True}]}]
    return {"hooks": {event: hook for event in EVENTS}}


def run_events_text(events: Iterable[dict]) -> str:
    return "".join(json.dumps(e, separators=(",", ":")) + "\n" for e in events)
