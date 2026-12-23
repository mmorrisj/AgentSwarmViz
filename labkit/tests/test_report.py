import json
import subprocess
import unittest

from .helpers import KIT, RunsFolderTest

from swarmkit import bridge, report, runs


def spawned(ts, agent, parent=None):
    return {"ts": ts, "type": "agent_spawned", "agent": agent, "budget": 500, **({"parent": parent} if parent else {})}


def status(ts, agent, value):
    return {"ts": ts, "type": "agent_status_changed", "agent": agent, "status": value}


def called(ts, tool, agent="main"):
    return {"ts": ts, "type": "tool_call", "agent": agent, "tool": tool}


def finished(ts, tool, ms, agent="main"):
    return {"ts": ts, "type": "tool_finished", "agent": agent, "tool": tool, "ms": ms}


def failed(ts, tool, why="error", agent="main", **more):
    return {"ts": ts, "type": "tool_failed", "agent": agent, "tool": tool, "why": why, **more}


HARNESS = {"ts": 0.0, "type": "harness_started", "harness": "claude"}
REQUEST = {"type": "request_received", "harness": "claude", "agent": "main", "tokens": 3}


class ToolTest(unittest.TestCase):
    def test_each_tool_has_its_calls_failures_and_times(self):
        found = report.measure([
            spawned(0, "main"),
            called(1, "Bash"), finished(2, "Bash", 100),
            called(3, "Bash"), finished(4, "Bash", 300),
            called(5, "Bash"), failed(6, "Bash", code=1, ms=2000),
            called(7, "Bash"), failed(8, "Bash", why="denied"),
            called(9, "Read"),
        ])
        bash, read = found["tools"]
        self.assertEqual((bash["name"], bash["calls"], bash["failed"], bash["denied"]), ("Bash", 4, 1, 1))
        # A slow failure, such as a timeout, is still a slow call. A refused call never ran.
        self.assertEqual((bash["typical"], bash["slowest"]), (300, 2000))
        self.assertEqual((read["calls"], read["failed"], read["typical"], read["slowest"]), (1, 0, None, None))

    def test_a_failure_whose_start_was_not_recorded_still_counts_as_a_call(self):
        self.assertEqual(report.measure([spawned(0, "main"), failed(1, "Bash")])["tools"][0]["calls"], 1)

    def test_the_same_problem_is_counted_once_with_a_number(self):
        found = report.measure([
            spawned(0, "main"),
            failed(1, "WebFetch", http=404), failed(2, "WebFetch", http=404), failed(3, "Bash", code=1),
            failed(4, "Read", why="interrupted"), failed(5, "Edit"), failed(6, "Bash", why="denied"),
            {"ts": 7, "type": "failure", "agent": "main", "error": "rate_limit"},
        ])
        self.assertEqual(found["problems"], [
            ("WebFetch failed: status 404", 2),
            ("Bash failed: exit code 1", 1),
            ("Read was interrupted", 1),
            ("Edit failed", 1),
            ("Bash was not allowed", 1),
            ("main's turn failed: rate limit", 1),
        ])


class AgentTimeTest(unittest.TestCase):
    def busy(self, *events):
        return {a["name"]: a["busy"] for a in report.measure(list(events))["agents"]}

    def test_time_counts_only_while_an_agent_works(self):
        self.assertEqual(
            self.busy(spawned(0, "main"), status(10, "main", "working"), spawned(12, "helper", "main"), status(12, "helper", "working"),
                      status(15, "main", "waiting"), {"ts": 20, "type": "agent_finished", "agent": "helper"},
                      status(21, "main", "working"), status(23, "main", "idle"), {"ts": 90, "type": "agent_finished", "agent": "main"}),
            {"main": 7, "helper": 8},
        )

    def test_a_turn_stopped_with_escape_does_not_count_the_wait_after_it(self):
        # Claude Code sends nothing when a person presses Escape, so the next prompt, or the end, comes much later.
        turn = (HARNESS, spawned(0, "main"), {**REQUEST, "ts": 10}, status(10, "main", "working"), called(14, "Bash"))
        self.assertEqual(self.busy(*turn, {**REQUEST, "ts": 1000}, status(1000, "main", "working"), status(1003, "main", "idle")), {"main": 7})
        self.assertEqual(self.busy(*turn, {"ts": 1000, "type": "agent_finished", "agent": "main"}), {"main": 4})

    def test_an_agent_that_never_reported_back_counts_up_to_its_last_event(self):
        self.assertEqual(
            self.busy(spawned(0, "main"), spawned(1, "lost", "main"), status(1, "lost", "working"), called(5, "Read", "lost"), called(900, "Read")),
            {"main": 0, "lost": 4},
        )

    def test_an_api_error_stops_the_clock(self):
        self.assertEqual(self.busy(spawned(0, "main"), status(1, "main", "working"), {"ts": 3, "type": "failure", "agent": "main", "error": "server_error"}, status(50, "main", "idle")), {"main": 2})

    def test_each_agent_has_its_own_tool_calls_and_problems(self):
        found = report.measure([spawned(0, "main"), spawned(0, "helper", "main"), called(1, "Bash", "helper"), failed(2, "Bash", agent="helper"), called(3, "Read")])
        self.assertEqual([(a["name"], a["calls"], a["problems"]) for a in found["agents"]], [("main", 1, 0), ("helper", 1, 1)])


