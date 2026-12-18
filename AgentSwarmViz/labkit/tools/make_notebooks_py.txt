#!/usr/bin/env python3
"""Writes each notebook in notebooks/ from its plain-text source in notebooks/src.

A source file is ordinary Python. A line `# %%` starts a code cell and
`# %% [markdown]` starts a text cell whose lines are comments. Keeping the
source as text means a change to a notebook can be read and reviewed.

    tools/make_notebooks.py          write the notebooks
    tools/make_notebooks.py --check  fail if a notebook is out of date
"""

import json
import sys
from pathlib import Path

NOTEBOOKS = Path(__file__).resolve().parent.parent / "notebooks"


def cells(source: str) -> list:
    out = []
    for block in source.split("# %%")[1:]:
        header, _, body = block.partition("\n")
        lines = body.strip("\n").split("\n")
        if header.strip() == "[markdown]":
            text = [line[2:] if line.startswith("# ") else line.lstrip("#") for line in lines]
            out.append({"cell_type": "markdown", "metadata": {}, "source": _keep_ends(text)})
        else:
            out.append({"cell_type": "code", "execution_count": None, "metadata": {}, "outputs": [], "source": _keep_ends(lines)})
    return out


def _keep_ends(lines: list) -> list:
    return [line + "\n" for line in lines[:-1]] + lines[-1:]


def notebook(source: str) -> str:
    book = {
        "cells": cells(source),
        "metadata": {
            "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
            "language_info": {"name": "python"},
        },
        "nbformat": 4,
        "nbformat_minor": 5,
    }
    for number, cell in enumerate(book["cells"]):
        cell["id"] = f"cell-{number}"
    return json.dumps(book, indent=1, ensure_ascii=False) + "\n"


def main() -> int:
    check = "--check" in sys.argv
    stale = []
    for source in sorted((NOTEBOOKS / "src").glob("*.py")):
        target = NOTEBOOKS / (source.stem.replace("_", "-") + ".ipynb")
        text = notebook(source.read_text())
        if check:
            if not target.exists() or target.read_text() != text:
                stale.append(target.name)
        else:
            target.write_text(text)
            print("Wrote", target)
    if stale:
        print("Out of date:", ", ".join(stale), "- run tools/make_notebooks.py")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
