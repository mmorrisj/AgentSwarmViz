import contextlib
import io
import json
import unittest
from datetime import datetime, timezone
from pathlib import Path

from .helpers import KIT, RunsFolderTest

from swarmkit import bridge, cli, runs

SAMPLE = KIT / "sample" / "claude-session"


def hook(event, **fields):
    return {"hook_event_name": event, "session_id": "s1", "cwd": "/home/learner/secret-project", "transcript_path": "/home/learner/.claude/x.jsonl", **fields}


class CleanTest(unittest.TestCase):
    def test_keeps_no_text_and_no_paths(self):
        raw = hook(
            "PreToolUse",
            tool_name="Agent",
            tool_use_id="t1",
            tool_input={"description": "code-counter", "subagent_type": "general-purpose", "prompt": "Read the secret plan in notes.txt and count it"},
        )
        line = json.dumps(bridge.clean(raw, 10.0))
        self.assertNotIn("secret", line)
        self.assertNotIn("notes.txt", line)
        self.assertEqual(bridge.clean(raw, 10.0)["words"], 9)
        self.assertEqual(bridge.clean(raw, 10.0)["description"], "code-counter")

    def test_a_tool_call_keeps_its_name_but_not_its_input(self):
        raw = hook("PreToolUse", agent_id="a1", agent_type="Explore", tool_name="Bash", tool_use_id="t2", tool_input={"command": "cat /etc/passwd"})
        cleaned = bridge.clean(raw, 1.0)
        self.assertEqual(cleaned, {"recv": 1.0, "event": "PreToolUse", "agent_id": "a1", "agent_type": "Explore", "tool_name": "Bash", "tool_use_id": "t2"})

    def test_a_task_notification_is_marked_and_not_counted(self):
        cleaned = bridge.clean(hook("UserPromptSubmit", prompt="<task-notification>\n<task-id>a1</task-id> secret"), 1.0)
        self.assertEqual(cleaned, {"recv": 1.0, "event": "UserPromptSubmit", "notification": True})

    def test_a_started_subagent_is_named_from_the_tool_response(self):
        raw = hook("PostToolUse", tool_name="Agent", tool_use_id="t1", tool_input={"prompt": "go"}, tool_response={"agentId": "a9", "isAsync": True, "prompt": "go", "outputFile": "/tmp/x"})
        cleaned = bridge.clean(raw, 1.0)
        self.assertEqual((cleaned["started"], cleaned["background"]), ("a9", True))
        self.assertNotIn("/tmp/x", json.dumps(cleaned))


class RecordTest(RunsFolderTest):
    def test_appends_one_clean_line_per_event(self):
        log = self.folder / "hooks.jsonl"
        bridge.record(json.dumps(hook("SessionStart")), received=5.0, path=log)
        bridge.record(json.dumps(hook("Stop", last_assistant_message="all done here", background_tasks=[])), received=6.0, path=log)
        lines = [json.loads(line) for line in log.read_text().splitlines()]
        self.assertEqual([line["event"] for line in lines], ["SessionStart", "Stop"])
        self.assertEqual(lines[1]["words"], 3)

    def test_never_fails_and_ignores_what_it_does_not_use(self):
        log = self.folder / "hooks.jsonl"
        self.assertIsNone(bridge.record("not json", path=log))
        self.assertIsNone(bridge.record(json.dumps(hook("Notification")), path=log))
        self.assertIsNone(bridge.record(json.dumps(hook("SessionStart")), path=self.folder / "missing" / "\0bad"))
        self.assertFalse(log.exists())

    def test_the_default_log_is_in_the_runs_folder(self):
        self.assertEqual(bridge.log_path(), runs.runs_dir() / "claude-hooks.jsonl")


