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


def log_path() -> Path:
    """Where `record` writes: $SWARM_BRIDGE_LOG, or claude-hooks.jsonl in the runs folder."""
    named = os.environ.get("SWARM_BRIDGE_LOG")
    return Path(named) if named else runs.runs_dir() / DEFAULT_LOG


def _words(value: object) -> int:
    return runs.count_words(value) if isinstance(value, str) else 0


def clean(hook: dict, received: float) -> dict:
    """The parts of one hook input that the viewer uses. No text, no paths."""
    record: dict = {"recv": round(received, 3), "event": hook.get("hook_event_name")}
    for key in ("agent_id", "agent_type", "tool_name", "tool_use_id", "duration_ms"):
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


def record(stdin_text: str, received: Optional[float] = None, path: Optional[Path] = None) -> Optional[dict]:
    """Keep one hook input. Never raises: a hook must not disturb the session it watches."""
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
        return line
    except Exception:  # noqa: BLE001 - see the docstring
        return None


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


def _names(records: List[dict]) -> Dict[str, str]:
    """A readable, unique run name for each subagent id: its description, else its type."""
    labels: Dict[str, str] = {}
    # In order of starting. A subagent's description wins over its type, whichever arrived first:
    # SubagentStart often comes a moment before the PostToolUse that carries the description.
    described = {r["started"]: r.get("description") or "" for r in records if r["event"] == "PostToolUse" and r.get("started")}
    for r in records:
        if r["event"] == "SubagentStart" and r.get("agent_id"):
            labels.setdefault(r["agent_id"], described.get(r["agent_id"]) or r.get("agent_type") or "")
        if r["event"] == "PostToolUse" and r.get("started"):
            labels.setdefault(r["started"], described[r["started"]] or r.get("subagent_type") or "")
    names: Dict[str, str] = {}
    taken = {MAIN}
    for i, (agent_id, label) in enumerate(labels.items(), start=1):
        base = _slug(label) or f"subagent-{i}"
        name, n = base, 1
        while name in taken:
            n += 1
            name = f"{base[:36]}-{n}"
        taken.add(name)
        names[agent_id] = name
    return names


def to_events(records: List[dict]) -> List[dict]:
    """Run-file events for a recording, each stamped with when it really happened."""
    names = _names(records)
    callers: Dict[str, str] = {}  # subagent id -> who started it
    briefs: Dict[str, int] = {}  # subagent id -> words in its brief
    pending: Dict[str, dict] = {}  # tool_use_id -> the PreToolUse of an Agent call
    for r in records:
        if r.get("tool_name") in AGENT_TOOLS and r["event"] == "PreToolUse" and r.get("tool_use_id"):
            pending[r["tool_use_id"]] = r
        if r["event"] == "PostToolUse" and r.get("started"):
            call = pending.get(r.get("tool_use_id", ""), r)
            callers[r["started"]] = names.get(call.get("agent_id", ""), MAIN)
            briefs[r["started"]] = call.get("words", 0)

    out: List[dict] = []
    spawned = set()

    def add(ts: float, **event: object) -> None:
        out.append({"ts": ts, **event})

    def who(r: dict) -> str:
        return names.get(r.get("agent_id", ""), MAIN)

    for r in records:
        ts, event = r["recv"], r["event"]
        if event == "SessionStart" and MAIN not in spawned:
            spawned.add(MAIN)
            add(ts, type="agent_spawned", agent=MAIN, orchestrator=True, budget=runs.DEFAULT_BUDGET)
        elif MAIN not in spawned:
            continue  # Recording began mid-session: wait for a session start.
        elif event == "UserPromptSubmit":
            add(ts, type="agent_status_changed", agent=MAIN, status="working")
            if r.get("words"):
                add(ts, type="context_changed", agent=MAIN, delta=r["words"])
        elif event == "SubagentStart" and r.get("agent_id") in names and r["agent_id"] not in spawned:
            agent_id = r["agent_id"]
            spawned.add(agent_id)
            name, caller = names[agent_id], callers.get(agent_id, MAIN)
            add(ts, type="agent_spawned", agent=name, parent=caller, budget=runs.DEFAULT_BUDGET)
            add(ts, type="brief_sent", **{"from": caller}, to=name, tokens=briefs.get(agent_id, 0))
            add(ts, type="agent_status_changed", agent=name, status="working")
        elif event == "PreToolUse" and r.get("tool_name") and r.get("tool_name") not in AGENT_TOOLS:
            if r.get("agent_id") and r["agent_id"] not in spawned:
                continue
            add(ts, type="tool_call", agent=who(r), tool=r["tool_name"])
        elif event == "SubagentStop" and r.get("agent_id") in spawned:
            name = names[r["agent_id"]]
            add(ts, type="result_returned", **{"from": name}, to=callers.get(r["agent_id"], MAIN), tokens=r.get("words", 0))
            add(ts, type="agent_finished", agent=name)
        elif event == "Stop" and not r.get("agent_id"):
            add(ts, type="agent_status_changed", agent=MAIN, status="waiting" if r.get("running") else "idle")
        elif event == "SessionEnd":
            add(ts, type="agent_finished", agent=MAIN)
    return out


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


def settings(command: str = "swarm bridge record") -> dict:
    """Hook settings for Claude Code that record every event the bridge uses."""
    hook = [{"hooks": [{"type": "command", "command": command, "async": True}]}]
    return {"hooks": {event: hook for event in EVENTS}}


def run_events_text(events: Iterable[dict]) -> str:
    return "".join(json.dumps(e, separators=(",", ":")) + "\n" for e in events)
