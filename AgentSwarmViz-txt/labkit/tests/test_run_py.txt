import json
import os
import unittest

from .helpers import RunsFolderTest

from swarmkit import run, runs
from swarmkit.plan import check_plan

LOG = "10:01 INFO started\n10:02 ERROR timeout\n10:03 ERROR disk full\n10:04 INFO ok\n10:05 ERROR timeout\n"


class PlanFolder(RunsFolderTest):
    def setUp(self):
        super().setUp()
        os.environ["PAUSE"] = "0"
        self.addCleanup(os.environ.pop, "PAUSE", None)
        (self.folder / "log.txt").write_text(LOG)
        (self.folder / "brief.txt").write_text("Goal: count the lines.\n")
        self.said = []

    def plan(self, **changes):
        plan = {
            "run": "p",
            "shape": "pipeline",
            "input": "log.txt",
            "agents": [
                {"name": "finder", "budget": 100, "command": "grep ERROR"},
                {"name": "counter", "budget": 50, "command": "wc -l"},
            ],
        }
        plan.update(changes)
        path = self.folder / "plan.json"
        path.write_text(json.dumps(plan, indent=2))
        return path

    def go(self, path):
        return run.execute(path, self.said.append)

    def kinds(self, name="p"):
        return [(e["type"], e.get("agent") or e.get("to")) for e in runs.read_events(name)]

    def held(self, name="p"):
        return {a["name"]: a["held"] for a in runs.summarise(name)["agents"]}


class RunPlanTest(PlanFolder):
    def test_a_pipeline_passes_each_result_to_the_next_agent(self):
        self.assertEqual(self.go(self.plan()), 0)
        self.assertEqual((self.folder / "work" / "p.txt").read_text().strip(), "3")
        # The finder saw the whole log; the counter saw only what the finder passed on.
        self.assertEqual(self.held(), {"finder": 16, "counter": 10})
        events = runs.read_events("p")
        self.assertEqual([e["type"] for e in events if e["type"] in ("message_sent", "brief_sent", "result_returned")], ["result_returned"])
        self.assertEqual({a["status"] for a in runs.summarise("p")["agents"]}, {"done"})
        self.assertIn("finder read log.txt (16 words) and produced 10 words.", self.said)

    def test_an_orchestrator_sees_every_result(self):
        path = self.plan(shape="orchestrator", agents=[
            {"name": "lead", "orchestrator": True, "budget": 100},
            {"name": "finder", "budget": 100, "command": "grep ERROR", "brief": "brief.txt"},
            {"name": "counter", "budget": 50, "command": "wc -l"},
        ])
        self.assertEqual(self.go(path), 0)
        self.assertEqual((self.folder / "work" / "p.txt").read_text().strip(), "3")
        # finder: its brief (4) and the log (16). counter: the usual brief (11) with the finder's result (10).
        # lead: both results (10 and 1).
        self.assertEqual(self.held(), {"lead": 11, "finder": 20, "counter": 21})
        spawned = {e["agent"]: e.get("parent") for e in runs.read_events("p") if e["type"] == "agent_spawned"}
        self.assertEqual(spawned, {"lead": None, "finder": "lead", "counter": "lead"})

    def test_a_command_that_fails_stops_the_run_and_says_why(self):
        path = self.plan(agents=[{"name": "finder", "budget": 100, "command": "grep NOTHING"}, {"name": "counter", "budget": 50, "command": "wc -l"}])
        self.assertEqual(self.go(path), 1)
        self.assertIn(("failure", "finder"), self.kinds())
        self.assertTrue(any("exit code 1" in line and "grep NOTHING" in line for line in self.said), self.said)
        self.assertEqual(runs.summarise("p")["agents"][0]["status"], "error")

    def test_a_verify_step_passes_or_fails_the_run(self):
        good = {"name": "checker", "budget": 50, "command": "grep -q 3"}
        self.assertEqual(self.go(self.plan(verify=good)), 0)
        self.assertEqual(self.kinds()[-2:], [("agent_finished", "checker"), ("agent_finished", "counter")])
        self.assertEqual(self.held()["checker"], 1)

        bad = {"name": "checker", "budget": 50, "command": "echo expected 4; exit 1"}
        self.assertEqual(self.go(self.plan(verify=bad)), 1)
        self.assertIn(("failure", "checker"), self.kinds())
        self.assertIn("checker checked the result: expected 4", self.said)

        lead = [{"name": "lead", "orchestrator": True, "budget": 100}] + json.loads(self.plan().read_text())["agents"]
        self.assertEqual(self.go(self.plan(shape="orchestrator", agents=lead, verify=bad)), 1)
        statuses = {a["name"]: a["status"] for a in runs.summarise("p")["agents"]}
        self.assertEqual(statuses, {"lead": "error", "finder": "done", "counter": "done", "checker": "error"})
        self.assertEqual(self.held()["lead"], 10 + 1 + 2)

    def test_a_plan_with_problems_or_no_shape_is_not_run(self):
        path = self.plan(shape="pipline")
        with self.assertRaisesRegex(runs.SwarmError, "swarm check"):
            self.go(path)
        plan = json.loads(self.plan().read_text())
        del plan["shape"], plan["input"]
        path.write_text(json.dumps(plan))
        with self.assertRaisesRegex(runs.SwarmError, "has no shape"):
            self.go(path)
        self.assertEqual(runs.list_runs(), [])


