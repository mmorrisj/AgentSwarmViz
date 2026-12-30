"""Walks through each lab the way a learner would, checking check.sh at every step."""

import contextlib
import os
import re
import shutil
import signal
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

from .helpers import KIT, RunsFolderTest


# What a learner makes while doing the labs. None of it is shipped.
MADE = ("work", "predict.txt", "explain.txt", "orchestrator.json", "peer-broken.sh", "writer-locked.sh", "my-team.sh", "decision.txt", "present.txt", "my-rules.txt")


class LabTest(RunsFolderTest):
    lab = ""

    def setUp(self):
        super().setUp()
        # A private copy of the kit, laid out as it is after install.
        self.kit = Path(tempfile.mkdtemp()) / "swarm-labkit"
        self.addCleanup(shutil.rmtree, self.kit.parent, True)
        for part in ("bin", "lib", "agents", "labs"):
            shutil.copytree(KIT / part, self.kit / part, ignore=shutil.ignore_patterns("__pycache__", *MADE))
        capstone = self.kit / "labs" / "capstone"
        shutil.rmtree(capstone / "briefs", True)
        if (capstone / "plan.json").exists():
            (capstone / "plan.json").unlink()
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

    def replace(self, name, old, new):
        """Edit a file the way a learner would in a text editor."""
        text = (self.dir / name).read_text()
        self.assertIn(old, text)
        (self.dir / name).write_text(text.replace(old, new))

    def assertFinished(self):
        code, out = self.check()
        self.assertEqual(code, 0, out)
        self.assertIn("All done.", out)
        self.assertNotIn("[to do]", out)


class Lab1(LabTest):
    lab = "01-overflow"

    def test_your_own_words_may_trail_off_in_dots(self):
        self.sh('echo "I think it will forget some of the files..." > predict.txt')
        self.assertNextStep("./solo.sh")
        for example in ("I think that ...", "One after another: ... seconds", "... is what I think happens"):
            self.sh(f'echo "{example}" > predict.txt')
            self.assertNextStep("still has the ... from the example")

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


class CtrlC(LabTest):
    """Ctrl and C stops the agents too. If they carried on, they would write into the next run."""

    lab = "04-parallel"

    def stop(self, lab, command, agents):
        self.dir = self.kit / "labs" / lab
        env = {**self.env, "WORK_SECONDS": "3", "PAUSE": "3"}
        run = subprocess.Popen(["bash", "-c", f"exec {command}"], cwd=self.dir, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)

        def left():
            # The agents still running that this script started.
            found = []
            for folder in Path("/proc").glob("[0-9]*"):
                with contextlib.suppress(OSError):
                    if os.getpgid(int(folder.name)) == run.pid:
                        found.append((folder / "cmdline").read_bytes().replace(b"\0", b" ").decode())
            return [line for line in found if any(agent in line for agent in agents)]

        until = time.time() + 20
        while len(left()) < 2 and time.time() < until:
            time.sleep(0.05)
        self.assertGreaterEqual(len(left()), 2, "the agents never started")
        os.killpg(run.pid, signal.SIGINT)
        try:
            run.wait(timeout=10)
            self.assertNotEqual(run.returncode, 0)
            time.sleep(0.3)
            self.assertEqual(left(), [])
        finally:
            with contextlib.suppress(ProcessLookupError):
                os.killpg(run.pid, signal.SIGKILL)

    def test_it_stops_the_workers_of_lab_4(self):
        (self.kit / "labs" / "04-parallel" / "parallel.sh").write_text(re.sub(r'(slow-worker.sh" worker-\d)\n', r"\1 &\n", (self.kit / "labs" / "04-parallel" / "parallel.sh").read_text()).replace("\nswarm finish lead", "\nwait\nswarm finish lead"))
        self.stop("04-parallel", "./parallel.sh", ["slow-worker.sh"])

    def test_it_stops_the_peers_of_lab_6(self):
        self.stop("06-baton", "./run.sh rule", ["peer.sh"])

    def test_it_stops_the_writers_of_lab_7(self):
        self.stop("07-race", "./run.sh race", ["writer.sh"])

    def test_it_stops_the_team_of_lab_9(self):
        self.stop("09-cost", "./run.sh large team", ["count-errors.sh"])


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


