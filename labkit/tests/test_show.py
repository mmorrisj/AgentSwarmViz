import subprocess
import unittest

from .helpers import KIT, RunsFolderTest

from swarmkit import runs


class SummaryTest(RunsFolderTest):
    def make(self):
        runs.new_run("r")
        runs.spawn("r", "lead", None, True, 100)
        runs.spawn("r", "w1", "lead", False, 50)
        runs.brief("r", "w1", "one two three")
        runs.status("r", "w1", "working")
        runs.read("r", "w1", "word " * 60)
        runs.result("r", "w1", "a b", raw=60)
        runs.finish("r", "w1")

    def test_it_adds_up_what_each_agent_holds(self):
        self.make()
        summary = runs.summarise("r")
        self.assertEqual(summary["events"], 7)
        self.assertGreaterEqual(summary["seconds"], 0)
        lead, w1 = summary["agents"]
        self.assertEqual((lead["name"], lead["parent"], lead["budget"], lead["held"], lead["status"]), ("lead", "", 100, 2, "idle"))
        self.assertEqual((w1["name"], w1["parent"], w1["budget"], w1["held"], w1["status"]), ("w1", "lead", 50, 63, "done"))
        self.assertEqual(summary["total"], 65)

    def test_a_failed_agent_shows_as_error(self):
        runs.new_run("r")
        runs.spawn("r", "a", None, False, 10)
        runs.finish("r", "a", ok=False)
        self.assertEqual(runs.summarise("r")["agents"][0]["status"], "error")

    def test_the_command_prints_a_table_and_says_who_is_over_budget(self):
        self.make()
        done = subprocess.run([str(KIT / "bin" / "swarm"), "show", "r"], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0)
        self.assertIn("Run r: 7 events", done.stdout)
        self.assertRegex(done.stdout, r"lead\s+2\s+100\s+idle")
        self.assertRegex(done.stdout, r"w1\s+63\s+50\s+done\s+OVER BUDGET by 13")
        self.assertIn("65 tokens", done.stdout)

    def test_the_plain_form_is_easy_for_scripts_to_read(self):
        self.make()
        done = subprocess.run([str(KIT / "bin" / "swarm"), "show", "r", "--plain"], capture_output=True, text=True)
        lines = done.stdout.splitlines()
        self.assertRegex(lines[0], r"^run\tr\t7\t\d+(\.\d+)?\t65$")
        self.assertEqual(lines[1], "agent\tlead\t-\t100\t2\tidle")
        self.assertEqual(lines[2], "agent\tw1\tlead\t50\t63\tdone")

    def test_show_uses_the_current_run_when_none_is_named(self):
        self.make()
        done = subprocess.run([str(KIT / "bin" / "swarm"), "show"], capture_output=True, text=True)
        self.assertIn("Run r:", done.stdout)
        missing = subprocess.run([str(KIT / "bin" / "swarm"), "show", "nope"], capture_output=True, text=True)
        self.assertEqual(missing.returncode, 1)
        self.assertIn("no run called 'nope'", missing.stderr)


if __name__ == "__main__":
    unittest.main()