class ErrorTest(RunsFolderTest):
    """Failures: a tool that fails or is not allowed, and a turn that Claude Code could not finish."""

    START = [{"recv": 1.0, "event": "SessionStart", "source": "startup"}, {"recv": 2.0, "event": "UserPromptSubmit", "words": 5}]

    def after(self, *records):
        """The events the last of these records adds."""
        b = bridge.Bridge()
        for r in [*self.START, *records[:-1]]:
            b.feed(r)
        return b.feed(records[-1])

    def test_a_failed_command_keeps_its_exit_code_and_none_of_its_output(self):
        raw = hook("PostToolUseFailure", tool_name="Bash", tool_use_id="t1", tool_input={"command": "cat secret.txt"}, error="Exit code 127\nsecret.txt: no such 404 file", is_interrupt=False, duration_ms=40)
        cleaned = bridge.clean(raw, 1.0)
        self.assertEqual(cleaned, {"recv": 1.0, "event": "PostToolUseFailure", "tool_name": "Bash", "tool_use_id": "t1", "duration_ms": 40, "why": "error", "code": 127})

    def test_an_exit_code_counts_only_as_a_shell_commands_first_line(self):
        for tool, error in (("Read", "Exit code 3"), ("Bash", "secret\nExit code 3"), ("Bash", "Exit code 3secret"), ("Bash", None)):
            cleaned = bridge.clean(hook("PostToolUseFailure", tool_name=tool, error=error), 1.0)
            self.assertNotIn("code", cleaned, (tool, error))
            self.assertNotIn("secret", json.dumps(cleaned))

    def test_an_interrupted_tool_says_so(self):
        self.assertEqual(bridge.clean(hook("PostToolUseFailure", tool_name="Read", error="x", is_interrupt=True), 1.0)["why"], "interrupted")

    def test_a_denied_call_keeps_no_reason(self):
        cleaned = bridge.clean(hook("PermissionDenied", tool_name="Bash", tool_input={"command": "rm secret"}, reason="[secret policy]"), 1.0)
        self.assertEqual(cleaned, {"recv": 1.0, "event": "PermissionDenied", "tool_name": "Bash", "why": "denied"})

    def test_an_api_error_keeps_only_a_known_kind(self):
        raw = hook("StopFailure", error="rate_limit", error_details="429 secret", last_assistant_message="API Error: secret")
        self.assertEqual(bridge.clean(raw, 1.0), {"recv": 1.0, "event": "StopFailure", "error": "rate_limit"})
        for odd in ("secret text", None, ["rate_limit"]):
            self.assertEqual(bridge.clean(hook("StopFailure", error=odd), 1.0)["error"], "unknown")

    def test_a_failed_tool_is_drawn_on_whoever_called_it(self):
        self.assertEqual(
            self.after({"recv": 3.0, "event": "PostToolUseFailure", "tool_name": "Bash", "why": "error", "code": 2}),
            [{"ts": 3.0, "type": "tool_failed", "agent": "main", "tool": "Bash", "why": "error", "code": 2}],
        )
        started = {"recv": 3.0, "event": "SubagentStart", "agent_id": "a1", "agent_type": "Explore"}
        failed = self.after(started, {"recv": 4.0, "event": "PermissionDenied", "agent_id": "a1", "tool_name": "Bash", "why": "denied"})
        self.assertEqual(failed, [{"ts": 4.0, "type": "tool_failed", "agent": "Explore", "tool": "Bash", "why": "denied"}])

    def fetched(self, code, tool="WebFetch"):
        return hook("PostToolUse", tool_name=tool, tool_response={"code": code, "codeText": "secret", "result": "secret page", "url": "https://secret.example/", "bytes": 0})

    def test_a_page_that_answers_with_an_error_keeps_only_the_status(self):
        # Claude Code calls this a success: the fetch worked, and the site answered.
        self.assertEqual(bridge.clean(self.fetched(404), 1.0), {"recv": 1.0, "event": "PostToolUse", "tool_name": "WebFetch", "http": 404})
        for raw in (self.fetched(200), self.fetched(302), self.fetched("404 secret"), self.fetched(True), self.fetched(404040), self.fetched(404, tool="Read")):
            cleaned = bridge.clean(raw, 1.0)
            self.assertNotIn("http", cleaned)
            self.assertNotIn("secret", json.dumps(cleaned))

    def test_a_page_error_is_drawn_as_a_failed_tool(self):
        page = {"recv": 3.0, "event": "PostToolUse", "tool_name": "WebFetch", "http": 404}
        self.assertEqual(self.after(page), [{"ts": 3.0, "type": "tool_failed", "agent": "main", "tool": "WebFetch", "why": "error", "http": 404}])
        self.assertEqual(self.after({**page, "agent_id": "ghost"}), [])
        self.assertEqual(self.after({"recv": 3.0, "event": "PostToolUse", "tool_name": "WebFetch"}), [])

    def test_a_fetch_by_the_built_in_web_fetch_subagent_belongs_to_whoever_asked(self):
        # Claude Code does not say when this subagent starts, and shows its work as one tool call.
        def web(event, at, **fields):
            return {"recv": at, "event": event, "agent_id": "f1", "agent_type": "web-fetch", "tool_name": "WebFetch", "window": 200000, "context": 3754, **fields}

        def ask(at, **fields):
            return {"recv": at, "event": "PreToolUse", "tool_name": "Agent", "tool_use_id": "t1", "description": "Fetch a page", "subagent_type": "web-fetch", "words": 9, **fields}

        # Its own small context is not main's, so no ring changes.
        self.assertEqual(self.after(ask(3.0), web("PreToolUse", 4.0)), [{"ts": 4.0, "type": "tool_call", "agent": "main", "tool": "WebFetch"}])
        page = web("PostToolUse", 5.0, http=404)
        self.assertEqual(self.after(ask(3.0), web("PreToolUse", 4.0), page), [{"ts": 5.0, "type": "tool_failed", "agent": "main", "tool": "WebFetch", "why": "error", "http": 404}])
        unreachable = web("PostToolUseFailure", 5.0, why="error")
        self.assertEqual(self.after(ask(3.0), web("PreToolUse", 4.0), unreachable)[0]["agent"], "main")
        # Asked for by a subagent, it is that subagent's call.
        helper = {"recv": 2.5, "event": "SubagentStart", "agent_id": "a1", "agent_type": "Explore"}
        self.assertEqual(self.after(helper, ask(3.0, agent_id="a1"), web("PreToolUse", 4.0), page)[0]["agent"], "Explore")
        # An API error inside it does not end main's turn.
        self.assertEqual(self.after(ask(3.0), {"recv": 4.0, "event": "StopFailure", "agent_id": "f1", "agent_type": "web-fetch", "error": "server_error"}), [])

    def test_how_long_a_tool_took_is_kept_whether_it_worked_or_not(self):
        read = {"recv": 3.0, "event": "PostToolUse", "tool_name": "Read", "duration_ms": 12}
        self.assertEqual(self.after(read), [{"ts": 3.0, "type": "tool_finished", "agent": "main", "tool": "Read", "ms": 12}])
        page = {**read, "tool_name": "WebFetch", "http": 404}
        self.assertEqual(self.after(page), [{"ts": 3.0, "type": "tool_failed", "agent": "main", "tool": "WebFetch", "why": "error", "http": 404, "ms": 12}])
        broken = {**read, "event": "PostToolUseFailure", "why": "error"}
        self.assertEqual(self.after(broken), [{"ts": 3.0, "type": "tool_failed", "agent": "main", "tool": "Read", "why": "error", "ms": 12}])
        self.assertEqual(self.after({**read, "agent_id": "ghost"}), [])
        # A background Agent call "ends" as its subagent starts, so its time says nothing.
        self.assertEqual(self.after({**read, "tool_name": "Agent"}), [])
        for odd in ("12 secret", True, -1, None):
            self.assertEqual(self.after({**read, "duration_ms": odd}), [])

    def test_a_subagent_never_seen_starting_draws_nothing(self):
        self.assertEqual(self.after({"recv": 3.0, "event": "PostToolUseFailure", "agent_id": "ghost", "tool_name": "Bash", "why": "error"}), [])
        self.assertEqual(self.after({"recv": 3.0, "event": "StopFailure", "agent_id": "ghost", "error": "unknown"}), [])

    def test_a_failed_agent_call_does_not_name_the_next_subagent(self):
        def call(at, use, label):
            return {"recv": at, "event": "PreToolUse", "tool_name": "Agent", "tool_use_id": use, "description": label, "subagent_type": "Explore", "words": 1}

        for event in ("PostToolUseFailure", "PermissionDenied"):
            spawned = self.after(
                call(3.0, "t1", "first"),
                {"recv": 3.5, "event": event, "tool_name": "Agent", "tool_use_id": "t1", "why": "error"},
                call(4.0, "t2", "second"),
                {"recv": 4.5, "event": "SubagentStart", "agent_id": "a2", "agent_type": "Explore"},
            )[0]
            self.assertEqual((spawned["type"], spawned["agent"]), ("agent_spawned", "second"))

    def test_an_api_error_ends_the_turn_and_the_next_prompt_clears_it(self):
        failed = {"recv": 3.0, "event": "StopFailure", "error": "rate_limit"}
        self.assertEqual(self.after(failed), [{"ts": 3.0, "type": "failure", "agent": "main", "error": "rate_limit"}])
        again = self.after(failed, {"recv": 9.0, "event": "UserPromptSubmit", "words": 2})
        self.assertIn({"ts": 9.0, "type": "agent_status_changed", "agent": "main", "status": "working"}, again)

    def test_a_compaction_cut_off_by_an_api_error_is_not_drawn_as_done(self):
        pre = {"recv": 3.0, "event": "PreCompact", "trigger": "auto"}
        failed = {"recv": 4.0, "event": "StopFailure", "error": "server_error"}
        self.assertEqual([e["type"] for e in self.after(pre, failed)], ["failure"])
        later = self.after(pre, failed, {"recv": 9.0, "event": "UserPromptSubmit", "words": 2})
        self.assertNotIn("context_changed", [e["type"] for e in later])