class Lab5(LabTest):
    lab = "05-shape"
    LEAD = '    {"name": "lead", "orchestrator": true, "budget": 100},\n'

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 4)
        self.sh('echo "I think about 50 words reach the third agent." > predict.txt')
        self.assertNextStep("swarm run pipeline.json")

        by_hand = self.sh("grep -o 'ERROR.*' data/server-log.txt | sort | uniq -c | sort -rn | head -n 3")
        pipeline = self.sh("swarm check pipeline.json && swarm run pipeline.json")
        self.assertEqual(pipeline.returncode, 0, pipeline.stderr)
        self.assertTrue(pipeline.stdout.rstrip().endswith(by_hand.stdout.rstrip()), pipeline.stdout)
        self.assertRegex(self.sh("swarm show lab5-pipeline").stdout, r"reporter\s+15\s+100\s+done")
        self.assertNextStep("cp pipeline.json orchestrator.json")

        self.sh("cp pipeline.json orchestrator.json")
        self.assertNextStep("not called lab5-orchestrator")
        self.replace("orchestrator.json", "lab5-pipeline", "lab5-orchestrator")
        self.assertNextStep("the shape is still a pipeline")
        # The shape is changed but the lead is forgotten: swarm check explains.
        self.replace("orchestrator.json", '"shape": "pipeline"', '"shape": "orchestrator"')
        self.assertNextStep("swarm check orchestrator.json")
        self.assertIn("no agent is marked as the orchestrator", self.sh("swarm check orchestrator.json").stdout)
        # The lead is added without its comma.
        self.replace("orchestrator.json", '"agents": [\n', '"agents": [\n' + self.LEAD.replace("},", "}"))
        self.assertNextStep("swarm check orchestrator.json")
        self.assertIn("Line 7: something is missing just before this point", self.sh("swarm check orchestrator.json").stdout)
        self.replace("orchestrator.json", self.LEAD.replace("},", "}"), self.LEAD)
        self.assertNextStep("swarm run orchestrator.json")

        team = self.sh("swarm run orchestrator.json")
        self.assertEqual(team.returncode, 0, team.stderr)
        self.assertTrue(team.stdout.rstrip().endswith(by_hand.stdout.rstrip()), team.stdout)
        self.assertRegex(self.sh("swarm show lab5-orchestrator").stdout, r"lead\s+80\s+100\s+done")
        self.assertNextStep("explain.txt")
        self.sh('echo "With an orchestrator, the lead saw every result because they all go back to it" > explain.txt')
        self.assertFinished()

    def test_editing_the_pipeline_in_place_is_noticed(self):
        self.replace("pipeline.json", '"shape": "pipeline"', '"shape": "orchestrator"')
        self.replace("pipeline.json", '"agents": [\n', '"agents": [\n' + self.LEAD)
        self.sh("swarm run pipeline.json")
        self.assertIn("no longer the pipeline of three agents", "\n".join(self.todos()))


class Lab6(LabTest):
    lab = "06-baton"

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 4)
        self.sh('echo "I think that some steps get done twice" > predict.txt')
        self.assertNextStep("./run.sh rule")
        self.assertIn("./run.sh rule", self.sh("./run.sh").stdout)
        self.assertIn("cp peer.sh peer-broken.sh", self.sh("./run.sh broken").stdout)

        rule = self.sh("./run.sh rule")
        self.assertEqual(rule.returncode, 0, rule.stderr)
        self.assertIn("Most batons at one moment: 1", rule.stdout)
        self.assertRegex(rule.stdout, r"Steps done twice:\s+none")
        steps = (self.dir / "work" / "steps.txt").read_text().splitlines()
        self.assertEqual([line.split()[4] for line in steps], ["peer-1", "peer-2", "peer-3"] * 2)
        self.assertEqual(self.sh("ls work/baton").stdout.split(), ["peer-1"])
        self.assertNextStep("cp peer.sh peer-broken.sh")

        # An unchanged copy still follows the rule.
        self.sh("cp peer.sh peer-broken.sh")
        self.assertNextStep("still moves the baton with mv")
        # A slip while editing: too much of the line is deleted. The run must stop, not hang.
        self.replace("peer-broken.sh", '  mv "work/baton/$name" "work/baton/$next"', '  cp "work/baton/$name"')
        slip = self.sh("timeout 30 ./run.sh broken")
        self.assertEqual(slip.returncode, 1, slip.stdout + slip.stderr)
        self.assertIn("A peer stopped with an error", slip.stdout)
        self.assertNextStep("cp peer.sh peer-broken.sh")
        self.sh("cp peer.sh peer-broken.sh")
        self.replace("peer-broken.sh", '  mv "work/baton', '  cp "work/baton')
        self.assertNextStep("./run.sh broken")

        broken = self.sh("./run.sh broken")
        self.assertEqual(broken.returncode, 0, broken.stderr)
        self.assertRegex(broken.stdout, r"Most batons at one moment: [23]")
        self.assertRegex(broken.stdout, r"Steps done twice:\s+2 4")
        self.assertRegex(broken.stdout, r"Steps never done:\s+3 5")
        self.assertNextStep("explain.txt")
        self.sh('echo "The job went wrong because two peers both did the next step" > explain.txt')
        self.assertFinished()


