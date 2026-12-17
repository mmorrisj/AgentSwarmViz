#!/usr/bin/env python3
"""For developers. Writes the data files the labs ship with. Same output every time.

    python3 tools/make_lab_data.py
"""

from pathlib import Path

LABS = Path(__file__).resolve().parent.parent / "labs"

# Lab 1: five log files of exactly 300 words each (50 lines of 6 words).
# The numbers are the lines that report an error. Seven errors in all, and
# three of them are near the start of the first file on purpose: those are the
# ones an agent with a full context window loses.
ERRORS = {1: (3, 9, 14), 2: (40,), 3: (), 4: (12, 33), 5: (25,)}
FOLDERS = ("photos", "invoices", "reports", "letters", "drawings")


def log(number: int) -> str:
    lines = []
    for i in range(1, 51):
        clock = f"{8 + number}:{i:02d}"
        folder = FOLDERS[(i + number) % len(FOLDERS)]
        if i in ERRORS[number]:
            lines.append(f"{clock} ERROR backup of {folder} failed")
        else:
            lines.append(f"{clock} INFO backup of {folder} finished")
    return "\n".join(lines) + "\n"


# Lab 2: the notes the lead cares about, and an older file a careless worker picks up.
MEETING = """Meeting notes, Tuesday
The team met to plan the move to the new office.
Ana will order the boxes and labels this week.
Ben will ask the building manager about the lift.
Everyone packs their own desk by Friday afternoon.
The movers arrive on Saturday at eight in the morning.
Computers and screens travel in the padded crates only.
Carla checks that the network works before Monday.
The old office keys go back to reception on Monday.
Next meeting is on Thursday to check progress.
"""

DRAFT = """Draft notes, do not use
Maybe we move in spring.
Ask someone about boxes.
Lift?
Keys.
"""


def main() -> None:
    for number in ERRORS:
        (LABS / "01-overflow" / "data" / f"log-{number}.txt").write_text(log(number))
    (LABS / "02-brief" / "data" / "meeting-notes.txt").write_text(MEETING)
    (LABS / "02-brief" / "data" / "draft-notes.txt").write_text(DRAFT)


if __name__ == "__main__":
    main()