class RecordedSessionTest(unittest.TestCase):
    """The sample: a real Claude Code session whose main agent started two background subagents."""

    def setUp(self):
        self.records = bridge.read_log(SAMPLE / "hooks.jsonl")
        self.events = bridge.to_events(self.records)

    def test_the_sample_keeps_no_text(self):
        text = (SAMPLE / "hooks.jsonl").read_text()
        for word in ("prompt\"", "tool_input", "last_assistant_message", "transcript_path", "cwd", "/home", "/tmp"):
            self.assertNotIn(word, text)

    def test_subagents_are_named_by_their_description_and_hang_off_the_main_agent(self):
        self.assertEqual(self.events[0]["type"], "harness_started")
        self.assertEqual(self.events[0]["tools"], bridge.TOOLS)
        spawned = [(e["agent"], e.get("parent")) for e in self.events if e["type"] == "agent_spawned"]
        # code-counter's SubagentStart arrived before the PostToolUse that carries its description.
        self.assertEqual(spawned, [("main", None), ("code-counter", "main"), ("doc-reader", "main")])

    def test_briefs_and_results_carry_word_counts(self):
        briefs = {e["to"]: e["tokens"] for e in self.events if e["type"] == "brief_sent"}
        results = {e["from"]: e["tokens"] for e in self.events if e["type"] == "result_returned"}
        self.assertEqual(briefs, {"code-counter": 35, "doc-reader": 22})
        self.assertEqual(results, {"doc-reader": 60, "code-counter": 99})

    def test_tool_calls_belong_to_the_subagent_that_made_them(self):
        calls = [(e["agent"], e["tool"]) for e in self.events if e["type"] == "tool_call"]
        # Starting each subagent is the main agent's call to the Agent tool.
        self.assertEqual(calls[:3], [("main", "Agent"), ("main", "Agent"), ("doc-reader", "Grep")])
        self.assertEqual([tool for agent, tool in calls if agent == "code-counter"], ["Bash", "Glob", "Grep", "Read", "Read", "Read"])

    def test_the_prompt_comes_in_and_each_reply_goes_out_through_the_screen(self):
        requests = [e["tokens"] for e in self.events if e["type"] == "request_received"]
        answers = [e["tokens"] for e in self.events if e["type"] == "answer_sent"]
        self.assertEqual(requests, [66])  # Task notifications are not requests from the person.
        self.assertEqual(answers, [15, 16, 49])

    def test_the_main_agent_waits_while_subagents_run_and_finishes_last(self):
        statuses = [e["status"] for e in self.events if e["type"] == "agent_status_changed" and e["agent"] == "main"]
        self.assertEqual(statuses, ["working", "waiting", "working", "waiting", "working", "idle"])
        self.assertEqual(self.events[-1], {"ts": self.records[-1]["recv"], "type": "agent_finished", "agent": "main"})

    def test_events_keep_their_real_times_in_order(self):
        times = [e["ts"] for e in self.events]
        self.assertEqual(times, sorted(times))
        self.assertAlmostEqual(times[-1] - times[0], 12.956, places=3)

    def test_the_shipped_run_is_this_conversion(self):
        self.assertEqual((SAMPLE / "run.jsonl").read_text(), bridge.run_events_text(self.events))