class BadLinesTest(unittest.TestCase):
    def test_lines_edited_by_hand_do_not_stop_the_report(self):
        found = report.measure([{"type": "tool_call"}, {"ts": "x", "type": "tool_call", "agent": "main", "tool": "Bash"}, {"ts": 1, "type": "tool_finished", "agent": "main", "tool": ["Bash"], "ms": 3},
                                {"ts": 1, "type": "agent_spawned", "agent": {}}, spawned(1, "main"), finished(2, "Bash", "fast"), finished(3, "Bash", True)])
        self.assertEqual(found["tools"], [])
        self.assertEqual(report.measure([])["seconds"], 0)


class SpanTest(unittest.TestCase):
    def test_a_length_of_time_reads_naturally(self):
        # visualizer/src/live/report.test.ts checks the viewer says the same.
        self.assertEqual([report.span(s) for s in (None, 0, 0.005, 0.85, 12.34, 59.96, 75, 7500, 0.0085, 0.125, 12.25, 76.5)], ["-", "0 s", "5 ms", "0.85 s", "12.3 s", "1 min 0 s", "1 min 15 s", "2 h 5 min", "9 ms", "0.13 s", "12.3 s", "1 min 17 s"])


class CommandTest(RunsFolderTest):
    def swarm(self, *args):
        return subprocess.run([str(KIT / "bin" / "swarm"), *args], capture_output=True, text=True)

    def write(self, *events):
        runs.new_run("r")
        runs.run_path("r").write_text(bridge.run_events_text(events))

    def test_prints_problems_tools_and_agents(self):
        self.write(HARNESS, spawned(0, "main"), {**REQUEST, "ts": 1}, status(1, "main", "working"), called(2, "Bash"), finished(3, "Bash", 850), called(4, "WebFetch"),
                   failed(5, "WebFetch", http=404, ms=12300), status(76, "main", "idle"))
        done = self.swarm("report", "r")
        self.assertEqual((done.returncode, done.stderr), (0, ""))
        self.assertIn("Run r: 1 min 16 s, 2 tool calls, 1 problem", done.stdout)
        self.assertIn("WebFetch failed: status 404", done.stdout)
        self.assertIn("Slowest call: WebFetch, 12.3 s", done.stdout)
        self.assertRegex(done.stdout, r"Bash +1 +0 +0 +0.85 s +0.85 s")
        self.assertRegex(done.stdout, r"main +1 min 15 s +2 +1")

    def test_a_quiet_run_says_so_and_uses_the_current_run(self):
        self.write(spawned(0, "main"), called(1, "Read"))
        out = self.swarm("report").stdout
        self.assertIn("No problems recorded.", out)
        self.assertIn("no times", out)

    def test_an_unknown_or_empty_run_is_explained(self):
        missing = self.swarm("report", "nope")
        self.assertEqual(missing.returncode, 1)
        self.assertIn("no run called 'nope'", missing.stderr)
        runs.new_run("empty")
        self.assertIn("Nothing has been recorded", self.swarm("report", "empty").stdout)


class RecordedSessionTest(unittest.TestCase):
    def test_the_sample_sessions_have_real_times(self):
        for name in ("claude-session", "claude-fanout"):
            records = bridge.read_log(KIT / "sample" / name / "hooks.jsonl")
            found = report.measure(bridge.to_events(records))
            self.assertTrue(any(t["slowest"] for t in found["tools"]), name)
            self.assertTrue(all(a["busy"] > 0 for a in found["agents"]), name)
            # Starting a subagent has no time of its own: the agents table has it.
            self.assertIsNone(next(t for t in found["tools"] if t["name"] == "Agent")["slowest"])

    def test_the_shipped_reports_are_these_sessions(self):
        # The viewer builds these in, for pages with no lab kit behind them.
        for name in ("claude-session", "claude-fanout"):
            folder = KIT / "sample" / name
            found = report.measure(bridge.to_events(bridge.read_log(folder / "hooks.jsonl")))
            self.assertEqual(json.loads((folder / "report.json").read_text()), json.loads(json.dumps(found)), name)


if __name__ == "__main__":
    unittest.main()
