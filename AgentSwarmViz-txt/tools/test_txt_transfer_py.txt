"""Tests for txt_transfer.py. Run from the repository root:

    python3 -m unittest discover -s tools

Each test builds a small folder outside any git repository, so the script
walks the folder itself, as it does on a machine without git.
"""

import contextlib
import io
import json
import os
import pathlib
import stat
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import txt_transfer  # noqa: E402


def run(*args):
    """Run the script's main() quietly; return its exit code."""
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        return txt_transfer.main([str(a) for a in args])


class TxtTransferTest(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp())
        self.src = self.tmp / "project"
        files = {
            "app.js": b"import './util.js';\n",
            "a_js": b"a file whose name would collide with app.js's neighbour\n",
            "a.js": b"export const a = 1;\n",
            ".gitignore": b"dist/\n",
            "site.dir/site.css": b"body { margin: 0; }\n",
            "notes.txt": b"plain notes\n",
            "img.bin": bytes(range(256)),
            "run.sh": b"#!/bin/sh\necho hi\n",
        }
        for name, data in files.items():
            path = self.src / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        os.chmod(self.src / "run.sh", 0o755)
        self.files = files
        self.copy = self.tmp / "copy"
        self.back = self.tmp / "back"

    def stored(self):
        return sorted(p.relative_to(self.copy).as_posix() for p in self.copy.rglob("*") if p.is_file())

    def test_round_trip_is_exact_with_names_and_modes(self):
        self.assertEqual(run("convert", self.copy, "--src", self.src), 0)
        self.assertEqual(run("revert", self.copy, self.back), 0)
        for name, data in self.files.items():
            self.assertEqual((self.back / name).read_bytes(), data, name)
        self.assertEqual(stat.S_IMODE((self.back / "run.sh").stat().st_mode), 0o755)

    def test_every_stored_name_has_one_dot_before_txt(self):
        run("convert", self.copy, "--src", self.src)
        for name in self.stored():
            for part in name.split("/")[:-1]:
                self.assertNotIn(".", part, name)
            self.assertEqual(name.split("/")[-1].count("."), 1, name)
            self.assertTrue(name.endswith(".txt"), name)
        names = self.stored()
        self.assertIn("dot-gitignore.txt", names)
        self.assertIn("site_dir/site_css.txt", names)
        self.assertIn("notes_txt.txt", names)

    def test_text_is_kept_readable_and_binary_is_base64(self):
        run("convert", self.copy, "--src", self.src)
        self.assertEqual((self.copy / "app_js.txt").read_bytes(), self.files["app.js"])
        self.assertIn("img_bin_b64.txt", self.stored())

    def test_colliding_names_are_kept_apart(self):
        run("convert", self.copy, "--src", self.src)
        manifest = json.loads((self.copy / txt_transfer.MANIFEST).read_text())
        stored = {e["path"]: e["stored"] for e in manifest["files"]}
        self.assertNotEqual(stored["a.js"], stored["a_js"])

    def test_text_only_leaves_out_binary_files_and_lists_them(self):
        run("convert", self.copy, "--src", self.src, "--text-only")
        self.assertNotIn("img_bin_b64.txt", self.stored())
        manifest = json.loads((self.copy / txt_transfer.MANIFEST).read_text())
        self.assertEqual(manifest["left_out"], ["img.bin"])

    def test_a_changed_file_fails_its_check_and_nothing_is_written(self):
        run("convert", self.copy, "--src", self.src)
        (self.copy / "notes_txt.txt").write_bytes(b"changed on the way\n")
        self.assertEqual(run("revert", self.copy, self.back), 1)
        self.assertFalse(self.back.exists())

    def test_an_unsafe_manifest_path_is_refused(self):
        run("convert", self.copy, "--src", self.src)
        path = self.copy / txt_transfer.MANIFEST
        manifest = json.loads(path.read_text())
        manifest["files"][0]["path"] = "../escaped"
        path.write_text(json.dumps(manifest))
        self.assertEqual(run("revert", self.copy, self.back), 1)
        self.assertFalse((self.tmp / "escaped").exists())

    def test_refuses_a_non_empty_destination_and_a_converted_source(self):
        run("convert", self.copy, "--src", self.src)
        self.assertEqual(run("convert", self.copy, "--src", self.src), 1)
        self.assertEqual(run("convert", self.tmp / "again", "--src", self.copy), 1)


if __name__ == "__main__":
    unittest.main()