class LiveTest(RunsFolderTest):
    """`record --run`: each hook adds its events to the run as it happens."""

    def feed_sample(self, run="live"):
        for r in bridge.read_log(SAMPLE / "hooks.jsonl"):
            bridge.draw_live(r, run)

    def test_live_drawing_gives_the_same_run_as_converting_afterwards(self):
        self.feed_sample()
        self.assertEqual(runs.read_events("live"), bridge.to_events(bridge.read_log(SAMPLE / "hooks.jsonl")))

    def test_the_run_grows_as_each_hook_arrives(self):
        records = bridge.read_log(SAMPLE / "hooks.jsonl")
        bridge.draw_live(records[0], "live")
        self.assertEqual([e["type"] for e in runs.read_events("live")], ["harness_started", "agent_spawned"])
        bridge.draw_live(records[1], "live")
        self.assertEqual(len(runs.read_events("live")), 4)

    def test_a_new_session_starts_the_run_again_and_a_resumed_one_carries_on(self):
        self.feed_sample()
        start = {"recv": 100.0, "event": "SessionStart"}
        bridge.draw_live({**start, "source": "resume"}, "live")
        self.assertGreater(len(runs.read_events("live")), 3)
        bridge.draw_live({**start, "source": "startup"}, "live")
        self.assertEqual([e["type"] for e in runs.read_events("live")], ["harness_started", "agent_spawned"])

    def test_record_with_a_run_draws_it_live_and_still_keeps_the_log(self):
        log = self.folder / "hooks.jsonl"
        bridge.record(json.dumps(hook("SessionStart", source="startup")), received=1.0, path=log, run="live")
        bridge.record(json.dumps(hook("UserPromptSubmit", prompt="count the files")), received=2.0, path=log, run="live")
        self.assertEqual(len(log.read_text().splitlines()), 2)
        self.assertEqual([e["type"] for e in runs.read_events("live")], ["harness_started", "agent_spawned", "request_received", "agent_status_changed"])

    def test_a_subagent_is_named_from_its_call_even_when_it_starts_first(self):
        records = [
            {"recv": 1.0, "event": "SessionStart"},
            {"recv": 2.0, "event": "PreToolUse", "tool_name": "Agent", "tool_use_id": "t1", "description": "finder", "subagent_type": "Explore", "words": 5},
            {"recv": 2.1, "event": "SubagentStart", "agent_id": "a1", "agent_type": "Explore"},
            {"recv": 2.2, "event": "PostToolUse", "tool_name": "Agent", "tool_use_id": "t1", "started": "a1"},
        ]
        for r in records:
            bridge.draw_live(r, "live")
        spawned = [e for e in runs.read_events("live") if e["type"] == "agent_spawned"]
        self.assertEqual(spawned[-1]["agent"], "finder")


