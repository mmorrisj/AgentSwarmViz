"""Checks a plan file and explains every problem in plain words.

A plan is a JSON file that lists the agents on a team:

    {
      "run": "my-run",
      "agents": [
        {"name": "lead", "orchestrator": true, "budget": 400},
        {"name": "worker-1", "parent": "lead", "budget": 200, "brief": "briefs/worker-1.txt"}
      ]
    }

A plan that also has a "shape", an "input" file and a "command" for each
working agent can be run with `swarm run` (see run.py):

    {
      "run": "my-run",
      "shape": "pipeline",
      "input": "data/log.txt",
      "agents": [
        {"name": "finder", "budget": 800, "command": "grep ERROR"},
        {"name": "counter", "budget": 200, "command": "wc -l"}
      ],
      "verify": {"name": "checker", "budget": 200, "command": "grep -q [0-9]"}
    }

Each problem names the line it is on and how to fix it.
"""

import difflib
import os
import json
import re
import shlex
import shutil
from pathlib import Path
from typing import Any, List, Optional, Tuple

from .runs import NAME, NAME_RULE, RESERVED, count_words

AGENT_KEYS = ("name", "parent", "orchestrator", "budget", "brief", "command")
VERIFY_KEYS = ("name", "budget", "command")
TOP_KEYS = ("run", "shape", "input", "agents", "verify")
SHAPES = ("pipeline", "orchestrator")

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
    ("Expecting property name", "a name in double quotes was expected here, which usually means there is an extra comma just before it", 'remove the extra comma, or put the name in double quotes like "name"'),
    ("trailing comma", "there is an extra comma just before this point", "remove the extra comma"),
    ("Expecting ':' delimiter", "a colon is missing between a name and its value", 'write it like "name": "value"'),
    ("Expecting value", "a value is missing or misspelt here, or there is an extra comma just before it", "add the value, or remove the extra comma. The words true and false are written in small letters without quotes"),
    ("Unterminated string", "a piece of text starts with a double quote but never ends", 'add the closing double quote "'),
    ("Invalid control character", "a piece of text runs over the end of the line", 'close it with a double quote " on the same line'),
    ("Extra data", "there is extra text after the plan has ended", "remove everything after the final closing bracket"),
    ("Invalid \\escape", "a backslash \\ is used in a way JSON does not allow", "use a forward slash / in file paths"),
)


def _comma_problem(error: json.JSONDecodeError) -> Tuple[str, str]:
    """Python reports any surprise after a value as a missing comma. Say what it more likely is."""
    before, after = error.doc[: error.pos], error.doc[error.pos :]
    open_brackets: List[str] = []
    for bracket in re.sub(r'"(\\.|[^"\\])*"', "", before):
        if bracket in "[{":
            open_brackets.append(bracket)
        elif bracket in "]}" and open_brackets:
            open_brackets.pop()
    if open_brackets[-1:] == ["["] and re.match(r'("[^"\n]*"\s*)?:', after):
        return "a name with a value cannot stand in a list. The list above was never closed", "add ] and a comma on a line before this one"
    if "\n" in before[len(before.rstrip()) :]:
        return "something is missing just before this point, usually a comma at the end of the line above", "add the missing comma"
    return (
        "a double quote or a comma is missing on this line, or there is one double quote too many",
        'check that every piece of text has one double quote " at each end, and that there is a comma between the parts',
    )


def _syntax_problem(error: json.JSONDecodeError) -> str:
    if error.pos >= len(error.doc.rstrip()) and "Unterminated" not in error.msg:
        last = error.doc.rstrip().count("\n") + 1
        return f"Line {last}: the plan ends too early, so a closing bracket is missing. Fix: make sure every {{ has its }} and every [ has its ], and that the last line is a }} by itself."
    if "Expecting ',' delimiter" in error.msg:
        what, fix = _comma_problem(error)
        return f"Line {error.lineno}: {what}. Fix: {fix}."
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


