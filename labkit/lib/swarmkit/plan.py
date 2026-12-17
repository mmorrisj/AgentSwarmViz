"""Checks a plan file and explains every problem in plain words.

A plan is a JSON file that lists the agents on a team:

    {
      "run": "my-run",
      "agents": [
        {"name": "lead", "orchestrator": true, "budget": 400},
        {"name": "worker-1", "parent": "lead", "budget": 200, "brief": "briefs/worker-1.txt"}
      ]
    }

Each problem names the line it is on and how to fix it.
"""

import difflib
import json
import re
from pathlib import Path
from typing import Any, List, Optional, Tuple

from .runs import NAME, NAME_RULE, RESERVED, count_words

AGENT_KEYS = ("name", "parent", "orchestrator", "budget", "brief")
TOP_KEYS = ("run", "agents")

TOKEN = re.compile(r'\s*("(?:[^"\\]|\\.)*"|[{}\[\]:,]|[^\s{}\[\]:,"]+)', re.S)


class Node:
    """One JSON value together with the line it starts on."""

    def __init__(self, value: Any, line: int, keys: Optional[dict] = None):
        self.value = value
        self.line = line
        # For an object: the line each key is written on.
        self.keys = keys or {}


def _tokens(text: str) -> List[Tuple[str, int]]:
    found = []
    position = 0
    while True:
        match = TOKEN.match(text, position)
        if not match:
            return found
        found.append((match.group(1), text.count("\n", 0, match.start(1)) + 1))
        position = match.end()


def _walk(tokens: List[Tuple[str, int]], i: int) -> Tuple[Node, int]:
    """Read one value starting at token i. The text is already known to be valid JSON."""
    token, line = tokens[i]
    if token == "{":
        members, keys = {}, {}
        i += 1
        while tokens[i][0] != "}":
            key = json.loads(tokens[i][0])
            keys[key] = tokens[i][1]
            members[key], i = _walk(tokens, i + 2)
            if tokens[i][0] == ",":
                i += 1
        return Node(members, line, keys), i + 1
    if token == "[":
        items = []
        i += 1
        while tokens[i][0] != "]":
            item, i = _walk(tokens, i)
            items.append(item)
            if tokens[i][0] == ",":
                i += 1
        return Node(items, line), i + 1
    return Node(json.loads(token), line), i + 1


SYNTAX_HELP = (
    ("Expecting ',' delimiter", "something is missing just before this point, usually a comma at the end of the line above", "add the missing comma"),
    ("Expecting property name", "a name in double quotes was expected here, which usually means there is an extra comma just before it", 'remove the extra comma, or put the name in double quotes like "name"'),
    ("trailing comma", "there is an extra comma just before this point", "remove the extra comma"),
    ("Expecting ':' delimiter", "a colon is missing between a name and its value", 'write it like "name": "value"'),
    ("Expecting value", "a value is missing here, or there is an extra comma just before it", "add the value, or remove the extra comma"),
    ("Unterminated string", "a piece of text starts with a double quote but never ends", 'add the closing double quote "'),
    ("Invalid control character", "a piece of text runs over the end of the line", 'close it with a double quote " on the same line'),
    ("Extra data", "there is extra text after the plan has ended", "remove everything after the final closing bracket"),
    ("Invalid \\escape", "a backslash \\ is used in a way JSON does not allow", "use a forward slash / in file paths"),
)


def _syntax_problem(error: json.JSONDecodeError) -> str:
    for marker, what, fix in SYNTAX_HELP:
        if marker in error.msg:
            return f"Line {error.lineno}: {what}. Fix: {fix}."
    return f"Line {error.lineno}: this is not valid JSON ({error.msg}). Fix: compare this line with the example plan."


def _kind(value: Any) -> str:
    if isinstance(value, bool):
        return "true or false"
    if isinstance(value, dict):
        return "a group in curly brackets { }"
    if isinstance(value, list):
        return "a list in square brackets [ ]"
    if isinstance(value, str):
        return "text in double quotes"
    if value is None:
        return "null"
    return "a number"


def _unknown_keys(node: Node, allowed: Tuple[str, ...], where: str) -> List[str]:
    problems = []
    for key, line in node.keys.items():
        if key in allowed:
            continue
        close = difflib.get_close_matches(key, allowed, n=1)
        hint = f'did you mean "{close[0]}"?' if close else f"use only: {', '.join(allowed)}."
        problems.append(f'Line {line}: "{key}" is not something {where} can have. Fix: {hint}')
    return problems