class FanOutSessionTest(unittest.TestCase):
    """The second sample: a real session that fanned a job out to four subagents and back in."""

    def setUp(self):
        self.folder = KIT / "sample" / "claude-fanout"
        self.events = bridge.to_events(bridge.read_log(self.folder / "hooks.jsonl"))

    def test_it_keeps_no_text(self):
        text = (self.folder / "hooks.jsonl").read_text()
        for word in ("prompt\"", "tool_input", "last_assistant_message", "transcript_path", "cwd", "/home", "/tmp", "def "):
            self.assertNotIn(word, text)

    def test_four_subagents_fan_out_from_main_and_all_report_back(self):
        spawned = [(e["agent"], e.get("parent")) for e in self.events if e["type"] == "agent_spawned"]
        self.assertEqual(spawned, [("main", None), ("check-alpha", "main"), ("check-beta", "main"), ("check-gamma", "main"), ("check-delta", "main")])
        self.assertEqual(sorted(e["from"] for e in self.events if e["type"] == "result_returned"), ["check-alpha", "check-beta", "check-delta", "check-gamma"])
        self.assertTrue(all(e["to"] == "main" for e in self.events if e["type"] == "result_returned"))

    def test_the_shipped_run_is_this_conversion(self):
        self.assertEqual((self.folder / "run.jsonl").read_text(), bridge.run_events_text(self.events))


def usage_line(kind, **usage):
    return json.dumps({"type": kind, "message": {"role": kind, "content": "never kept", "usage": usage}})


