import json
import os
import subprocess
import unittest

from .helpers import KIT, RunsFolderTest

from swarmkit import runs


class WordsTest(unittest.TestCase):
    def test_a_token_is_a_word(self):
        self.assertEqual(runs.count_words("find the  bug\nin\tfile a\n"), 6)
        self.assertEqual(runs.count_words(""), 0)
        self.assertEqual(runs.count_words("   \n"), 0)


class RecordingTest(RunsFolderTest):
    def test_a_new_run_becomes_the_current_run(self):
        runs.new_run("first")
        self.assertEqual(runs.current_run(), "first")
        runs.new_run("second")
        self.assertEqual(runs.current_run(), "second")

    def test_the_environment_chooses_the_run_when_set(self):
        runs.new_run("first")
        runs.new_run("second")
        os.environ["SWARM_RUN"] = "first"
        self.assertEqual(runs.current_run(), "first")

    def test_no_run_yet_says_how_to_start_one(self):
        with self.assertRaisesRegex(runs.SwarmError, "swarm new"):
            runs.current_run()

    def test_an_existing_run_is_not_wiped_by_accident(self):
        runs.new_run("keep")
        runs.spawn("keep", "lead", None, True, 100)
        with self.assertRaisesRegex(runs.SwarmError, "--replace"):
            runs.new_run("keep")
        self.assertEqual(len(runs.read_events("keep")), 1)
        runs.new_run("keep", replace=True)
        self.assertEqual(runs.read_events("keep"), [])

    def test_bad_and_reserved_names_are_refused(self):
        for name in ("my run", "../etc", "", "-x", "a" * 41):
            with self.assertRaises(runs.SwarmError, msg=name):
                runs.new_run(name)
        with self.assertRaisesRegex(runs.SwarmError, "keeps for itself"):
            runs.new_run("current")

    def test_events_use_the_viewers_field_names(self):
        runs.new_run("r")
        runs.spawn("r", "lead", None, True, 400)
        runs.spawn("r", "w1", "lead", False, 200)
        runs.brief("r", "w1", "find the bug in file a")
        runs.status("r", "w1", "working")
        runs.read("r", "w1", "one two three")
        runs.result("r", "w1", "done it", raw=300)
        runs.finish("r", "w1")
        runs.finish("r", "lead", ok=False)
        runs.spawn("r", "peer", None, False, 500)
        runs.message("r", "w1", "peer", "have you seen this")
        runs.handoff("r", "w1")
        runs.handoff("r", "peer", "w1")
        runs.memory_write("r", "w1", "findings")
        runs.memory_read("r", "peer", "findings", "three words here")
        runs.memory_read("r", "peer", "findings")
        runs.conflict("r", "w1", "peer", "findings")
        runs.fail("r", "w1")
        runs.retry("r", "w1", 1, "find the bug in file a")
        runs.retry("r", "w1", 2)
        runs.tool("r", "peer", "search", "two words")
        runs.tool("r", "peer", "search")
        runs.harness("r", "Lab assistant", ["search", "delete"], machine="the work folder", gate="my-rules.txt")
        runs.request("r", "peer", "make some space")
        runs.tool("r", "peer", "search", "two words", allowed=True)
        runs.tool("r", "peer", "delete")
        runs.refuse("r", "peer", "delete")
        runs.answer("r", "peer", "done")
        events = runs.read_events("r")
        for event in events:
            self.assertIsInstance(event.pop("ts"), float)
        # The viewer's tests read the same file, so the two sides cannot drift apart.
        expected = [json.loads(line) for line in (KIT / "tests" / "contract.jsonl").read_text().splitlines()]
        for event in expected:
            event.pop("ts")
        self.assertEqual(events, expected)

    def test_a_brief_can_name_its_sender(self):
        runs.new_run("r")
        runs.spawn("r", "a", None, False, 100)
        runs.spawn("r", "b", None, False, 100)
        with self.assertRaisesRegex(runs.SwarmError, "--from"):
            runs.brief("r", "b", "hello")
        self.assertEqual(runs.brief("r", "b", "hello", sender="a")["from"], "a")
        self.assertEqual(runs.result("r", "b", "hi there", to="a")["to"], "a")

    def test_mistakes_are_explained(self):
        runs.new_run("r")
        runs.spawn("r", "lead", None, True, 100)
        with self.assertRaisesRegex(runs.SwarmError, "already in run"):
            runs.spawn("r", "lead", None, False, 100)
        with self.assertRaisesRegex(runs.SwarmError, "Spawn it first"):
            runs.spawn("r", "w1", "nobody", False, 100)
        with self.assertRaisesRegex(runs.SwarmError, "Spawn it first"):
            runs.status("r", "ghost", "working")
        with self.assertRaisesRegex(runs.SwarmError, "above 0"):
            runs.spawn("r", "w1", "lead", False, 0)
        with self.assertRaisesRegex(runs.SwarmError, "not a status"):
            runs.status("r", "lead", "sleeping")
        self.assertEqual(len(runs.read_events("r")), 1)

    def test_mistakes_with_the_other_events_are_explained(self):
        runs.new_run("r")
        runs.spawn("r", "a", None, False, 100)
        runs.spawn("r", "b", None, False, 100)
        for call in (
            lambda: runs.message("r", "a", "a", "hi"),
            lambda: runs.message("r", "a", "ghost", "hi"),
            lambda: runs.handoff("r", "a", "a"),
            lambda: runs.handoff("r", "ghost"),
            lambda: runs.conflict("r", "a", "a", "notes"),
            lambda: runs.memory_write("r", "a", " "),
            lambda: runs.retry("r", "a", 0),
            lambda: runs.fail("r", "ghost"),
        ):
            with self.assertRaises(runs.SwarmError):
                call()
        self.assertEqual(len(runs.read_events("r")), 2)

    def test_mistakes_with_a_harness_are_explained(self):
        runs.new_run("r")
        runs.spawn("r", "main", None, False, 500)
        for record in (runs.request, runs.answer):
            with self.assertRaisesRegex(runs.SwarmError, "no harness"):
                record("r", "main", "hello")
        with self.assertRaisesRegex(runs.SwarmError, "at least one tool"):
            runs.harness("r", "helper", [])
        with self.assertRaisesRegex(runs.SwarmError, "named twice"):
            runs.harness("r", "helper", ["read", "read"])
        runs.harness("r", "helper", ["read"])
        with self.assertRaisesRegex(runs.SwarmError, "already has a harness"):
            runs.harness("r", "helper", ["read"])
        with self.assertRaisesRegex(runs.SwarmError, "No agent called 'ghost'"):
            runs.refuse("r", "ghost", "read")

    def test_a_hand_edited_line_does_not_stop_recording(self):
        runs.new_run("r")
        runs.spawn("r", "lead", None, True, 100)
        with open(runs.run_path("r"), "a") as handle:
            handle.write("this is not json\n")
        runs.spawn("r", "w1", "lead", False, 100)
        self.assertEqual([e["agent"] for e in runs.read_events("r")], ["lead", "w1"])

    def test_runs_are_listed_newest_first(self):
        runs.new_run("old")
        runs.new_run("new")
        runs.spawn("new", "lead", None, True, 100)
        os.utime(runs.run_path("old"), (1, 1))
        listed = runs.list_runs()
        self.assertEqual([r["name"] for r in listed], ["new", "old"])
        self.assertEqual(listed[0]["events"], 1)
        self.assertTrue(listed[0]["current"])
        self.assertFalse(listed[1]["current"])