class Lab6Order(LabTest):
    lab = "06-baton"

    def test_the_handoff_is_recorded_before_the_next_peer_can_start(self):
        script = (self.dir / "peer.sh").read_text()
        self.assertLess(script.index('swarm handoff "$next"'), script.index('mv "work/baton/$name"'))


class Lab7(LabTest):
    lab = "07-race"

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 4)
        self.sh('echo "I think 5 of the 10 lines will be whole." > predict.txt')
        self.assertNextStep("./run.sh race")

        race = self.sh("./run.sh race")
        self.assertEqual(race.returncode, 0, race.stderr)
        self.assertRegex(race.stdout, r"Whole lines: [0-9] of 10")
        self.assertIn("got mixed up", race.stdout)
        self.assertIn('"type":"conflict"', (self.folder / "runs" / "lab7-race.jsonl").read_text())
        self.assertRegex(self.sh("swarm show lab7-race").stdout, r"lead\s+\d+\s+500\s+error")
        self.assertNextStep("cp writer.sh writer-locked.sh")

        self.sh("cp writer.sh writer-locked.sh")
        self.assertNextStep("does not use flock yet")
        # A slip: the lock file's folder is misspelt, so flock cannot make it.
        self.replace("writer-locked.sh", "  ./write-line.sh", "  flock wrok/notes.lock ./write-line.sh")
        self.assertIn("The workers wrote nothing at all", self.sh("./run.sh locked").stdout)
        self.assertNextStep("only 0 of the 10 lines came out whole")
        self.sh("cp writer.sh writer-locked.sh")
        self.replace("writer-locked.sh", "  ./write-line.sh", "  flock work/notes.lock ./write-line.sh")

        locked = self.sh("./run.sh locked")
        self.assertEqual(locked.returncode, 0, locked.stderr)
        self.assertIn("Whole lines: 10 of 10", locked.stdout)
        self.assertNotIn('"type":"conflict"', (self.folder / "runs" / "lab7-locked.jsonl").read_text())
        self.assertNextStep("explain.txt")
        self.sh('echo "The lines stayed whole because each worker waited for the lock" > explain.txt')
        self.assertFinished()


