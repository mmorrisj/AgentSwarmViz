import http.client
import json
import shutil
import tempfile
import threading
import unittest
from pathlib import Path

from .helpers import RunsFolderTest

from swarmkit import report, runs, server


class ServerTest(RunsFolderTest):
    def setUp(self):
        super().setUp()
        self.site = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.site, True)
        (self.site / "index.html").write_text("<h1>viewer</h1>")
        self.server = server.make_server(0, site=self.site)
        self.port = self.server.server_address[1]
        thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(self._stop)

    def _stop(self):
        self.server.stopping = True
        self.server.shutdown()
        self.server.server_close()

    def get(self, path):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        self.addCleanup(connection.close)
        connection.request("GET", path)
        return connection.getresponse()

    def events(self, response, count):
        """Read `count` messages from an open stream, skipping keep-alive lines."""
        found = []
        kind = "message"
        while len(found) < count:
            line = response.readline().decode().rstrip("\n")
            if line.startswith("event: "):
                kind = line[7:]
            elif line.startswith("data: "):
                found.append((kind, json.loads(line[6:])))
                kind = "message"
        return found

    def test_it_listens_on_this_machine_only_by_default(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")
        other = server.make_server(0, all_interfaces=True, site=self.site)
        self.addCleanup(other.server_close)
        self.assertEqual(other.server_address[0], "0.0.0.0")

    def test_it_serves_the_viewer(self):
        response = self.get("/")
        self.assertEqual(response.status, 200)
        self.assertIn(b"viewer", response.read())

    def test_it_does_not_serve_files_outside_the_viewer(self):
        self.assertEqual(self.get("/../../etc/passwd").status, 404)
        self.assertEqual(self.get("/api/runs/..%2f..%2fetc/events").status, 404)
        self.assertEqual(self.get("/api/other").status, 404)

    def test_it_lists_runs(self):
        self.assertEqual(json.loads(self.get("/api/runs").read()), [])
        runs.new_run("one")
        runs.spawn("one", "lead", None, True, 100)
        listed = json.loads(self.get("/api/runs").read())
        self.assertEqual([(r["name"], r["events"], r["current"]) for r in listed], [("one", 1, True)])

    def test_a_name_no_run_could_have_is_not_found(self):
        response = self.get("/api/runs/bad name!/events".replace(" ", "%20"))
        self.assertEqual(response.status, 404)
        self.assertIn("no run called", json.loads(response.read())["problem"])

    def test_it_gives_the_same_report_as_the_command(self):
        runs.new_run("one")
        runs.spawn("one", "lead", None, True, 100)
        runs.tool("one", "lead", "Bash")
        for name in ("one", "current"):
            response = self.get(f"/api/runs/{name}/report")
            self.assertEqual(response.status, 200)
            self.assertEqual(json.loads(response.read()), json.loads(json.dumps(report.measure(runs.read_events("one")))))

    def test_a_run_that_does_not_exist_has_no_report(self):
        for name in ("nope", "current", "bad%20name!", "..%2f..%2fetc"):
            self.assertEqual(self.get(f"/api/runs/{name}/report").status, 404, name)

    def test_a_run_that_does_not_exist_yet_is_waited_for(self):
        response = self.get("/api/runs/later/events")
        self.assertEqual(response.getheader("Content-Type"), "text/event-stream")
        runs.new_run("later")
        runs.spawn("later", "lead", None, True, 100)
        self.assertEqual(self.events(response, 1)[0][1]["agent"], "lead")

    def test_it_streams_old_events_then_new_ones_as_they_happen(self):
        runs.new_run("live")
        runs.spawn("live", "lead", None, True, 100)
        response = self.get("/api/runs/live/events")
        self.assertEqual(response.getheader("Content-Type"), "text/event-stream")
        self.assertEqual(self.events(response, 1)[0][1]["agent"], "lead")
        runs.spawn("live", "w1", "lead", False, 100)
        runs.brief("live", "w1", "hello there")
        later = self.events(response, 2)
        self.assertEqual([e["type"] for _, e in later], ["agent_spawned", "brief_sent"])

    def test_starting_the_run_again_tells_the_browser_to_clear(self):
        runs.new_run("again")
        runs.spawn("again", "lead", None, True, 100)
        response = self.get("/api/runs/again/events")
        self.events(response, 1)
        runs.new_run("again", replace=True)
        runs.spawn("again", "boss", None, True, 100)
        kind, _ = self.events(response, 1)[0]
        self.assertEqual(kind, "reset")
        self.assertEqual(self.events(response, 1)[0][1]["agent"], "boss")

    def test_current_follows_whichever_run_was_started_last(self):
        response = self.get("/api/runs/current/events")  # open before any run exists
        self.assertEqual(response.status, 200)
        runs.new_run("first")
        runs.spawn("first", "a", None, False, 100)
        self.assertEqual(self.events(response, 1)[0][1]["agent"], "a")
        runs.new_run("second")
        runs.spawn("second", "b", None, False, 100)
        got = self.events(response, 2)
        self.assertEqual(got[0][0], "reset")
        self.assertEqual(got[1][1]["agent"], "b")

    def test_a_half_written_line_waits_until_it_is_whole(self):
        runs.new_run("half")
        with open(runs.run_path("half"), "a") as handle:
            handle.write('{"ts":1,"type":"agent_spawned",')
            handle.flush()
            response = self.get("/api/runs/half/events")
            handle.write('"agent":"lead","budget":5}\n')
        self.assertEqual(self.events(response, 1)[0][1]["agent"], "lead")


if __name__ == "__main__":
    unittest.main()
