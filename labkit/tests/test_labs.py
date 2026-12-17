"""Walks through each lab the way a learner would, checking check.sh at every step."""

import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from .helpers import KIT, RunsFolderTest


class LabTest(RunsFolderTest):
    lab = ""

    def setUp(self):
        super().setUp()
        # A private copy of the kit, laid out as it is after install.
        self.kit = Path(tempfile.mkdtemp()) / "swarm-labkit"
        self.addCleanup(shutil.rmtree, self.kit.parent, True)
        for part in ("bin", "lib", "agents", "labs"):
            shutil.copytree(KIT / part, self.kit / part, ignore=shutil.ignore_patterns("__pycache__", "work", "predict.txt", "explain.txt"))
        self.dir = self.kit / "labs" / self.lab
        self.env = {**os.environ, "PATH": f"{self.kit / 'bin'}:{os.environ['PATH']}", "PAUSE": "0", "WORK_SECONDS": "1"}

    def sh(self, command):
        return subprocess.run(["bash", "-c", command], cwd=self.dir, env=self.env, capture_output=True, text=True)

    def check(self):
        done = self.sh("./check.sh")
        return done.returncode, done.stdout

    def todos(self):
        return [line for line in self.check()[1].splitlines() if line.startswith("[to do]")]

    def assertNextStep(self, text):
        todos = self.todos()
        self.assertTrue(todos, "check.sh says everything is done")
        self.assertIn(text, todos[0])

    def assertFinished(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn("All done.", out)
        self.assertNotIn("[to do]", out)


class Lab1(LabTest):
    lab = "01-overflow"

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 4)
        self.assertEqual(self.check()[0], 1)
        self.assertNextStep("predict.txt")
        self.sh('echo "I think that it will run out of room" > predict.txt')
        self.assertNextStep("./solo.sh")

        solo = self.sh("./solo.sh")
        self.assertEqual(solo.returncode, 0, solo.stderr)
        self.assertRegex(solo.stdout, r"solo\s+1500\s+1000\s+error\s+OVER BUDGET by 500")
        self.assertIn("solo's answer:    4 errors", solo.stdout)
        self.assertIn("The true answer:  7 errors", solo.stdout)
        self.assertNextStep("./team.sh")

        team = self.sh("./team.sh")
        self.assertEqual(team.returncode, 0, team.stderr)
        self.assertIn("The team's answer:  7 errors", team.stdout)
        self.assertNotIn("OVER BUDGET", team.stdout)
        self.assertRegex(team.stdout, r"lead\s+5\s+1000\s+done")
        self.assertNextStep("explain.txt")

        self.sh('echo "The single agent lost the oldest words but the team did not" > explain.txt')
        self.assertFinished()

    def test_a_one_word_answer_is_not_enough(self):
        self.sh('echo "dunno" > predict.txt')
        self.assertNextStep("predict.txt")

    def test_the_example_copied_as_it_stands_is_not_an_answer(self):
        self.sh('echo "I think that ..." > predict.txt')
        self.assertNextStep("still has the ... from the example")
        self.assertIn("step 4", self.todos()[0])

    def test_solo_says_what_it_forgot(self):
        self.assertIn("so it forgot the first 500 words it read", self.sh("./solo.sh").stdout)