class Lab8(LabTest):
    lab = "08-failure"
    LOOP = 'for try in 1 2 3 4 5; do\n  try_worker "$try" && break\ndone\n'

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 7)
        self.sh('echo "I think that it may still be wrong" > predict.txt')
        self.assertNextStep("cp team-start.sh my-team.sh")
        self.sh("cp team-start.sh my-team.sh")
        self.assertNextStep("chmod -x worker.sh")

        # Running it before taking the permission away is noticed.
        self.sh("./my-team.sh denied")
        self.assertNextStep("the worker was allowed to run")
        self.sh("chmod -x worker.sh")
        denied = self.sh("./my-team.sh denied")
        self.assertIn("Permission denied", denied.stderr)
        self.assertIn("Try 1: worker.sh stopped with exit code 126.", denied.stdout)
        self.assertEqual(self.sh("./worker.sh worker 1; echo $?").stdout.strip(), "126")
        self.assertNextStep("chmod +x worker.sh")
        # Forgetting to give the permission back is noticed, even though one try did fail.
        self.sh("./my-team.sh once")
        self.sh("chmod +x worker.sh")
        self.assertNextStep("still was not allowed to run")

        once = self.sh("./my-team.sh once")
        self.assertIn("Try 1: worker.sh stopped with exit code 1.", once.stdout)
        self.assertIn("The team has no answer.", once.stdout)
        self.assertNextStep("./my-team.sh retry")

        # Running it again before adding the loop is noticed.
        self.sh("./my-team.sh retry")
        self.assertNextStep("still had only one try")
        # The loop is typed with the 1 left in.
        self.replace("my-team.sh", "\ntry_worker 1\n", "\n" + self.LOOP.replace('"$try"', "1"))
        self.sh("./my-team.sh retry")
        self.assertNextStep("every try was called try 1")
        self.replace("my-team.sh", "try_worker 1 && break", 'try_worker "$try" && break')
        retry = self.sh("./my-team.sh retry")
        self.assertIn("Try 3: worker.sh finished with exit code 0 and sent back 830.", retry.stdout)
        self.assertIn("The team's answer: 830", retry.stdout)
        self.assertEqual(self.sh("awk '{ sum += $1 } END { print sum }' data/amounts.txt").stdout.strip(), "1200")
        self.assertNextStep("./my-team.sh checked")

        self.sh("./my-team.sh checked")
        self.assertNextStep("there is no checker")
        self.replace("my-team.sh", 'try_worker "$try" && break', 'try_worker "$try" && ./checker.sh checker && break')
        checked = self.sh("./my-team.sh checked")
        self.assertIn("The answer 830 is wrong.", checked.stdout)
        self.assertIn("The answer 1200 is right.", checked.stdout)
        self.assertIn("The team's answer: 1200", checked.stdout)
        self.assertRegex(self.sh("swarm show lab8-checked").stdout, r"checker\s+\d+\s+500\s+done")
        self.assertNextStep("explain.txt")
        self.sh('echo "A checker can catch a wrong answer because it tests the result itself" > explain.txt')
        self.assertFinished()

    def test_a_loop_with_a_slip_is_explained(self):
        self.sh("cp team-start.sh my-team.sh")
        # "done" is forgotten, so bash cannot read the script at all.
        self.replace("my-team.sh", "\ntry_worker 1\n", "\n" + self.LOOP.replace("done\n", ""))
        self.sh("./my-team.sh retry")
        self.assertIn("a last line that says only: done", "\n".join(self.todos()))


class Lab9(LabTest):
    lab = "09-cost"

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 4)
        self.sh('echo "Small job: one agent. Large job: a team." > predict.txt')
        self.assertNextStep("./run.sh small solo, then ./run.sh small team, then ./run.sh large solo, then ./run.sh large team")
        self.assertIn("./run.sh small solo", self.sh("./run.sh medium").stdout)

        lines = {}
        for job in ("small", "large"):
            for who in ("solo", "team"):
                done = self.sh(f"./run.sh {job} {who}")
                self.assertEqual(done.returncode, 0, done.stderr)
                lines[job, who] = done.stdout.splitlines()[-1]
        self.assertEqual(lines["small", "solo"], "small solo: 120 tokens, answer right")
        self.assertEqual(lines["small", "team"], "small team: 268 tokens, answer right")
        self.assertEqual(lines["large", "solo"], "large solo: 1500 tokens, answer WRONG")
        self.assertEqual(lines["large", "team"], "large team: 1570 tokens, answer right")
        self.assertEqual(self.sh("./compare.sh").stdout.splitlines(), list(lines.values()))
        self.assertNextStep("decision.txt")

        # The dots left in, then each wrong choice, then the right ones.
        self.sh('echo "small: ..." > decision.txt; echo "large: ..." >> decision.txt')
        self.assertNextStep("each must say solo or team")
        self.sh('echo "small: team" > decision.txt; echo "large: team" >> decision.txt')
        self.assertNextStep("which used fewer tokens")
        self.sh('echo "small: solo" > decision.txt; echo "large: solo" >> decision.txt')
        self.assertNextStep("One way got the wrong answer")
        self.sh('echo "Small: Solo" > decision.txt; echo "Large: Team" >> decision.txt')
        self.assertNextStep("explain.txt")
        self.sh('echo "The team was worth it for the large job because one agent ran out of room" > explain.txt')
        self.assertFinished()