class ShapeRulesTest(PlanFolder):
    def problems(self, **changes):
        return check_plan(self.plan(**changes))[0]

    def assertProblem(self, text, **changes):
        problems = self.problems(**changes)
        self.assertTrue(any(text in p for p in problems), problems)
        for p in problems:
            self.assertRegex(p, r"^Line \d+: .+ Fix: .+")

    def test_good_plans_are_summarised(self):
        self.assertEqual(check_plan(self.plan()), ([], "a pipeline of 2 agents"))
        lead = [{"name": "lead", "orchestrator": True, "budget": 100}, {"name": "w", "budget": 5, "command": "cat", "parent": "lead"}]
        verify = {"name": "checker", "budget": 50, "command": "true"}
        self.assertEqual(check_plan(self.plan(shape="orchestrator", agents=lead, verify=verify)), ([], "an orchestrator with 1 worker, then a verify step"))

    def test_shape_mistakes_name_the_line_and_the_fix(self):
        worker = {"name": "w", "budget": 5, "command": "cat"}
        lead = {"name": "lead", "orchestrator": True, "budget": 100}
        self.assertProblem('did you mean "pipeline"?', shape="pipline")
        self.assertProblem("not one this kit knows", shape=3)
        self.assertProblem("a pipeline has no orchestrator", agents=[lead, worker])
        self.assertProblem("no agent has a parent", agents=[worker, {**worker, "name": "x", "parent": "w"}])
        self.assertProblem("no agent is marked as the orchestrator", shape="orchestrator")
        self.assertProblem("must be the first agent", shape="orchestrator", agents=[worker, lead])
        self.assertProblem("only one agent can be the orchestrator", shape="orchestrator", agents=[lead, {**lead, "name": "lead-2"}, worker])
        self.assertProblem("so it has no command", shape="orchestrator", agents=[{**lead, "command": "cat"}, worker])
        self.assertProblem("is started by the orchestrator", shape="orchestrator", agents=[lead, worker, {**worker, "name": "x", "parent": "w"}])
        self.assertProblem("no agent that does any work", shape="orchestrator", agents=[lead])
        self.assertProblem("has no command", agents=[{"name": "w", "budget": 5}])
        self.assertProblem("must be a shell command", agents=[{"name": "w", "budget": 5, "command": ""}])
        self.assertProblem('the input file "nope.txt" does not exist', input="nope.txt")
        self.assertProblem('starts with "grpe", which is not a command this machine has', agents=[{"name": "w", "budget": 5, "command": "grpe ERROR | wc -l"}])
        self.assertProblem('starts with "tools/x.sh", but there is no such file', agents=[{"name": "w", "budget": 5, "command": "tools/x.sh"}])
        (self.folder / "tool.sh").write_text("cat\n")
        self.assertProblem('"./tool.sh" exists but may not be run', agents=[{"name": "w", "budget": 5, "command": "./tool.sh"}])

    def test_a_shape_needs_an_input_and_a_run_name(self):
        plan = json.loads(self.plan().read_text())
        del plan["input"], plan["run"]
        path = self.folder / "plan.json"
        path.write_text(json.dumps(plan, indent=2))
        problems = check_plan(path)[0]
        self.assertTrue(any("needs an input file" in p for p in problems), problems)
        self.assertTrue(any("needs a run name" in p for p in problems), problems)

    def test_verify_mistakes_name_the_line_and_the_fix(self):
        self.assertProblem("must be a group in curly brackets", verify="checker")
        self.assertProblem("the verify step has no name", verify={"budget": 5, "command": "true"})
        self.assertProblem("is already used", verify={"name": "finder", "budget": 5, "command": "true"})
        self.assertProblem("the verify step has no budget", verify={"name": "c", "command": "true"})
        self.assertProblem("the verify step has no command", verify={"name": "c", "budget": 5})
        self.assertProblem('did you mean "command"?', verify={"name": "c", "budget": 5, "comand": "true"})


if __name__ == "__main__":
    unittest.main()