def _check_agent(node: Node, index: int, seen: dict, folder: Path) -> List[str]:
    if not isinstance(node.value, dict):
        return [f"Line {node.line}: agent {index + 1} is {_kind(node.value)}, but each agent must be a group in curly brackets. Fix: write it like {{\"name\": \"worker-1\", \"budget\": 200}}."]
    problems = _unknown_keys(node, AGENT_KEYS, "an agent")
    fields = node.value
    line_of = lambda key: node.keys.get(key, node.line)  # noqa: E731

    name = fields["name"].value if "name" in fields else None
    label = f"agent {index + 1}"
    if "name" not in fields:
        problems.append(f'Line {node.line}: {label} has no name. Fix: add "name": "worker-{index + 1}".')
    elif not isinstance(name, str) or not NAME.match(name):
        problems.append(f'Line {line_of("name")}: the name {json.dumps(name)} cannot be used. Fix: {NAME_RULE}')
        name = None
    elif name in seen:
        problems.append(f'Line {line_of("name")}: the name "{name}" is already used on line {seen[name]}. Fix: give each agent its own name.')
    else:
        label = f'"{name}"'

    budget = fields["budget"].value if "budget" in fields else None
    if "budget" not in fields:
        problems.append(f'Line {node.line}: {label} has no budget. Fix: add "budget": 200 (the number of words it can hold).')
    elif isinstance(budget, bool) or not isinstance(budget, int) or budget <= 0:
        problems.append(f'Line {line_of("budget")}: the budget of {label} is {json.dumps(budget)}, but it must be a whole number above 0 without quotes. Fix: write it like "budget": 200.')
        budget = None

    if "orchestrator" in fields and not isinstance(fields["orchestrator"].value, bool):
        problems.append(f'Line {line_of("orchestrator")}: "orchestrator" must be true or false without quotes. Fix: write "orchestrator": true.')

    if "parent" in fields:
        parent = fields["parent"].value
        if not isinstance(parent, str):
            problems.append(f'Line {line_of("parent")}: the parent of {label} must be the name of another agent in double quotes. Fix: write it like "parent": "lead".')
        elif parent == name:
            problems.append(f'Line {line_of("parent")}: {label} is listed as its own parent. Fix: name a different agent, or remove this line.')
        elif parent not in seen:
            problems.append(f'Line {line_of("parent")}: the parent "{parent}" is not an agent listed above {label}. Fix: check the spelling, and list the parent before its subagents.')

    if "brief" in fields:
        brief = fields["brief"].value
        if not isinstance(brief, str) or not brief:
            problems.append(f'Line {line_of("brief")}: the brief of {label} must be a file path in double quotes. Fix: write it like "brief": "briefs/worker-1.txt".')
        elif not (folder / brief).is_file():
            problems.append(f'Line {line_of("brief")}: the brief file "{brief}" does not exist. Fix: create the file, or correct the path. Paths start from the folder the plan is in.')
        elif budget is not None:
            words = count_words((folder / brief).read_text(errors="replace"))
            if words > budget:
                problems.append(f'Line {line_of("brief")}: the brief "{brief}" has {words} words, which is more than the budget of {budget} for {label}. Fix: shorten the brief, or raise the budget.')

    if name is not None and name not in seen:
        seen[name] = node.line
    return problems


def check_plan(path: Path) -> Tuple[List[str], str]:
    """Returns (problems, summary). No problems means the plan is good."""
    try:
        text = path.read_text()
    except OSError:
        return [f"The file {path} could not be opened. Fix: check the name and the folder you are in."], ""
    try:
        json.loads(text)
    except json.JSONDecodeError as error:
        return [_syntax_problem(error)], ""
    tokens = _tokens(text)
    root, _ = _walk(tokens, 0)

    if not isinstance(root.value, dict):
        return [f"Line {root.line}: a plan must start with a curly bracket {{ and end with }}. Fix: wrap the plan in curly brackets."], ""
    problems = _unknown_keys(root, TOP_KEYS, "a plan")

    if "run" in root.value:
        run = root.value["run"].value
        if not isinstance(run, str) or not NAME.match(run) or run in RESERVED:
            problems.append(f'Line {root.keys["run"]}: the run name {json.dumps(run)} cannot be used. Fix: {NAME_RULE}')

    if "agents" not in root.value:
        problems.append(f'Line {root.line}: the plan has no list of agents. Fix: add "agents": [ ... ] with at least one agent.')
        return problems, ""
    agents = root.value["agents"]
    if not isinstance(agents.value, list) or not agents.value:
        problems.append(f'Line {root.keys["agents"]}: "agents" must be a list in square brackets with at least one agent. Fix: write it like "agents": [{{"name": "lead", "budget": 400}}].')
        return problems, ""

    seen: dict = {}
    for index, node in enumerate(agents.value):
        problems.extend(_check_agent(node, index, seen, path.parent))

    total = len(agents.value)
    leads = sum(1 for a in agents.value if isinstance(a.value, dict) and "orchestrator" in a.value and a.value["orchestrator"].value is True)
    summary = f"{total} agent{'s' if total != 1 else ''}, {leads} of them an orchestrator" if leads else f"{total} agent{'s' if total != 1 else ''}, no orchestrator"
    return problems, summary