def _check_command(node: Node, label: str, folder: Path) -> List[str]:
    """The "command" of an agent or of the verify step, if it has one."""
    if "command" not in node.value:
        return []
    command = node.value["command"].value
    line = node.keys["command"]
    if not isinstance(command, str) or not command.strip():
        return [f'Line {line}: the command of {label} must be a shell command in double quotes. Fix: write it like "command": "grep ERROR".']
    try:
        first = shlex.split(command)[0]
    except (ValueError, IndexError):
        return []  # Quoting that only the shell can judge. Running the plan will tell.
    if "/" in first:
        target = folder / first
        if not target.is_file():
            return [f'Line {line}: the command of {label} starts with "{first}", but there is no such file. Fix: correct the path. Paths start from the folder the plan is in.']
        if not os.access(str(target), os.X_OK):
            return [f'Line {line}: the file "{first}" exists but may not be run. Fix: give it permission with: chmod +x {first}']
    elif shutil.which(first) is None:
        local = f' There is a file called "{first}" in the tools folder: write "tools/{first}".' if (folder / "tools" / first).is_file() else ""
        return [f'Line {line}: the command of {label} starts with "{first}", which is not a command this machine has. Fix: check the spelling.{local}']
    return []


def _check_shape(agents: List[Node], shape: str) -> List[str]:
    """What the two shapes ask of the list of agents. Only agents that are well formed so far are looked at."""
    problems = []
    groups = [a for a in agents if isinstance(a.value, dict)]
    is_lead = lambda a: "orchestrator" in a.value and a.value["orchestrator"].value is True  # noqa: E731
    label = lambda a: json.dumps(a.value["name"].value) if "name" in a.value else "this agent"  # noqa: E731
    leads = [a for a in groups if is_lead(a)]
    if shape == "pipeline":
        for a in leads:
            problems.append(f'Line {a.keys["orchestrator"]}: a pipeline has no orchestrator, but {label(a)} is marked as one. Fix: remove "orchestrator": true, or change the shape to "orchestrator".')
        for a in groups:
            if "parent" in a.value:
                problems.append(f'Line {a.keys["parent"]}: in a pipeline no agent has a parent, because each one just passes its result to the next. Fix: remove the "parent" of {label(a)}.')
    else:
        if not leads:
            first = groups[0].line if groups else 1
            problems.append(f'Line {first}: the shape is "orchestrator", but no agent is marked as the orchestrator. Fix: add an agent like {{"name": "lead", "orchestrator": true, "budget": 400}} as the first in the list.')
        elif groups and not is_lead(groups[0]):
            problems.append(f'Line {leads[0].line}: the orchestrator must be the first agent in the list, because it starts the others. Fix: move {label(leads[0])} to the top of the list.')
        for a in leads[1:]:
            problems.append(f'Line {a.keys["orchestrator"]}: only one agent can be the orchestrator, but {label(a)} is marked as one too. Fix: remove "orchestrator": true from {label(a)}.')
        for a in leads[:1]:
            if "command" in a.value:
                problems.append(f'Line {a.keys["command"]}: the orchestrator hands out work and does none itself, so it has no command. Fix: remove the "command" of {label(a)}.')
        if leads and "name" in leads[0].value:
            lead_name = leads[0].value["name"].value
            for a in groups:
                if "parent" in a.value and a.value["parent"].value != lead_name and isinstance(a.value["parent"].value, str):
                    problems.append(f'Line {a.keys["parent"]}: every worker in this shape is started by the orchestrator, {json.dumps(lead_name)}. Fix: change the parent of {label(a)} to {json.dumps(lead_name)}, or remove the line.')
    workers = [a for a in groups if not is_lead(a)]
    if not workers:
        problems.append(f'Line {groups[0].line if groups else 1}: the plan has no agent that does any work. Fix: add an agent with a "command".')
    for a in workers:
        if "command" not in a.value:
            problems.append(f'Line {a.line}: {label(a)} has no command, so it would have nothing to do. Fix: add "command": "..." with the shell command it runs.')
    return problems


