import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path

from .helpers import KIT

from swarmkit.plan import check_plan

GOOD = """{
  "run": "demo",
  "agents": [
    {"name": "lead", "orchestrator": true, "budget": 300},
    {
      "name": "worker-1",
      "parent": "lead",
      "budget": 5,
      "brief": "brief.txt"
    }
  ]
}
"""


class PlanTest(unittest.TestCase):
    def setUp(self):
        self.folder = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.folder, True)
        (self.folder / "brief.txt").write_text("count the lines please")

    def check(self, text):
        path = self.folder / "plan.json"
        path.write_text(text)
        return check_plan(path)

    def problems(self, text):
        return self.check(text)[0]

    def test_a_plan_that_ends_too_early_or_misspells_true_is_explained(self):
        cut = GOOD.rstrip()[:-1]
        self.assertRegex(self.problems(cut)[0], r"^Line 11: the plan ends too early, so a closing bracket is missing\.")
        self.assertIn("true and false are written in small letters", self.problems(GOOD.replace("true", "True"))[0])

    def test_a_good_plan_has_no_problems(self):
        problems, summary = self.check(GOOD)
        self.assertEqual(problems, [])
        self.assertEqual(summary, "2 agents, 1 of them an orchestrator")

    def test_the_sample_plan_is_good(self):
        self.assertEqual(check_plan(KIT / "sample" / "plan.json")[0], [])

    def test_every_problem_names_a_line_and_a_fix(self):
        bad = GOOD.replace('"budget": 5', '"budget": "5"').replace('"parent": "lead"', '"parent": "led"').replace('"run": "demo"', '"run": "my demo"')
        problems = self.problems(bad)
        self.assertEqual(len(problems), 3)
        for problem in problems:
            self.assertRegex(problem, r"^Line \d+: .+ Fix: .+")

    def test_problems_point_at_the_right_line(self):
        self.assertTrue(self.problems(GOOD.replace('"parent": "lead"', '"parent": "led"'))[0].startswith("Line 7:"))
        self.assertTrue(self.problems(GOOD.replace('"budget": 5', '"budget": -1'))[0].startswith("Line 8:"))
        self.assertTrue(self.problems(GOOD.replace('"brief.txt"', '"missing.txt"'))[0].startswith("Line 9:"))
        self.assertTrue(self.problems(GOOD.replace('"name": "worker-1"', '"name": "lead"'))[0].startswith("Line 6:"))

    def test_a_missing_comma_is_explained(self):
        problems = self.problems(GOOD.replace('"budget": 300},', '"budget": 300}'))
        self.assertEqual(len(problems), 1)
        self.assertTrue(problems[0].startswith("Line 5:"))
        self.assertIn("comma", problems[0])

    def test_a_quote_mistake_is_not_called_a_missing_comma(self):
        for old, new in (('"name": "lead"', '"name": "lead'), ('"parent": "lead"', '"parent": ""lead"')):
            self.assertIn(old, GOOD)
            problems = self.problems(GOOD.replace(old, new, 1))
            self.assertEqual(len(problems), 1)
            self.assertIn("double quote", problems[0])
            self.assertNotIn("line above", problems[0])

    def test_a_list_that_is_never_closed_is_explained(self):
        longer = GOOD.replace("  ]\n", '  ],\n  "verify": {"name": "checker", "budget": 5, "command": "true"}\n')
        self.assertEqual(self.problems(longer), [])
        for left in ("  ,", " "):
            text = re.sub(r"\n\s*\],", "\n" + left, longer)
            problems = self.problems(text)
            self.assertEqual(len(problems), 1)
            self.assertIn("The list above was never closed", problems[0])
            self.assertIn("]", problems[0])

    def test_an_extra_comma_is_explained(self):
        problems = self.problems(GOOD.replace('"brief": "brief.txt"', '"brief": "brief.txt",'))
        self.assertIn("extra comma", problems[0])

    def test_a_misspelt_key_gets_a_suggestion(self):
        problems = self.problems(GOOD.replace('"budget": 5', '"budjet": 5'))
        self.assertTrue(any('did you mean "budget"?' in p for p in problems))

    def test_a_brief_longer_than_the_budget_is_caught(self):
        problems = self.problems(GOOD.replace('"budget": 5', '"budget": 3'))
        self.assertEqual(len(problems), 1)
        self.assertIn("4 words", problems[0])
        self.assertIn("budget of 3", problems[0])

    def test_a_parent_must_be_listed_first(self):
        plan = {"agents": [{"name": "w", "parent": "lead", "budget": 5}, {"name": "lead", "budget": 5}]}
        self.assertIn("list the parent before", self.problems(json.dumps(plan))[0])

    def test_odd_shapes_do_not_crash(self):
        for text in ("[]", '"hello"', "{}", '{"agents": []}', '{"agents": [1, "x", null]}', '{"agents": {"name": "a"}}', '{"agents": [{"name": 5, "budget": true, "parent": 1, "brief": 2, "orchestrator": 3}]}', ""):
            problems = self.problems(text)
            self.assertTrue(problems, text)
            for problem in problems:
                self.assertRegex(problem, r"^Line \d+: ", text)

    def test_text_with_brackets_and_escapes_keeps_line_numbers_right(self):
        text = '{\n  "agents": [\n    {"name": "a", "budget": 9, "brief": "odd \\" } ] , name.txt"},\n    {"name": "a", "budget": 9}\n  ]\n}'
        problems = self.problems(text)
        self.assertTrue(problems[0].startswith("Line 3:"))
        self.assertTrue(problems[1].startswith("Line 4:"))

    def test_a_missing_file_is_explained(self):
        problems, _ = check_plan(self.folder / "nowhere.json")
        self.assertIn("could not be opened", problems[0])


if __name__ == "__main__":
    unittest.main()
