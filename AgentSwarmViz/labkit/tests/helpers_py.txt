import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

KIT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KIT / "lib"))


class RunsFolderTest(unittest.TestCase):
    """Gives each test its own empty runs folder."""

    def setUp(self):
        self.folder = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.folder, True)
        self._saved = {k: os.environ.get(k) for k in ("SWARM_RUNS", "SWARM_RUN")}
        os.environ["SWARM_RUNS"] = str(self.folder / "runs")
        os.environ.pop("SWARM_RUN", None)
        self.addCleanup(self._restore)

    def _restore(self):
        for key, value in self._saved.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