class RealContextTest(RunsFolderTest):
    """The context rings show the real tokens Claude Code reports, not word counts."""

    def transcript(self, *lines, name="session.jsonl"):
        path = self.folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("\n".join(lines) + "\n")
        return path

    def test_reads_the_last_replys_usage_and_nothing_else(self):
        path = self.transcript(
            usage_line("assistant", input_tokens=5, cache_read_input_tokens=100, output_tokens=7),
            json.dumps({"type": "user", "message": {"content": "hello"}}),
            usage_line("assistant", input_tokens=2, cache_creation_input_tokens=518, cache_read_input_tokens=31482, output_tokens=60),
            json.dumps({"type": "user", "message": {"content": "tool output"}}),
        )
        self.assertEqual(bridge.context_tokens(path), 32062)
        self.assertIsNone(bridge.context_tokens(self.folder / "missing.jsonl"))
        self.assertIsNone(bridge.context_tokens(self.transcript(json.dumps({"type": "user"}), name="empty.jsonl")))

    def test_only_the_tail_of_a_long_transcript_is_read(self):
        filler = json.dumps({"type": "user", "message": {"content": "x" * 1000}})
        path = self.transcript(usage_line("assistant", input_tokens=1), *[filler] * 400, usage_line("assistant", input_tokens=9))
        self.assertGreater(path.stat().st_size, bridge.TAIL_BYTES)
        self.assertEqual(bridge.context_tokens(path), 9)

    def test_record_keeps_the_window_and_the_context_as_numbers_only(self):
        session = self.transcript(usage_line("assistant", input_tokens=40000, output_tokens=12))
        self.transcript(usage_line("assistant", input_tokens=9000, output_tokens=30), name="session/subagents/agent-a1.jsonl")
        log = self.folder / "hooks.jsonl"
        window = {"context_window_size": 1000000}
        main = bridge.record(json.dumps(hook("Stop", transcript_path=str(session), context_window=window, last_assistant_message="done")), received=1.0, path=log)
        self.assertEqual((main["window"], main["context"]), (1000000, 40012))
        sub = bridge.record(json.dumps(hook("PreToolUse", transcript_path=str(session), agent_id="a1", tool_name="Read", context_window=window)), received=2.0, path=log)
        self.assertEqual(sub["context"], 9030)
        self.assertNotIn(str(self.folder), log.read_text())
        self.assertNotIn("never kept", log.read_text())

    def test_the_ring_is_drawn_to_the_real_window_with_the_real_tokens(self):
        records = [
            {"recv": 1.0, "event": "SessionStart", "source": "startup"},
            {"recv": 2.0, "event": "UserPromptSubmit", "words": 30},
            {"recv": 3.0, "event": "PreToolUse", "tool_name": "Read", "window": 200000, "context": 20000},
            {"recv": 4.0, "event": "PreToolUse", "tool_name": "Read", "window": 200000, "context": 20500},
            {"recv": 5.0, "event": "PreToolUse", "tool_name": "Read", "window": 200000, "context": 24000},
            {"recv": 6.0, "event": "Stop", "words": 10, "window": 200000, "context": 24100},
        ]
        changes = [e for e in bridge.to_events(records) if e["type"] == "context_changed"]
        # The first measurement sets the window and corrects the 30 words already drawn.
        self.assertEqual(changes[0], {"ts": 3.0, "type": "context_changed", "agent": "main", "delta": 19970, "measured": 20000, "budget": 200000})
        # 500 more mid-turn is too little to see in a 200,000 window; 4,000 more is drawn; a reply's end always is.
        self.assertEqual([(c["ts"], c["delta"], c["measured"]) for c in changes[1:]], [(5.0, 4000, 24000), (6.0, 100, 24100)])

    def test_the_end_of_a_tool_call_catches_a_reply_written_late(self):
        records = [
            {"recv": 1.0, "event": "SessionStart"},
            {"recv": 2.0, "event": "PreToolUse", "tool_name": "Read", "window": 200000},
            {"recv": 2.5, "event": "PostToolUse", "tool_name": "Read", "window": 200000, "context": 30000},
        ]
        changes = [e for e in bridge.to_events(records) if e["type"] == "context_changed"]
        self.assertEqual([(c["ts"], c["measured"], c.get("budget")) for c in changes], [(2.5, 30000, 200000)])

    def test_a_subagent_gets_its_own_real_ring(self):
        records = [
            {"recv": 1.0, "event": "SessionStart"},
            {"recv": 2.0, "event": "PreToolUse", "tool_name": "Agent", "tool_use_id": "t1", "description": "finder", "words": 12, "window": 200000, "context": 21000},
            {"recv": 2.1, "event": "SubagentStart", "agent_id": "a1", "agent_type": "Explore"},
            {"recv": 3.0, "event": "SubagentStop", "agent_id": "a1", "words": 40, "window": 200000, "context": 15000},
        ]
        events = bridge.to_events(records)
        sub = [e for e in events if e["type"] == "context_changed" and e["agent"] == "finder"]
        self.assertEqual((sub[0]["delta"], sub[0]["measured"], sub[0]["budget"]), (15000 - 12, 15000, 200000))
        # The real size is drawn before the subagent's result goes back.
        kinds = [e["type"] for e in events]
        self.assertLess(kinds.index("context_changed", kinds.index("brief_sent")), kinds.index("result_returned"))
        summary = runs.summarise
        runs.new_run("real")
        with open(runs.run_path("real"), "a") as handle:
            handle.write(bridge.run_events_text(events))
        agents = {a["name"]: a for a in summary("real")["agents"]}
        self.assertEqual((agents["finder"]["held"], agents["finder"]["budget"]), (15000, 200000))
        self.assertEqual(agents["main"]["budget"], 200000)

    def test_a_recording_without_usage_stays_in_words(self):
        events = bridge.to_events(bridge.read_log(SAMPLE / "hooks.jsonl"))
        self.assertFalse(any(e["type"] == "context_changed" for e in events))
        self.assertEqual(events[1]["budget"], runs.DEFAULT_BUDGET)


