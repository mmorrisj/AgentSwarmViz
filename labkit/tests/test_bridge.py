import contextlib
import io
import json
import unittest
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