def _check_verify(node: Node, seen: dict, folder: Path) -> List[str]:
    if not isinstance(node.value, dict):
        return [f'Line {node.line}: "verify" is {_kind(node.value)}, but it must be a group in curly brackets. Fix: write it like "verify": {{"name": "checker", "budget": 200, "command": "./check.sh"}}.']
    problems = _unknown_keys(node, VERIFY_KEYS, "the verify step")
    fields = node.value
    name = fields["name"].value if "name" in fields else None
    if "name" not in fields:
        problems.append(f'Line {node.line}: the verify step has no name. Fix: add "name": "checker".')
    elif not isinstance(name, str) or not NAME.match(name):
        problems.append(f'Line {node.keys["name"]}: the name {json.dumps(name)} cannot be used. Fix: {NAME_RULE}')
    elif name in seen:
        problems.append(f'Line {node.keys["name"]}: the name "{name}" is already used on line {seen[name]}. Fix: give the verify step its own name, such as "checker".')
    budget = fields["budget"].value if "budget" in fields else None
    if "budget" not in fields:
        problems.append(f'Line {node.line}: the verify step has no budget. Fix: add "budget": 200 (the number of words it can hold).')
    elif isinstance(budget, bool) or not isinstance(budget, int) or budget <= 0:
        problems.append(f'Line {node.keys["budget"]}: the budget of the verify step is {json.dumps(budget)}, but it must be a whole number above 0 without quotes. Fix: write it like "budget": 200.')
    if "command" not in fields:
        problems.append(f'Line {node.line}: the verify step has no command. Fix: add "command": "..." with the shell command that checks the result.')
    problems.extend(_check_command(node, "the verify step", folder))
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

    problems.extend(_check_command(node, label, folder))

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

    shape = root.value["shape"].value if "shape" in root.value else None
    if "shape" in root.value and shape not in SHAPES:
        close = difflib.get_close_matches(shape, SHAPES, n=1) if isinstance(shape, str) else []
        hint = f'did you mean "{close[0]}"?' if close else 'write "shape": "pipeline" or "shape": "orchestrator".'
        problems.append(f'Line {root.keys["shape"]}: the shape {json.dumps(shape)} is not one this kit knows. Fix: {hint}')
        shape = None

    if "input" in root.value:
        source = root.value["input"].value
        if not isinstance(source, str) or not source:
            problems.append(f'Line {root.keys["input"]}: "input" must be a file path in double quotes. Fix: write it like "input": "data/log.txt".')
        elif not (path.parent / source).is_file():
            problems.append(f'Line {root.keys["input"]}: the input file "{source}" does not exist. Fix: correct the path. Paths start from the folder the plan is in.')
    if "shape" in root.value:
        if "input" not in root.value:
            problems.append(f'Line {root.line}: a plan with a shape needs an input file for the first agent to read. Fix: add "input": "data/your-file.txt".')
        if "run" not in root.value:
            problems.append(f'Line {root.line}: a plan with a shape needs a run name. Fix: add "run": "my-run".')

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

    if shape is not None:
        problems.extend(_check_shape(agents.value, shape))
    if "verify" in root.value:
        problems.extend(_check_verify(root.value["verify"], seen, path.parent))

    total = len(agents.value)
    if shape is not None:
        checked = ", then a verify step" if "verify" in root.value else ""
        workers = total - 1 if shape == "orchestrator" else total
        kind = f"an orchestrator with {workers} worker{'s' if workers != 1 else ''}" if shape == "orchestrator" else f"a pipeline of {total} agent{'s' if total != 1 else ''}"
        return problems, kind + checked
    leads = sum(1 for a in agents.value if isinstance(a.value, dict) and "orchestrator" in a.value and a.value["orchestrator"].value is True)
    summary = f"{total} agent{'s' if total != 1 else ''}, {leads} of them an orchestrator" if leads else f"{total} agent{'s' if total != 1 else ''}, no orchestrator"
    return problems, summary