class ResumeTest(RunsFolderTest):
    def test_a_resumed_session_wakes_main_instead_of_leaving_it_finished(self):
        records = [
            {"recv": 1.0, "event": "SessionStart", "source": "startup"},
            {"recv": 2.0, "event": "SessionEnd"},
            {"recv": 3.0, "event": "SessionEnd"},
            {"recv": 4.0, "event": "SessionStart", "source": "resume"},
            {"recv": 5.0, "event": "UserPromptSubmit", "words": 3},
        ]
        for r in records:
            bridge.draw_live(r, "live")
        tail = [(e["type"], e.get("resumed")) for e in runs.read_events("live")][2:]
        self.assertEqual(tail, [("agent_finished", None), ("agent_status_changed", True), ("request_received", None), ("agent_status_changed", None)])


class CompactionTest(RunsFolderTest):
    """Compacting the conversation is drawn by name, with the real sizes before and after."""

    def boundary(self, before=412000, after=38000):
        written = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        return json.dumps({"type": "system", "subtype": "compact_boundary", "content": "Conversation compacted", "timestamp": written, "compactMetadata": {"trigger": "auto", "preTokens": before, "postTokens": after, "durationMs": 5302}})

    def test_reads_the_sizes_before_and_after_the_latest_compaction(self):
        path = self.folder / "t.jsonl"
        path.write_text("\n".join([self.boundary(100, 10), usage_line("assistant", input_tokens=5), self.boundary(), json.dumps({"type": "user", "isCompactSummary": True, "message": {"content": "summary text"}})]) + "\n")
        self.assertEqual(bridge.compaction(path), {"before": 412000, "after": 38000})
        path.write_text(usage_line("assistant", input_tokens=5) + "\n")
        self.assertIsNone(bridge.compaction(path))

    def test_a_reply_from_before_the_compaction_is_not_the_context_after_it(self):
        path = self.folder / "t.jsonl"
        path.write_text("\n".join([usage_line("assistant", input_tokens=34262), self.boundary(34262, 10076)]) + "\n")
        self.assertIsNone(bridge.context_tokens(path))
        with open(path, "a") as handle:
            handle.write(usage_line("assistant", input_tokens=35187) + "\n")
        self.assertEqual(bridge.context_tokens(path), 35187)

    def test_only_a_compaction_written_just_now_counts(self):
        path = self.folder / "t.jsonl"
        old = json.loads(self.boundary())
        old["timestamp"] = "2026-12-19T03:00:00.000Z"
        path.write_text(json.dumps(old) + "\n")
        now = bridge._seconds("2026-12-19T03:52:21.100Z")
        self.assertIsNone(bridge.compaction(path, since=now - bridge.COMPACT_FRESH))
        self.assertIsNone(bridge.await_compaction(path, now, wait=0))
        old["timestamp"] = "2026-12-19T03:52:20.931Z"
        path.write_text(json.dumps(old) + "\n")
        self.assertEqual(bridge.await_compaction(path, now, wait=0), {"before": 412000, "after": 38000})

    def test_record_keeps_the_trigger_and_the_two_sizes_but_not_the_summary(self):
        session = self.folder / "session.jsonl"
        session.write_text(self.boundary() + "\n")
        log = self.folder / "hooks.jsonl"
        line = bridge.record(json.dumps(hook("PostCompact", transcript_path=str(session), trigger="auto", compact_summary="the secret summary")), path=log)
        self.assertEqual({k: line[k] for k in ("event", "trigger", "before", "after")}, {"event": "PostCompact", "trigger": "auto", "before": 412000, "after": 38000})
        self.assertNotIn("secret", log.read_text())

    def test_main_works_while_it_compacts_and_its_ring_drains_to_the_new_size(self):
        records = [
            {"recv": 1.0, "event": "SessionStart"},
            {"recv": 2.0, "event": "Stop", "window": 1000000, "context": 400000},
            {"recv": 3.0, "event": "PreCompact", "trigger": "manual"},
            {"recv": 3.1, "event": "SessionStart", "source": "compact"},
            {"recv": 8.0, "event": "PostCompact", "trigger": "manual", "before": 400000, "after": 38000},
        ]
        events = bridge.to_events(records)
        tail = [(e["type"], e.get("status"), e.get("compacted"), e.get("delta"), e.get("measured")) for e in events[-3:]]
        self.assertEqual(tail, [
            ("agent_status_changed", "working", None, None, None),
            ("agent_status_changed", "idle", None, None, None),
            ("context_changed", None, "manual", 38000 - 400000, 38000),
        ])

    def test_the_session_starting_on_the_summary_ends_it_once(self):
        records = [
            {"recv": 1.0, "event": "SessionStart"},
            {"recv": 2.0, "event": "PreCompact", "trigger": "auto"},
            {"recv": 3.0, "event": "SessionStart", "source": "compact", "before": 500000, "after": 40000},
            {"recv": 3.1, "event": "PostCompact", "trigger": "auto", "before": 500000, "after": 40000},
        ]
        compactions = [e for e in bridge.to_events(records) if e.get("compacted")]
        self.assertEqual([(e["ts"], e["measured"]) for e in compactions], [(3.0, 40000)])

    def test_a_compaction_that_never_reports_back_is_closed_by_the_next_event(self):
        records = [
            {"recv": 1.0, "event": "SessionStart"},
            {"recv": 2.0, "event": "PreCompact", "trigger": "manual"},
            {"recv": 3.0, "event": "SessionEnd"},
        ]
        kinds = [(e["type"], e.get("compacted"), e.get("status")) for e in bridge.to_events(records)][-3:]
        self.assertEqual(kinds, [("agent_status_changed", None, "idle"), ("context_changed", "manual", None), ("agent_finished", None, None)])

    def test_a_compaction_in_the_middle_of_a_turn_leaves_main_working(self):
        records = [
            {"recv": 1.0, "event": "SessionStart"},
            {"recv": 2.0, "event": "PreCompact", "trigger": "auto"},
            {"recv": 3.0, "event": "PostCompact", "trigger": "auto"},
        ]
        last = bridge.to_events(records)[-1]
        self.assertEqual((last["type"], last["compacted"], last["delta"], "measured" in last), ("context_changed", "auto", 0, False))


