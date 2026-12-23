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
  - Tool, Stop and SubagentStop events carry the model's context window size
    (`context_window.context_window_size`). The session's transcript, and each
    subagent's own (`agent_transcript_path`, or `<session>/subagents/agent-<id>.jsonl`
    beside the session's), record the real token usage of every reply. The
    recorder keeps only those two numbers, so the context rings show real tokens.
  - Compacting the conversation (by itself, or `/compact`) fires PreCompact and
    PostCompact, each with `trigger` ("auto" or "manual"). Claude Code then
    writes a `compact_boundary` entry to the transcript whose `compactMetadata`
    has `preTokens` and `postTokens`: the size before and after.
  - A tool that fails fires PostToolUseFailure instead of PostToolUse, a call
    that auto mode refuses fires PermissionDenied, and a turn that an API error
    ends fires StopFailure instead of Stop. Their messages can hold file
    contents, commands and paths, so the recorder keeps only the kind of
    failure, and a command's exit code. WebFetch is the exception: a page that
    answers with an error such as 404 fires PostToolUse, with the status in
    `tool_response.code`, so the recorder keeps that number too.
"""

from __future__ import annotations

import fcntl
import json
import os
import re
import time
from datetime import datetime
from pathlib import Path
from typing import Dict, Iterable, List, Optional

from . import runs

MAIN = "main"
# The events worth recording. Others are ignored if a settings file sends them.
EVENTS = ("SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "SubagentStart", "SubagentStop", "Stop", "SessionEnd", "PreCompact", "PostCompact",
          "PostToolUseFailure", "PermissionDenied", "StopFailure")
# A tool call that did not work, or that was not allowed to run.
TOOL_FAILURES = ("PostToolUseFailure", "PermissionDenied")
# The tools whose error starts with the command's exit code, as "Exit code N" alone on the first line.
SHELLS = ("Bash", "PowerShell")
EXIT_CODE = re.compile(r"Exit code (\d{1,10})(?:\r?\n|$)")
# The kinds of API error Claude Code names. Anything else is kept as "unknown", so no text gets through.
API_ERRORS = ("rate_limit", "authentication_failed", "oauth_org_not_allowed", "account_on_hold", "billing_error", "invalid_request",
              "model_not_found", "server_error", "max_output_tokens", "cloud_credential_error", "unknown")
# The built-in subagent that fetches pages. Claude Code sends its SubagentStart only to managed settings, and
# shows its work as one tool call.
WEB_FETCHER = "web-fetch"
AGENT_TOOLS = ("Agent", "Task")  # "Task" is the tool's name before Claude Code 2.1.63.
NOTIFICATION = re.compile(r"^\s*<task-notification>")
DEFAULT_LOG = "claude-hooks.jsonl"
HARNESS = "claude"
# The tool ring the viewer draws, in order. Fixed, so no tool ever moves when a new one is first used.
# Other tools (connectors, skills, plugins) are still drawn, as a beam beside the agent that used them.
TOOLS = ["Read", "Glob", "Grep", "Edit", "Write", "Bash", "WebFetch", "WebSearch", "Agent"]
STACK = {"label": "Claude Code", "caller": "you", "machine": "this computer", "tools": TOOLS}
# The events whose hook input says how big the context window is, and when the bridge reads the real
# context from the transcript.
MEASURED = ("PreToolUse", "PostToolUse", "Stop", "SubagentStop")
# The events whose real context the bridge draws: round each tool call, and at the end of each reply.
# (Claude Code can write a reply to the transcript just after the hook before its tool fires, so the
# end of the call catches what the start missed.)
READ_CONTEXT = MEASURED
# How much of the window an agent's context must change by between replies to be drawn again
# mid-turn. Every reply's end (Stop, SubagentStop) is always drawn.
REDRAW_SHARE = 0.01
# How far back from the end of a transcript to look for the last reply's usage.
TAIL_BYTES = 256 * 1024
# Claude Code can fire PostCompact a moment before the compaction's entry reaches the transcript: how
# long to wait for it, how often to look, and how old an entry may be to count as this compaction.
COMPACT_WAIT = 3.0
COMPACT_POLL = 0.2
COMPACT_FRESH = 120.0


def log_path() -> Path:
    """Where `record` writes: $SWARM_BRIDGE_LOG, or claude-hooks.jsonl in the runs folder."""
    named = os.environ.get("SWARM_BRIDGE_LOG")
    return Path(named) if named else runs.runs_dir() / DEFAULT_LOG


def _took(record: dict) -> Dict[str, int]:
    """How long a tool ran, as Claude Code timed it. It leaves out the wait for a permission."""
    ms = record.get("duration_ms")
    return {"ms": ms} if isinstance(ms, int) and not isinstance(ms, bool) and ms >= 0 else {}


def _words(value: object) -> int:
    return runs.count_words(value) if isinstance(value, str) else 0


def clean(hook: dict, received: float) -> dict:
    """The parts of one hook input that the viewer uses. No text, no paths."""
    record: dict = {"recv": round(received, 3), "event": hook.get("hook_event_name")}
    for key in ("agent_id", "agent_type", "tool_name", "tool_use_id", "duration_ms", "source"):
        if hook.get(key) is not None:
            record[key] = hook[key]
    if hook.get("trigger") in ("auto", "manual"):
        record["trigger"] = hook["trigger"]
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
    if event == "PermissionDenied":
        record["why"] = "denied"
    elif event == "PostToolUseFailure":
        record["why"] = "interrupted" if hook.get("is_interrupt") is True else "error"
        error = hook.get("error")
        code = EXIT_CODE.match(error) if isinstance(error, str) and hook.get("tool_name") in SHELLS else None
        if code:
            record["code"] = int(code.group(1))
    elif event == "StopFailure":
        record["error"] = hook["error"] if hook.get("error") in API_ERRORS else "unknown"
    if event == "PostToolUse" and hook.get("tool_name") == "WebFetch":
        # A page that answers with an error, such as 404, is a success to Claude Code: the site did answer.
        page = hook.get("tool_response")
        status = page.get("code") if isinstance(page, dict) else None
        if isinstance(status, int) and 400 <= status <= 599:
            record["http"] = status
    window = hook.get("context_window")
    if event in MEASURED and isinstance(window, dict) and isinstance(window.get("context_window_size"), int):
        record["window"] = window["context_window_size"]
    if event in ("Stop", "SubagentStop"):
        record["words"] = _words(hook.get("last_assistant_message"))
        tasks = hook.get("background_tasks")
        if isinstance(tasks, list):
            record["running"] = [t.get("id") for t in tasks if isinstance(t, dict) and t.get("status") == "running"]
    return record


def _transcript(hook: dict) -> Optional[Path]:
    """The transcript of whoever this hook is about: a subagent's own, or the session's."""
    named = hook.get("agent_transcript_path")
    if isinstance(named, str) and named:
        return Path(named)
    session = hook.get("transcript_path")
    if not isinstance(session, str) or not session:
        return None
    agent = hook.get("agent_id")
    if isinstance(agent, str) and agent:
        return Path(session).with_suffix("") / "subagents" / f"agent-{agent}.jsonl"
    return Path(session)


def _tail(transcript: Path) -> Optional[List[dict]]:
    """The entries at the end of a transcript, newest first. None if it cannot be read."""
    try:
        with open(transcript, "rb") as handle:
            handle.seek(0, os.SEEK_END)
            size = handle.tell()
            handle.seek(max(0, size - TAIL_BYTES))
            tail = handle.read().decode("utf-8", errors="replace")
    except OSError:
        return None
    entries = []
    for line in reversed(tail.splitlines()):
        try:
            entry = json.loads(line)
        except ValueError:
            continue  # Also the first, cut line of the tail.
        if isinstance(entry, dict):
            entries.append(entry)
    return entries


def _seconds(stamp: object) -> Optional[float]:
    """An ISO time such as 2026-12-19T03:52:20.931Z, as seconds since 1970."""
    if not isinstance(stamp, str):
        return None
    try:
        return datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def compaction(transcript: Path, since: Optional[float] = None) -> Optional[Dict[str, int]]:
    """The sizes before and after the latest compaction, from the transcript's `compact_boundary`
    entry. Only the two numbers are read. With `since`, only an entry written after that time counts.
    None if there is no such entry."""
    for entry in _tail(transcript) or []:
        meta = entry.get("compactMetadata")
        if entry.get("subtype") == "compact_boundary" and isinstance(meta, dict):
            written = _seconds(entry.get("timestamp"))
            if since is not None and (written is None or written < since):
                return None
            before, after = meta.get("preTokens"), meta.get("postTokens")
            if isinstance(before, int) and isinstance(after, int):
                return {"before": before, "after": after}
            return None
    return None


def await_compaction(transcript: Path, received: float, wait: float = COMPACT_WAIT) -> Optional[Dict[str, int]]:
    """The sizes of the compaction that has just happened, waiting a moment for its entry to be written."""
    deadline = time.monotonic() + wait
    while True:
        sizes = compaction(transcript, since=received - COMPACT_FRESH)
        if sizes or time.monotonic() >= deadline:
            return sizes
        time.sleep(COMPACT_POLL)


def context_tokens(transcript: Path) -> Optional[int]:
    """How many tokens the agent's context held at its last reply, from the usage the transcript
    recorded: everything it was sent (fresh, cached or newly cached) plus what it wrote. Only the
    numbers are read; None if there are none yet, or none since the conversation was last compacted
    (a reply from before then counts what the compaction took away)."""
    for entry in _tail(transcript) or []:
        if entry.get("subtype") == "compact_boundary":
            return None
        message = entry.get("message")
        usage = message.get("usage") if isinstance(message, dict) else None
        if entry.get("type") == "assistant" and isinstance(usage, dict):
            keys = ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens")
            total = sum(usage[k] for k in keys if isinstance(usage.get(k), int))
            return total or None
    return None


def record(stdin_text: str, received: Optional[float] = None, path: Optional[Path] = None, run: Optional[str] = None) -> Optional[dict]:
    """Keep one hook input, and with `run`, draw it live in that run. Never raises: a hook must not
    disturb the session it watches."""
    try:
        hook = json.loads(stdin_text)
        if not isinstance(hook, dict) or hook.get("hook_event_name") not in EVENTS:
            return None
        line = clean(hook, time.time() if received is None else received)
        if line["event"] in READ_CONTEXT:
            transcript = _transcript(hook)
            held = context_tokens(transcript) if transcript else None
            if held is not None:
                line["context"] = held
        if line["event"] == "PostCompact" or (line["event"] == "SessionStart" and line.get("source") == "compact"):
            transcript = _transcript(hook)
            sizes = await_compaction(transcript, line["recv"]) if transcript else None
            if sizes:
                line.update(sizes)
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
        self.held: Dict[str, int] = s.get("held", {})  # agent name -> tokens its ring shows now
        self.measured: List[str] = s.get("measured", [])  # agents whose real context has been drawn
        self.window: Optional[int] = s.get("window")  # the model's context window, once a hook said
        self.main_done: bool = s.get("main_done", False)  # the session ended; a resume wakes main
        self.compacting: Optional[str] = s.get("compacting")  # a compaction of main has started: its trigger

    def state(self) -> dict:
        return {
            "started_main": self.started_main, "names": self.names, "callers": self.callers, "calls": self.calls,
            "finished": self.finished, "count": self.count, "held": self.held, "measured": self.measured,
            "window": self.window, "main_done": self.main_done, "compacting": self.compacting,
        }

    def _gain(self, agent: str, tokens: int) -> None:
        """Keeps count of what each ring shows, as the viewer adds it up, so a real measurement can be
        drawn as the change from that."""
        self.held[agent] = max(0, self.held.get(agent, 0) + tokens)

    def _measure(self, r: dict, agent: str, always: bool) -> List[dict]:
        """The real size of an agent's context, from Claude Code's own token counts: drawn as the
        change from what its ring shows. With the window's size, the first time, so the ring is to
        scale. Mid-turn, only a change worth seeing is drawn."""
        if isinstance(r.get("window"), int) and r["window"] > 0:
            self.window = r["window"]
        held = r.get("context")
        if not isinstance(held, int):
            return []
        first = agent not in self.measured
        delta = held - self.held.get(agent, 0)
        if not first and delta == 0:
            return []
        if not (first or always) and abs(delta) < REDRAW_SHARE * (self.window or 0):
            return []
        event = {"ts": r["recv"], "type": "context_changed", "agent": agent, "delta": delta, "measured": held}
        if first and self.window:
            event["budget"] = self.window
            self.measured.append(agent)
        elif first:
            self.measured.append(agent)
        self.held[agent] = held
        return [event]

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

    def _as_caller(self, r: dict) -> dict:
        """A tool used by the built-in web-fetch subagent, which never says it started, counts as used by
        whoever asked for the page. The context it measured is its own, so that is left out."""
        agent_id = r.get("agent_id")
        if r.get("agent_type") != WEB_FETCHER or not agent_id or agent_id in self.names or not r.get("tool_name"):
            return r
        caller = (self._call_for(agent_id, WEB_FETCHER) or {}).get("caller", MAIN)
        own = next((i for i, name in self.names.items() if name == caller), None)
        kept = {k: v for k, v in r.items() if k not in ("agent_id", "agent_type", "window", "context")}
        return kept if own is None else {**kept, "agent_id": own}

    def _compacted(self, r: dict) -> List[dict]:
        """A compaction of main's conversation: its ring drains to the size Claude Code reports. Asked
        for between turns (manual), main rests again after; done by itself (auto), main works on."""
        trigger = r.get("trigger") if r.get("trigger") in ("auto", "manual") else self.compacting or "auto"
        self.compacting = None
        event: dict = {"ts": r["recv"], "type": "context_changed", "agent": MAIN, "delta": 0, "compacted": trigger}
        after = r.get("after")
        if isinstance(after, int):
            event["delta"] = after - self.held.get(MAIN, 0)
            event["measured"] = after
            self.held[MAIN] = after
            if MAIN not in self.measured:
                self.measured.append(MAIN)
                if self.window:
                    event["budget"] = self.window
        # Main rests first, so the compaction is what the moment is named after.
        rest = [{"ts": r["recv"], "type": "agent_status_changed", "agent": MAIN, "status": "idle"}] if trigger == "manual" else []
        return rest + [event]

    def feed(self, r: dict) -> List[dict]:
        """The run events one hook record adds, stamped with when it really happened."""
        r = self._as_caller(r)
        ts, event = r["recv"], r["event"]
        out: List[dict] = []

        def add(**fields: object) -> None:
            out.append({"ts": ts, **fields})

        if not self.started_main:
            # The session's own agent. A recording that began mid-session starts it at the first record.
            self.started_main = True
            # Draw the whole stack, as the introduction does: the caller and screen, the harness, its tools.
            add(type="harness_started", harness=HARNESS, **STACK)
            add(type="agent_spawned", agent=MAIN, orchestrator=True, budget=self.window or runs.DEFAULT_BUDGET)
        tool = r.get("tool_name")
        # The end of a compaction: PostCompact, or the session starting again on the summary if the sizes
        # are already written, whichever comes first. If neither came (a session closed straight after), the next event ends it, unsized.
        ends = event == "PostCompact" or (event == "SessionStart" and r.get("source") == "compact" and isinstance(r.get("after"), int))
        later = event in ("UserPromptSubmit", "SessionEnd", "Stop") or (event == "SessionStart" and r.get("source") != "compact")
        if self.compacting and not ends and later:
            out.extend(self._compacted({"recv": ts}))
        if event == "SessionStart" and r.get("source") not in (None, "startup", "clear", "compact") and self.main_done:
            # A resumed session: the same main agent picks up where it left off.
            self.main_done = False
            add(type="agent_status_changed", agent=MAIN, status="idle", resumed=True)
        elif event == "UserPromptSubmit":
            if not r.get("notification"):
                # The person's prompt comes in through the screen. (A task notification is a subagent's
                # result reaching the main agent, already drawn when the subagent stopped.)
                add(type="request_received", harness=HARNESS, agent=MAIN, tokens=r.get("words", 0))
                self._gain(MAIN, r.get("words", 0))
            add(type="agent_status_changed", agent=MAIN, status="working")
        elif event == "PreToolUse" and tool in AGENT_TOOLS:
            out.extend(self._measure(r, self._who(r), always=False))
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
            self._gain(name, (call or {}).get("words", 0))
            add(type="agent_status_changed", agent=name, status="working")
        elif event == "PreToolUse" and tool:
            if r.get("agent_id") and r["agent_id"] not in self.names:
                return out  # A subagent we never saw start.
            out.extend(self._measure(r, self._who(r), always=False))
            add(type="tool_call", agent=self._who(r), tool=tool)
        elif event in TOOL_FAILURES and tool:
            # A call that never started its subagent must not lend its name to the next one.
            self.calls = [c for c in self.calls if c.get("agent") or not r.get("tool_use_id") or c.get("tool_use_id") != r["tool_use_id"]]
            if r.get("agent_id") and r["agent_id"] not in self.names:
                return out
            code = {"code": r["code"]} if isinstance(r.get("code"), int) else {}
            add(type="tool_failed", agent=self._who(r), tool=tool, why=r.get("why", "error"), **code, **_took(r))
        elif event == "StopFailure":
            if r.get("agent_id") and r["agent_id"] not in self.names:
                return out
            if not r.get("agent_id"):
                self.compacting = None  # A compaction still open was cut off, so its ring does not drain.
            add(type="failure", agent=self._who(r), error=r.get("error", "unknown"))
        elif event == "SubagentStop" and r.get("agent_id") in self.names and r["agent_id"] not in self.finished:
            self.finished.append(r["agent_id"])
            name = self.names[r["agent_id"]]
            out.extend(self._measure(r, name, always=True))
            add(type="result_returned", **{"from": name}, to=self.callers[r["agent_id"]], tokens=r.get("words", 0))
            self._gain(self.callers[r["agent_id"]], r.get("words", 0))
            add(type="agent_finished", agent=name)
        elif event == "Stop" and not r.get("agent_id"):
            if r.get("words"):
                add(type="answer_sent", harness=HARNESS, agent=MAIN, tokens=r["words"])  # Its reply, on the screen.
            out.extend(self._measure(r, MAIN, always=True))
            add(type="agent_status_changed", agent=MAIN, status="waiting" if r.get("running") else "idle")
        elif event == "PreCompact" and not r.get("agent_id"):
            # Summing up the conversation is work for main: it swirls while it happens.
            self.compacting = r.get("trigger") if r.get("trigger") in ("auto", "manual") else "auto"
            add(type="agent_status_changed", agent=MAIN, status="working")
        elif ends and not r.get("agent_id") and self.compacting:
            out.extend(self._compacted(r))
        elif event == "SessionEnd" and not self.main_done:
            self.main_done = True
            add(type="agent_finished", agent=MAIN)
        if event == "PostToolUse" and (not r.get("agent_id") or (r["agent_id"] in self.names and r["agent_id"] not in self.finished)):
            if isinstance(r.get("http"), int):
                add(type="tool_failed", agent=self._who(r), tool=tool, why="error", http=r["http"], **_took(r))
            elif tool not in AGENT_TOOLS and _took(r):
                # Nothing to draw: `swarm report` uses it. An Agent call is left out, because one in the
                # background ends as its subagent starts, and the subagent's own work is timed anyway.
                add(type="tool_finished", agent=self._who(r), tool=tool, **_took(r))
            out.extend(self._measure(r, self._who(r), always=False))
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
        lines.append(f"{r['recv'] - start:8.3f}s  {r['event']:<18} {json.dumps(rest, separators=(',', ':'))}")
    return "\n".join(lines)


def settings(live: Optional[str] = None) -> dict:
    """Hook settings for Claude Code that record every event the bridge uses, and with `live`, draw
    the session in that run as it happens."""
    command = "swarm bridge record" if live is None else f"swarm bridge record --run {live}"
    hook = [{"hooks": [{"type": "command", "command": command, "async": True}]}]
    return {"hooks": {event: hook for event in EVENTS}}


def run_events_text(events: Iterable[dict]) -> str:
    return "".join(json.dumps(e, separators=(",", ":")) + "\n" for e in events)