class Lab2(LabTest):
    lab = "02-brief"

    def write_brief(self, goal, source, expected):
        (self.dir / "brief.txt").write_text(f"Goal: {goal}\nInput: {source}\nExpected output: {expected}\n")

    def test_walkthrough(self):
        self.sh('echo "I think the worker will be confused" > predict.txt')
        self.assertNextStep("./run.sh brief-vague.txt")

        vague = self.sh("./run.sh brief-vague.txt")
        self.assertEqual(vague.returncode, 0, vague.stderr)
        self.assertEqual(vague.stdout.count("so I am guessing"), 2)
        self.assertIn("so I am writing a few sentences", vague.stdout)
        self.assertIn("data/draft-notes.txt", vague.stdout)
        self.assertIn("That is not what the lead needed", vague.stdout)
        self.assertNextStep('"Goal:"')

        # A brief with the wrong file name: the worker guesses, and the check says why.
        self.write_brief("count the words", "data/meeting-note.txt", "one number")
        self.assertIn("there is no such file", "\n".join(self.todos()))
        wrong = self.sh("./run.sh brief.txt")
        self.assertIn("but there is no such file", wrong.stdout)
        self.assertIn("That is not what the lead needed", wrong.stdout)
        self.assertIn("did not get the right answer yet", "\n".join(self.todos()))

        # Right file, but nothing about the shape of the answer.
        self.write_brief("count the words", "data/meeting-notes.txt", "whatever you like")
        chatty = self.sh("./run.sh brief.txt")
        self.assertIn("That is not what the lead needed", chatty.stdout)

        self.write_brief("Count the words in the file", "data/meeting-notes.txt", "One number and nothing else")
        good = self.sh("./run.sh brief.txt")
        self.assertNotIn("guessing", good.stdout)
        self.assertIn("The worker's answer:  85", good.stdout)
        self.assertIn("exactly what the lead needed", good.stdout)
        self.assertNextStep("explain.txt")
        self.sh('echo "My brief told the worker which file and what to count" > explain.txt')
        self.assertFinished()

    def test_reasonable_briefs_are_understood(self):
        home_path = "~/" + str(self.dir.relative_to(Path.home())) + "/data/meeting-notes.txt" if str(self.dir).startswith(str(Path.home())) else "data/meeting-notes.txt"
        briefs = [
            "Goal: count the words\nInput: data/meeting-notes.txt.\nExpected output: digits only\n",
            "goal: How many WORDS are there\ninput: data/meeting-notes.txt   \nexpected output: 85 or whatever the figure is\n",
            "  Goal : word count\n  Input : " + home_path + "\n  Expected output : just the total\n",
        ]
        for text in briefs:
            (self.dir / "brief.txt").write_text(text)
            done = self.sh("./run.sh brief.txt")
            self.assertIn("exactly what the lead needed", done.stdout, text)
            self.assertNotIn("guess", done.stdout, text)
            self.assertNotIn("there is no such file", "\n".join(self.todos()), text)

    def test_the_worker_always_says_what_it_counted_and_helps_with_a_bare_file_name(self):
        self.write_brief("count the lines", "meeting-notes.txt", "one number")
        done = self.sh("./run.sh brief.txt")
        self.assertIn("Its path is data/meeting-notes.txt", done.stdout)
        self.write_brief("count the lines", "data/meeting-notes.txt", "one number")
        done = self.sh("./run.sh brief.txt")
        self.assertIn("worker: I am counting the lines in data/meeting-notes.txt", done.stdout)
        self.assertIn("The worker's answer:  10", done.stdout)
        self.assertIn("the number of words in data/meeting-notes.txt", "\n".join(self.todos()))

    def test_run_needs_a_brief_that_exists(self):
        self.assertIn("Say which brief to send", self.sh("./run.sh").stdout)
        missing = self.sh("./run.sh breif.txt")
        self.assertEqual(missing.returncode, 1)
        self.assertIn("no file called 'breif.txt'", missing.stdout)