class CommandTest(RunsFolderTest):
    def run_cli(self, *argv):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = cli.main(list(argv))
        return code, out.getvalue()

    def test_convert_writes_a_run_the_kit_can_read(self):
        code, out = self.run_cli("bridge", "convert", "claude-demo", str(SAMPLE / "hooks.jsonl"))
        self.assertEqual(code, 0)
        self.assertIn("pace=real", out)
        events = runs.read_events("claude-demo")
        self.assertEqual(len(events), len(bridge.to_events(bridge.read_log(SAMPLE / "hooks.jsonl"))))
        self.assertEqual(runs.current_run(), "claude-demo")

    def test_show_prints_one_timed_line_per_event(self):
        code, out = self.run_cli("bridge", "show", str(SAMPLE / "hooks.jsonl"))
        lines = out.strip().splitlines()
        self.assertEqual(len(lines), len(bridge.read_log(SAMPLE / "hooks.jsonl")))
        self.assertTrue(lines[0].strip().startswith("0.000s  SessionStart"))

    def test_settings_record_every_event_in_the_background(self):
        code, out = self.run_cli("bridge", "settings")
        hooks = json.loads(out)["hooks"]
        self.assertEqual(set(hooks), set(bridge.EVENTS))
        entry = hooks["PreToolUse"][0]["hooks"][0]
        self.assertEqual((entry["command"], entry["async"]), ("swarm bridge record", True))
        code, out = self.run_cli("bridge", "settings", "--live", "claude-live")
        self.assertEqual(json.loads(out)["hooks"]["Stop"][0]["hooks"][0]["command"], "swarm bridge record --run claude-live")

    def test_a_missing_recording_is_explained(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            code, _ = self.run_cli("bridge", "show", str(self.folder / "nothing.jsonl"))
        self.assertEqual(code, 1)
        self.assertIn("There is no recording", err.getvalue())


if __name__ == "__main__":
    unittest.main()
