"""Helpers for the lab notebooks: find the lab kit, record runs, and show the viewer.

The notebooks record what their agents do with the same code the `swarm`
command uses, so the viewer draws a notebook run exactly as it draws a lab run.
"""

import os
import sys
import urllib.request
from pathlib import Path

KIT = Path(__file__).resolve().parent.parent
LABS = KIT / "labs"
sys.path.insert(0, str(KIT / "lib"))

from swarmkit import runs  # noqa: E402  (the path above has to be set first)

PORT = int(os.environ.get("SWARM_PORT", "8000"))
VIEWER = f"http://localhost:{PORT}/"


def viewer_is_running() -> bool:
    # The viewer is on this machine, so never go through a web proxy to reach it.
    direct = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with direct.open(VIEWER, timeout=2):
            return True
    except OSError:
        return False


def show_viewer(run: str, height: int = 620):
    """The viewer, playing one run, inside the notebook."""
    if not viewer_is_running():
        print(f"The viewer is not running. In a terminal, run:  swarm serve\nThen run this cell again. (Looked at {VIEWER})")
        return None
    from IPython.display import IFrame

    return IFrame(f"{VIEWER}?run={run}&play=1", width="100%", height=height)


def show_table(run: str) -> None:
    """What each agent ended up holding, as `swarm show` prints it."""
    summary = runs.summarise(run)
    print(f"{'agent':<12}{'holds':>8}{'budget':>8}  status")
    for agent in summary["agents"]:
        over = agent["held"] - agent["budget"]
        note = f"  OVER BUDGET by {over}" if over > 0 else ""
        print(f"{agent['name']:<12}{agent['held']:>8}{agent['budget']:>8}  {agent['status']}{note}")
    print(f"\nTokens used by the whole run: {summary['total']}")