class CommandTest(RunsFolderTest):
    """The real command, started the way a lab script starts it."""

    def swarm(self, *args, stdin=None):
        return subprocess.run([str(KIT / "bin" / "swarm"), *args], input=stdin, capture_output=True, text=True)

    def test_the_spec_examples_work(self):
        brief = self.folder / "brief.txt"
        brief.write_text("count the lines in notes.txt")
        self.assertEqual(self.swarm("new", "lab").returncode, 0)
        self.assertEqual(self.swarm("spawn", "lead", "--orchestrator").returncode, 0)
        self.assertEqual(self.swarm("spawn", "worker-1", "--parent", "lead").returncode, 0)
        self.assertEqual(self.swarm("brief", "worker-1", str(brief)).returncode, 0)
        self.assertEqual(self.swarm("result", "worker-1", "-", stdin="four lines\n").returncode, 0)
        lines = runs.run_path("lab").read_text().splitlines()
        self.assertEqual([json.loads(l)["type"] for l in lines], ["agent_spawned", "agent_spawned", "brief_sent", "result_returned"])
        self.assertEqual(json.loads(lines[2])["tokens"], 5)
        self.assertEqual(json.loads(lines[3])["tokens"], 2)

    def test_a_mistake_is_one_plain_line_and_a_failing_exit_code(self):
        done = self.swarm("spawn", "lead")
        self.assertEqual(done.returncode, 1)
        self.assertTrue(done.stderr.startswith("swarm: There is no run yet."))
        self.assertNotIn("Traceback", done.stderr)

    def test_many_scripts_can_record_at_once(self):
        self.swarm("new", "busy")
        self.swarm("spawn", "lead", "--orchestrator")
        jobs = [subprocess.Popen([str(KIT / "bin" / "swarm"), "status", "lead", "working"]) for _ in range(12)]
        for job in jobs:
            self.assertEqual(job.wait(), 0)
        lines = runs.run_path("busy").read_text().splitlines()
        self.assertEqual(len(lines), 13)
        for line in lines:
            json.loads(line)  # every line is whole


if __name__ == "__main__":
    unittest.main()