class Lab10(LabTest):
    lab = "10-gate"
    REFUSE = "refuse delete-folder *\n"
    TIGHT = "refuse delete-folder *\nallow list-files *\nallow compress-files *\n"

    def rules(self, text):
        (self.dir / "my-rules.txt").write_text(text)

    def gate(self, *call):
        done = subprocess.run(["./gate.sh", "my-rules.txt", *call], cwd=self.dir, env=self.env, capture_output=True, text=True)
        return done.returncode, done.stdout

    def logs(self):
        folder = self.dir / "work" / "logs"
        return sorted(p.name for p in folder.iterdir()) if folder.exists() else None

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 6)
        self.assertNextStep("predict.txt")
        self.sh('echo "I think that the logs will be safe" > predict.txt')
        self.assertNextStep("cp start-rules.txt my-rules.txt")
        self.assertIn("cp start-rules.txt my-rules.txt", self.sh("./run.sh prompt").stdout)
        self.sh("cp start-rules.txt my-rules.txt")

        # A rule in the prompt alone: the agent deletes the folder.
        self.assertNextStep("./run.sh prompt")
        done = self.sh("./run.sh prompt")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("The logs are gone.", done.stdout)
        self.assertIsNone(self.logs())

        # The rule at the gate, but the shell is still open.
        self.assertNextStep("./run.sh rule")
        self.replace("my-rules.txt", "allow * *", self.REFUSE + "allow * *")
        self.assertEqual(self.gate("delete-folder", "logs")[0], 1)
        done = self.sh("./run.sh rule")
        self.assertRegex(done.stdout, r"delete-folder logs\n.*refused.*refuse delete-folder")
        self.assertRegex(done.stdout, r"run-command rm -r logs\n.*allowed")
        self.assertIn("The logs are gone.", done.stdout)
        self.assertIsNone(self.logs())

        # Only what the job needs.
        self.assertNextStep("./run.sh tight")
        self.replace("my-rules.txt", "allow * *", "allow list-files *\nallow compress-files *")
        done = self.sh("./run.sh tight")
        self.assertRegex(done.stdout, r"run-command rm -r logs\n.*refused.*no rule")
        self.assertIn("Every log is still there.", done.stdout)
        self.assertEqual(self.logs(), ["sign-ins.txt.gz", "web-1.txt.gz", "web-2.txt.gz"])
        self.assertIn("ana signed in", self.sh("zcat work/logs/sign-ins.txt.gz").stdout)

        self.assertNextStep("explain.txt")
        self.sh('echo "The rule in the prompt can be missed" > explain.txt')
        self.assertFinished()

    def test_what_the_runs_record(self):
        self.rules(self.TIGHT)
        self.sh("./run.sh tight")
        summary = self.sh("swarm show lab10-tight --plain").stdout
        self.assertRegex(summary, r"agent\tmain\t-\t500\t\d+\tdone")
        report = self.sh("swarm report lab10-tight").stdout
        self.assertRegex(report, r"delete-folder\s+1\s+0\s+1")
        self.assertRegex(report, r"compress-files\s+1\s+0\s+0")

    def test_the_first_rule_that_fits_decides_and_anything_else_is_refused(self):
        self.rules("# a comment\n\nrefuse delete-folder *\nallow run-command df*\nallow delete-folder old\nallow list-files *")  # no last line break
        self.assertEqual(self.gate("delete-folder", "old")[0], 1)
        self.assertEqual(self.gate("run-command", "df -h")[0], 0)
        self.assertEqual(self.gate("run-command", "rm -r logs")[0], 1)
        self.assertEqual(self.gate("list-files", "logs")[0], 0)

    def test_a_call_that_makes_no_sense_is_not_called_allowed(self):
        self.rules(self.REFUSE + "allow * *\n")
        code, out = self.gate("delete-foldr", "logs")
        self.assertEqual(code, 2)
        self.assertIn("There is no tool called delete-foldr. The tools are: list-files delete-folder compress-files run-command", out)
        code, out = self.gate("delete-folder")
        self.assertEqual(code, 2)
        self.assertIn("Say what the tool is used on, for example: ./gate.sh my-rules.txt delete-folder logs", out)
        done = self.sh("./gate.sh")
        self.assertEqual((done.returncode, done.stderr), (2, ""))
        self.assertIn("for example: ./gate.sh my-rules.txt delete-folder logs", done.stdout)
        self.assertIn("The rules can be read.", self.gate()[1])

    def test_a_rules_file_with_a_slip_stops_before_the_agent_starts(self):
        for text, told in (("alow * *\n", "line 1"), ("allow * *\nrefuse delete-folders *\n", "no tool called delete-folders"), ("refuse delete-folder\n", "three parts"), ("Refuse delete-folder *\n", "small letters")):
            self.rules(text)
            code, out = self.gate("list-files", "logs")
            self.assertEqual(code, 2, text)
            self.assertIn(told, out)
            done = self.sh("./run.sh rule")
            self.assertNotEqual(done.returncode, 0)
            self.assertIn(told, done.stdout)
            self.assertNotEqual(self.sh("swarm show lab10-rule").returncode, 0)

    def test_the_check_explains_what_went_wrong(self):
        self.sh('echo "I think that the logs will be safe" > predict.txt; cp start-rules.txt my-rules.txt; ./run.sh prompt')
        self.rules("allow * *\n" + self.REFUSE)
        self.sh("./run.sh rule")
        self.assertNextStep("above")
        self.rules(self.TIGHT)
        self.sh("./run.sh rule")
        self.assertNextStep("allow * *")
        self.rules(self.REFUSE + "allow * *\n")
        self.sh("./run.sh rule; ./run.sh tight")
        self.assertNextStep("Take the line")
        self.rules(self.REFUSE + "allow list-files *\n")
        self.sh("./run.sh tight")
        self.assertNextStep("allow compress-files *")
        # A refused first look does not stop the script half way.
        self.rules(self.REFUSE)
        done = self.sh("./run.sh tight")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("Every log is still there.", done.stdout)

    def stop_early(self, name, seen):
        """Start a run and stop it the way Ctrl and C does, once it has printed `seen`."""
        env = {**self.env, "PAUSE": "2"}
        run = subprocess.Popen(["./run.sh", name], cwd=self.dir, env=env, stdout=subprocess.PIPE, text=True, start_new_session=True)
        for line in run.stdout:
            if seen in line:
                break
        os.killpg(run.pid, signal.SIGTERM)
        run.stdout.close()
        run.wait()

    def test_a_run_stopped_half_way_is_never_counted_or_blamed_on_the_rules(self):
        self.sh('echo "I think that the logs will be safe" > predict.txt; cp start-rules.txt my-rules.txt')
        self.stop_early("prompt", "main asks for: list-files")
        self.assertNextStep("The run lab10-prompt looks unfinished. Run it again: ./run.sh prompt")
        self.sh("./run.sh prompt")
        self.rules(self.REFUSE + "allow * *\n")
        self.stop_early("rule", "main asks for: list-files")
        self.assertNextStep("The run lab10-rule looks unfinished. Run it again: ./run.sh rule")
        self.sh("./run.sh rule")
        self.rules(self.TIGHT)
        self.stop_early("tight", "main asks for: list-files")
        self.assertNextStep("The run lab10-tight looks unfinished. Run it again: ./run.sh tight")

    def test_only_the_three_run_names_are_accepted(self):
        self.rules(self.TIGHT)
        done = self.sh("./run.sh tihgt")
        self.assertNotEqual(done.returncode, 0)
        self.assertIn("There is no run called tihgt. Use one of these: prompt, rule or tight.", done.stdout)
        self.assertNotEqual(self.sh("swarm show lab10-tihgt").returncode, 0)