class Lab3(LabTest):
    lab = "03-summary"

    def test_walkthrough(self):
        self.sh('echo "I think the lead will overflow" > predict.txt')
        self.assertNextStep("./make-report.sh")
        self.assertIn("Make it first: ./make-report.sh", self.sh("./return.sh full").stdout)

        self.sh("./make-report.sh")
        self.assertEqual(self.sh("wc -l < work/report.txt").stdout.strip(), "2000")
        self.assertIn("3 problems found", self.sh("tail -n 1 work/report.txt").stdout)
        self.assertNextStep("./return.sh full")

        full = self.sh("./return.sh full")
        self.assertEqual(full.returncode, 0, full.stderr)
        # The lead cannot hold the report, and the worker's own work stays with the worker.
        self.assertRegex(full.stdout, r"lead\s+8018\s+1000\s+error\s+OVER BUDGET by 7018")
        self.assertRegex(full.stdout, r"worker\s+8030\s+10000\s+done\n")
        self.assertIn("could not finish its job", full.stdout)
        self.assertNextStep("work/summary.txt")
        self.assertIn("Make it first", self.sh("./return.sh summary").stdout)

        # A "summary" that is most of the report is caught.
        self.sh("head -n 500 work/report.txt > work/summary.txt")
        self.assertNextStep("not much of a summary")

        # The first line of the report is short, but it is not the summary.
        self.sh("head -n 1 work/report.txt > work/summary.txt")
        self.assertNextStep("use tail, not head")

        self.sh("tail -n 1 work/report.txt > work/summary.txt")
        self.assertNextStep("./return.sh summary")
        summary = self.sh("./return.sh summary")
        self.assertNotIn("OVER BUDGET", summary.stdout)
        self.assertRegex(summary.stdout, r"lead\s+13\s+1000\s+done")
        self.assertIn("Lines: 1. Words: 13.", summary.stdout)
        self.assertIn("room to spare", summary.stdout)
        self.assertNextStep("explain.txt")
        self.sh('echo "The lead was fine because only one line came back" > explain.txt')
        self.assertFinished()

    def test_return_explains_its_choices(self):
        self.assertIn("./return.sh summary", self.sh("./return.sh").stdout)
        self.assertEqual(self.sh("./return.sh everything").returncode, 1)


class Lab4(LabTest):
    lab = "04-parallel"

    def edit(self, amp, wait):
        path = self.dir / "parallel.sh"
        lines = []
        for line in path.read_text().splitlines():
            if line.startswith('"$kit/agents/slow-worker.sh"'):
                line = line.rstrip(" &") + (" &" if amp else "")
                lines.append(line)
                if wait and line.startswith('"$kit/agents/slow-worker.sh" worker-3'):
                    lines.append("wait")
            elif line != "wait":
                lines.append(line)
        path.write_text("\n".join(lines) + "\n")

    def test_walkthrough(self):
        self.sh('echo "One after another: 12 seconds. At the same time: 4 seconds." > predict.txt')
        self.assertNextStep("time ./serial.sh")
        self.assertEqual(self.sh("./serial.sh").returncode, 0)
        self.assertNextStep("Edit parallel.sh")

        # Unchanged, parallel.sh is as slow as serial.sh.
        self.sh("./parallel.sh")
        self.assertNextStep("about as long as serial.sh")

        # With & but no wait, the lead finishes before its workers.
        self.edit(amp=True, wait=False)
        self.sh("./parallel.sh; sleep 2")
        self.assertNextStep("says only: wait")

        # A script broken by a slip of the keyboard is recognised, and a fresh copy works.
        (self.dir / "parallel.sh").write_text((self.dir / "parallel.sh").read_text().replace("swarm finish lead", 'swarm finish "lead'))
        self.sh("./parallel.sh; sleep 2")
        self.assertNextStep("cp serial.sh parallel.sh")
        self.sh("cp serial.sh parallel.sh")
        self.sh("./parallel.sh")
        self.assertNextStep("about as long as serial.sh")

        self.edit(amp=True, wait=True)
        self.assertEqual(self.sh("./parallel.sh").returncode, 0)
        self.assertNextStep("explain.txt")
        self.sh('echo "It was faster because nobody waited for anybody else" > explain.txt')
        self.assertFinished()


class EveryLab(unittest.TestCase):
    def test_each_lab_has_its_files_and_the_four_beats(self):
        labs = sorted(p for p in (KIT / "labs").iterdir() if p.is_dir())
        self.assertEqual([p.name for p in labs], ["01-overflow", "02-brief", "03-summary", "04-parallel"])
        for lab in labs:
            readme = (lab / "README.md").read_text()
            for heading in ("## Predict", "## Do and watch", "## Explain", "## Check your work", "## What to take away"):
                self.assertIn(heading, readme, lab.name)
            self.assertTrue(os.access(lab / "check.sh", os.X_OK), lab.name)
            for script in lab.glob("*.sh"):
                self.assertTrue(os.access(script, os.X_OK), script)
            # Nothing the learner is meant to write is shipped.
            self.assertFalse((lab / "predict.txt").exists())
            self.assertFalse((lab / "explain.txt").exists())


if __name__ == "__main__":
    unittest.main()
