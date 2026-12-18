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


def run_cells(notebook: Path, runs_dir: str) -> str:
    """Run a notebook's code cells in order in a fresh Python, as Jupyter would, and return what they print."""
    code = "\n\n".join("".join(cell["source"]) for cell in json.loads(notebook.read_text())["cells"] if cell["cell_type"] == "code")
    env = dict(os.environ, SWARM_RUNS=runs_dir, SWARM_PORT="1", PYTHONPATH=str(NOTEBOOKS))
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


if __name__ == "__main__":
    unittest.main()
