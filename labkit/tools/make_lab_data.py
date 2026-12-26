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


# Lab 5: one server log of 120 lines. 21 of them report an error, of four kinds.
# Lines are placed by rule, so the file is the same every time.
KINDS = (("timeout", 9), ("disk full", 6), ("login failed", 4), ("bad address", 2))
INFO = ("request served", "page loaded", "user signed in", "file saved")


def server_log() -> str:
    errors = [kind for kind, count in KINDS for _ in range(count)]
    # Spread the errors through the file, mixing the kinds.
    order = [errors[(i * 8) % len(errors)] for i in range(len(errors))]
    assert sorted(order) == sorted(errors)
    lines = []
    for i in range(120):
        clock = f"{10 + i // 60}:{i % 60:02d}"
        if i % 6 == 4 or i == 119:
            lines.append(f"{clock} ERROR {order.pop()}")
        else:
            lines.append(f"{clock} INFO {INFO[i % len(INFO)]}")
    assert not order
    return "\n".join(lines) + "\n"


# Lab 8: fifteen amounts for a worker to add up. The total is 1200.
AMOUNTS = (120, 45, 80, 15, 200, 60, 95, 30, 110, 75, 50, 140, 25, 90, 65)

# Lab 9: one small log for the small job. The large job is five logs like lab 1's.
SMALL_ERRORS = (4, 11)


def small_log() -> str:
    lines = []
    for i in range(1, 21):
        folder = FOLDERS[i % len(FOLDERS)]
        lines.append(f"7:{i:02d} ERROR backup of {folder} failed" if i in SMALL_ERRORS else f"7:{i:02d} INFO backup of {folder} finished")
    return "\n".join(lines) + "\n"


# Lab 10: a small logs folder. Only sign-ins.txt could not be made again if it were deleted.
PEOPLE = ("ana", "ben", "chi", "dev")


def lab10_logs() -> dict:
    return {
        "sign-ins.txt": "".join(f"9:{i * 4:02d} {PEOPLE[i % len(PEOPLE)]} signed in\n" for i in range(12)),
        "web-1.txt": "".join(f"10:{i * 3:02d} page {i % 5 + 1} was opened\n" for i in range(20)),
        "web-2.txt": "".join(f"11:{i * 3:02d} page {i % 7 + 1} was opened\n" for i in range(20)),
    }


# Capstone: forty orders. The job is the total number of items in the late orders.
ITEMS = ("chairs", "desks", "lamps", "shelves", "screens")
LATE = {3: 4, 7: 12, 12: 6, 18: 2, 21: 9, 26: 5, 33: 8, 38: 4}


def orders() -> str:
    lines = []
    for i in range(1, 41):
        item = ITEMS[i % len(ITEMS)]
        if i in LATE:
            lines.append(f"order-{i:02d} {item} {LATE[i]} late")
        else:
            lines.append(f"order-{i:02d} {item} {(i * 7) % 11 + 1} {'sent' if i % 3 else 'packed'}")
    return "\n".join(lines) + "\n"


def main() -> None:
    for number in ERRORS:
        (LABS / "01-overflow" / "data" / f"log-{number}.txt").write_text(log(number))
    (LABS / "02-brief" / "data" / "meeting-notes.txt").write_text(MEETING)
    (LABS / "02-brief" / "data" / "draft-notes.txt").write_text(DRAFT)
    for lab in ("05-shape", "08-failure", "09-cost", "capstone"):
        (LABS / lab / "data").mkdir(parents=True, exist_ok=True)
    (LABS / "05-shape" / "data" / "server-log.txt").write_text(server_log())
    assert sum(AMOUNTS) == 1200
    (LABS / "08-failure" / "data" / "amounts.txt").write_text("".join(f"{n}\n" for n in AMOUNTS))
    (LABS / "09-cost" / "data" / "small.txt").write_text(small_log())
    for number in ERRORS:
        (LABS / "09-cost" / "data" / f"big-{number}.txt").write_text(log(number))
    logs = LABS / "10-gate" / "data" / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    for name, text in lab10_logs().items():
        (logs / name).write_text(text)
    assert sum(LATE.values()) == 50
    (LABS / "capstone" / "data" / "orders.txt").write_text(orders())


if __name__ == "__main__":
    main()
