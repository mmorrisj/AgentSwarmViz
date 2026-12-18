"""The lab notebooks: each is up to date with its source, and its code runs with the standard library alone."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

KIT = Path(__file__).resolve().parent.parent
NOTEBOOKS = KIT / "notebooks"


def run_cells(notebook: Path, runs_dir: str, changes=()) -> str:
    """Run a notebook's code cells in order in a fresh Python, as Jupyter would, and return what they print.

    `changes` are (old, new) pairs: text to replace in the code first, as a learner would edit a cell.
    """
    code = "\n\n".join("".join(cell["source"]) for cell in json.loads(notebook.read_text())["cells"] if cell["cell_type"] == "code")
    for old, new in changes:
        assert old in code, old
        code = code.replace(old, new)
    # No pauses for the viewer, and short "slow work", so the tests are quick.
    env = dict(os.environ, SWARM_RUNS=runs_dir, SWARM_PORT="1", PYTHONPATH=str(NOTEBOOKS), PAUSE="0", WORK_SECONDS="0.3")
    done = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, env=env, cwd=NOTEBOOKS)
    if done.returncode != 0:
        raise AssertionError(done.stderr)
    return done.stdout


class NotebooksTest(unittest.TestCase):
    def test_every_notebook_matches_its_source(self):
        done = subprocess.run([sys.executable, str(KIT / "tools" / "make_notebooks.py"), "--check"], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stdout)

    def test_every_source_has_a_notebook(self):
        self.assertEqual(
            sorted(p.stem.replace("_", "-") for p in (NOTEBOOKS / "src").glob("*.py")),
            sorted(p.stem for p in NOTEBOOKS.glob("*.ipynb")),
        )

    def test_lab_1_gives_the_same_numbers_as_the_shell_lab(self):
        with tempfile.TemporaryDirectory() as runs_dir:
            out = run_cells(NOTEBOOKS / "01-overflow.ipynb", runs_dir)
            self.assertRegex(out, r"solo\s+1500\s+1000\s+error\s+OVER BUDGET by 500")
            self.assertIn("solo's answer:   4 errors", out)
            self.assertIn("The team's answer: 7 errors", out)
            self.assertRegex(out, r"lead\s+5\s+1000\s+done")
            # With no viewer running, the notebook says how to start one and carries on.
            self.assertIn("swarm serve", out)
            self.assertEqual(sorted(p.name for p in Path(runs_dir).glob("*.jsonl")), ["nb1-solo.jsonl", "nb1-team.jsonl"])

    def notebook(self, name, *changes):
        with tempfile.TemporaryDirectory() as runs_dir:
            out = run_cells(NOTEBOOKS / f"{name}.ipynb", runs_dir, changes)
            # Every run the notebook made can be read back, as the viewer will.
            for path in Path(runs_dir).glob("*.jsonl"):
                for line in path.read_text().splitlines():
                    json.loads(line)
            return out

    def test_lab_2_the_vague_brief_makes_the_worker_guess_and_the_full_one_does_not(self):
        vague, mine = self.notebook("02-brief").split("Exactly what")[0].rsplit("worker: I am counting the words", 1)
        self.assertEqual(vague.count("guessing"), 2)
        self.assertIn("not what the lead needed", vague)
        self.assertIn("The worker's answer:  85", mine)

    def test_lab_3_the_full_report_overflows_the_lead_and_the_summary_does_not(self):
        out = self.notebook("03-summary")
        self.assertRegex(out, r"lead\s+8018\s+1000\s+error\s+OVER BUDGET by 7018")
        self.assertRegex(out, r"lead\s+13\s+1000\s+done")

    def test_lab_4_parallel_takes_about_as_long_as_one_worker(self):
        out = self.notebook("04-parallel")
        serial = float(out.split("In serial: ")[1].split()[0])
        parallel = float(out.split("In parallel: ")[1].split()[0])
        self.assertGreaterEqual(serial, 0.85)
        self.assertLess(parallel, serial * 0.7)

    def test_lab_5_the_same_numbers_as_the_plan_files(self):
        out = self.notebook("05-shape")
        self.assertIn("finder read the input (491 words) and produced 54 words.", out)
        self.assertIn("reporter was passed 15 words by counter and produced 11 words.", out)
        self.assertRegex(out, r"lead\s+80\s+100\s+done")

    def test_lab_6_moving_the_baton_works_and_copying_it_does_not(self):
        rule, broken = self.notebook("06-baton").split("Steps never done:")[:2]
        self.assertIn("Most batons at one moment: 1", rule)
        self.assertIn("Steps done twice: none", rule)
        self.assertNotIn("Most batons at one moment: 1", broken)
        self.assertNotIn("Steps done twice: none", broken)

    def test_lab_7_the_race_garbles_lines_and_the_lock_keeps_them_whole(self):
        out = self.notebook("07-race")
        self.assertRegex(out, r"Whole lines: [0-9] of 10")
        self.assertIn("Whole lines: 10 of 10", out)

    def test_lab_8_only_the_checker_gets_the_right_answer(self):
        out = self.notebook("08-failure")
        self.assertIn("The team's answer: None", out)
        self.assertIn("The team's answer: 830   The right answer: 1200", out)
        self.assertIn("The answer 830 is wrong.", out)
        self.assertIn("The answer 1200 is right.\nThe team's answer: 1200", out)

    def test_lab_9_the_same_costs_as_the_shell_lab(self):
        out = self.notebook("09-cost")
        for line in ("small solo: 120 tokens, answer right", "small team: 268 tokens, answer right",
                     "large solo: 1500 tokens, answer WRONG", "large team: 1570 tokens, answer right"):
            self.assertIn(line, out)

    def test_capstone_the_starting_team_fails_its_check(self):
        out = self.notebook("10-capstone")
        self.assertIn("The report is wrong. It should say 50 items.", out)

    MISSING = '    Stage("reporter", 50,'
    ADDER = '    Stage("adder", 50, add_items, "Goal: add up the items. Input: the late orders. Expected output: one number."),\n'

    def test_capstone_adding_the_missing_agent_passes_the_check(self):
        out = self.notebook("10-capstone", (self.MISSING, self.ADDER + self.MISSING))
        self.assertIn("The report is right: 50 items.", out)
        self.assertIn("The report: Late orders hold 50 items in all.", out)

    def test_capstone_works_as_an_orchestrator_too(self):
        out = self.notebook(
            "10-capstone",
            (self.MISSING, self.ADDER + self.MISSING),
            ('run_pipeline("nb-capstone", ORDERS, MY_TEAM, CHECKER)', 'run_orchestrator("nb-capstone", ORDERS, 100, MY_TEAM, CHECKER)'),
        )
        self.assertIn("The report is right: 50 items.", out)
        self.assertRegex(out, r"lead\s+\d+\s+100\s+done")


if __name__ == "__main__":
    unittest.main()