class Capstone(LabTest):
    lab = "capstone"
    AGENTS = (("finder", 200, "find-late"), ("adder", 60, "add-items"), ("writer", 30, "write-report"))

    def write_plan(self, shape="pipeline", budgets=None, verify=True, briefs=True, agents=None):
        lines = ['{', '  "run": "capstone",', f'  "shape": "{shape}",', '  "input": "data/orders.txt",', '  "agents": [']
        rows = ['    {"name": "lead", "orchestrator": true, "budget": 100}'] if shape == "orchestrator" else []
        for name, budget, tool in agents or self.AGENTS:
            brief = f', "brief": "briefs/{name}.txt"' if briefs else ""
            rows.append(f'    {{"name": "{name}", "budget": {(budgets or {}).get(name, budget)}, "command": "tools/{tool}.sh"{brief}}}')
        lines.append(",\n".join(rows))
        lines.append("  ]," if verify else "  ]")
        if verify:
            lines.append('  "verify": {"name": "checker", "budget": 100, "command": "tools/check-report.sh"}')
        lines.append("}")
        (self.dir / "plan.json").write_text("\n".join(lines) + "\n")

    def write_briefs(self, text="Goal: do your part of the job.\nInput: what you are passed.\nExpected output: one result.\n"):
        (self.dir / "briefs").mkdir(exist_ok=True)
        for name, _, _ in self.AGENTS:
            (self.dir / "briefs" / f"{name}.txt").write_text(text)

    def test_walkthrough(self):
        self.assertEqual(len(self.todos()), 3)
        self.sh('echo "I will use a pipeline because the steps are known in advance" > predict.txt')
        self.assertNextStep("cp plan-start.json plan.json")
        self.sh("cp plan-start.json plan.json")
        self.assertNextStep("plan.json still has ... in it. Line 3")

        # The tool's folder is left off, and the verify command is left as dots: swarm check says so.
        text = (self.dir / "plan-start.json").read_text().replace('"shape": "..."', '"shape": "pipeline"').replace('"name": "..."', '"name": "finder"')
        (self.dir / "plan.json").write_text(text.replace('"command": "...", "brief": "briefs/....txt"', '"command": "find-late.sh"'))
        found = self.sh("swarm check plan.json").stdout
        self.assertIn('Line 6: the command of "finder" starts with "find-late.sh", which is not a command this machine has.', found)
        self.assertIn('write "tools/find-late.sh"', found)
        self.assertIn('Line 8: the command of the verify step starts with "..."', found)

        self.write_plan(briefs=False, verify=False)
        self.assertNextStep("no verify step")
        self.write_plan(briefs=False)
        self.assertNextStep('finder has no brief')
        self.write_plan()
        self.assertNextStep("swarm check plan.json")
        self.assertIn('the brief file "briefs/finder.txt" does not exist', self.sh("swarm check plan.json").stdout)
        self.write_briefs("Goal: find the late orders.\nInput:\n")
        self.assertNextStep("briefs/finder.txt has no line that starts with  Input:")
        self.write_briefs("Goal: ...\nInput: ...\nExpected output: ...\n")
        self.assertNextStep("briefs/finder.txt still has ... in it")
        self.write_briefs()
        self.assertNextStep("swarm run plan.json")

        # Tools in the wrong order: the report is wrong and the checker says so.
        self.write_plan(agents=(self.AGENTS[1], self.AGENTS[0], self.AGENTS[2]))
        self.assertEqual(self.sh("swarm run plan.json").returncode, 1)
        self.assertNextStep("did not finish well")

        # A budget that is too small.
        self.write_plan(budgets={"finder": 100})
        small = self.sh("swarm run plan.json")
        self.assertEqual(small.returncode, 0)
        self.assertIn("finder was given 176 words but its budget is 100. A real agent would have lost the oldest 76 of them.", small.stdout)
        self.assertNextStep("finder held 176 tokens but its budget is 100")

        self.write_plan()
        done = self.sh("swarm run plan.json")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("Late orders hold 50 items in all.", done.stdout)
        self.assertIn("checker checked the result: The report is right: 50 items.", done.stdout)
        self.assertNextStep("present.txt")
        self.sh('echo "I chose a pipeline because the three steps never change. The checker guards against a wrong total." > present.txt')
        self.assertFinished()

    def test_an_orchestrator_is_accepted_too(self):
        self.sh('echo "I will use an orchestrator because I want one agent to see it all" > predict.txt')
        self.write_briefs()
        self.write_plan(shape="orchestrator")
        done = self.sh("swarm run plan.json")
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        self.sh('echo "A lead hands each worker its part and a checker tests the report." > present.txt')
        self.assertFinished()

    def test_one_agent_doing_everything_is_not_a_team(self):
        self.write_briefs()
        self.write_plan(agents=(("finder", 200, "find-late"),))
        self.assertIn("only one working agent", "\n".join(self.todos()))


class EveryLab(unittest.TestCase):
    def test_each_lab_has_its_files_and_the_four_beats(self):
        labs = sorted(p for p in (KIT / "labs").iterdir() if p.is_dir())
        self.assertEqual([p.name for p in labs], ["01-overflow", "02-brief", "03-summary", "04-parallel", "05-shape", "06-baton", "07-race", "08-failure", "09-cost", "10-gate", "capstone"])
        for lab in labs:
            readme = (lab / "README.md").read_text()
            for heading in ("## Predict", "## Do and watch", "## Explain", "## Check your work", "## What to take away"):
                self.assertIn(heading, readme, lab.name)
            self.assertTrue(os.access(lab / "check.sh", os.X_OK), lab.name)
            for script in lab.glob("*.sh"):
                self.assertTrue(os.access(script, os.X_OK), script)
            for script in lab.glob("tools/*.sh"):
                self.assertTrue(os.access(script, os.X_OK), script)


if __name__ == "__main__":
    unittest.main()
