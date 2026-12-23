"""`swarm serve`: the viewer's static files, the list of runs, a report on a run, and a live stream of one run.

The live stream uses server-sent events: the browser keeps one request open
and the server writes a line to it whenever the run file grows.
"""

import json
import os
import socket
import time
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Optional
from urllib.parse import urlsplit

from . import report, runs

POLL_SECONDS = 0.2
KEEP_ALIVE_SECONDS = 15
CURRENT = "current"


def _resolve(name: str) -> Optional[Path]:
    """The file a run name means right now. 'current' follows the last run started."""
    if name == CURRENT:
        pointer = runs.runs_dir() / "current"
        name = pointer.read_text().strip() if pointer.exists() else ""
    if not runs.NAME.match(name):
        return None
    return runs.run_path(name)


class Handler(SimpleHTTPRequestHandler):
    server_version = "swarm"

    def log_message(self, format, *args):  # noqa: A002 - the name comes from the standard library
        pass  # Keep the learner's terminal quiet.

    def do_GET(self):
        path = urlsplit(self.path).path
        parts = [p for p in path.split("/") if p]
        if parts == ["api", "runs"]:
            return self._json(runs.list_runs())
        if len(parts) == 4 and parts[:2] == ["api", "runs"] and parts[3] == "events":
            return self._stream(parts[2])
        if len(parts) == 4 and parts[:2] == ["api", "runs"] and parts[3] == "report":
            return self._report(parts[2])
        if parts[:1] == ["api"]:
            return self._json({"problem": "There is nothing at this address."}, HTTPStatus.NOT_FOUND)
        return super().do_GET()

    def _json(self, body, status=HTTPStatus.OK):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _report(self, name: str):
        """What `swarm report` prints, as numbers, for the viewer's report."""
        path = _resolve(name)
        if path is None or not path.is_file():
            return self._json({"problem": f"There is no run called '{name}'."}, HTTPStatus.NOT_FOUND)
        return self._json(report.measure(runs.read_events(path.stem)))

    def _stream(self, name: str):
        # A run that does not exist yet is waited for, so a page can be opened before the run starts
        # (as when watching a Claude Code session live). A name no run could have is refused.
        if name != CURRENT and not runs.NAME.match(name):
            return self._json({"problem": f"There is no run called '{name}'."}, HTTPStatus.NOT_FOUND)
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

        watching: Optional[tuple] = None  # (path, inode) of the file being followed
        offset = 0
        pending = b""
        quiet_since = time.monotonic()
        try:
            while not self.server.stopping:  # type: ignore[attr-defined]
                path = _resolve(name)
                try:
                    stat = os.stat(path) if path else None
                except OSError:
                    stat = None
                identity = (str(path), stat.st_ino) if stat else None
                # A different file, or the same one started again: tell the browser to clear the scene.
                if identity != watching or (stat and stat.st_size < offset):
                    if watching is not None:
                        self._send("event: reset\ndata: {}\n\n")
                    watching, offset, pending = identity, 0, b""
                if stat and stat.st_size > offset:
                    with open(path, "rb") as handle:
                        handle.seek(offset)
                        chunk = handle.read()
                    offset += len(chunk)
                    *lines, pending = (pending + chunk).split(b"\n")  # keep a half-written line for next time
                    for line in lines:
                        if line.strip():
                            self._send("data: " + line.decode("utf-8", "replace") + "\n\n")
                    quiet_since = time.monotonic()
                elif time.monotonic() - quiet_since > KEEP_ALIVE_SECONDS:
                    self._send(": still here\n\n")  # also notices a browser tab that has closed
                    quiet_since = time.monotonic()
                time.sleep(POLL_SECONDS)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _send(self, text: str):
        self.wfile.write(text.encode())
        self.wfile.flush()


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    stopping = False


def site_dir() -> Path:
    return Path(os.environ.get("SWARM_SITE") or Path(os.environ.get("SWARM_KIT", ".")) / "site")


def make_server(port: int, all_interfaces: bool = False, site: Optional[Path] = None) -> Server:
    """Listens on this machine only unless all_interfaces is set."""
    host = "0.0.0.0" if all_interfaces else "127.0.0.1"
    handler = partial(Handler, directory=str(site or site_dir()))
    return Server((host, port), handler)


def serve(port: int, all_interfaces: bool) -> int:
    site = site_dir()
    if not (site / "index.html").is_file():
        raise runs.SwarmError(f"The viewer's files are missing from {site}. Install the lab kit again with install.sh.")
    try:
        server = make_server(port, all_interfaces, site)
    except OSError:
        raise runs.SwarmError(f"Port {port} is already in use, perhaps by another swarm serve. Stop that one, or pick another port: swarm serve --port {port + 1}")
    say = partial(print, flush=True)  # show each line at once, even when the output goes to a file
    say(f"The viewer is running. Open this address in your browser:\n\n    http://localhost:{port}/\n")
    if all_interfaces:
        say(f"It can also be reached from other computers at http://{socket.gethostname()}:{port}/")
        say("Anyone who can reach this machine on the network can see your runs.\n")
    else:
        say("Only this machine can reach it. If your browser is on another computer, see the README (SSH port forwarding).\n")
    say("Leave this running while you work. Press Ctrl+C to stop it.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        say("\nStopped.")
    finally:
        server.stopping = True
        server.server_close()
    return 0
