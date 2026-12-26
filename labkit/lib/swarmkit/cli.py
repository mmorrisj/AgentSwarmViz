"""The `swarm` command line. Each subcommand records one thing that happened."""

import argparse
import json
import sys
from pathlib import Path
from typing import List, Optional

from . import __version__, bridge, plan, report, runs, server
from . import run as runner

EPILOG = """\
examples:
  swarm new my-run                     start a run called my-run
  swarm spawn lead --orchestrator      an agent that hands out work
  swarm spawn worker-1 --parent lead   a subagent of lead
  swarm brief worker-1 brief.txt       lead sends worker-1 the text in brief.txt
  swarm result worker-1 out.txt        worker-1 sends back the text in out.txt
  swarm finish worker-1                worker-1 is done
  swarm show                           what the run adds up to
  swarm report                         what failed, and what took the time
  swarm check plan.json                check a plan file for mistakes
  swarm run plan.json                  run a plan file
  swarm serve                          show your runs in the browser

In the labs, one token is one word.
"""


def _text(source: str) -> str:
    """The text of a file, or of standard input when the name is a single dash."""
    if source == "-":
        return sys.stdin.read()
    path = Path(source)
    if not path.is_file():
        raise runs.SwarmError(f"The file '{source}' does not exist. Check the name and the folder you are in.")
    return path.read_text(errors="replace")


def _optional_text(source: Optional[str]) -> Optional[str]:
    return None if source is None else _text(source)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="swarm",
        description="Records what the lab scripts do, so the viewer can draw it.",
        epilog=EPILOG,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--version", action="version", version=f"swarm {__version__}")
    sub = parser.add_subparsers(dest="command", metavar="command")

    p = sub.add_parser("new", help="start a new run")
    p.add_argument("name")
    p.add_argument("--replace", action="store_true", help="start again if a run with this name exists")

    p = sub.add_parser("spawn", help="an agent starts")
    p.add_argument("agent")
    p.add_argument("--parent", help="the agent that started this one")
    p.add_argument("--orchestrator", action="store_true", help="this agent hands out work to others")
    p.add_argument("--budget", type=int, default=runs.DEFAULT_BUDGET, help=f"how many words fit in its context window (default {runs.DEFAULT_BUDGET})")

    p = sub.add_parser("brief", help="a brief is sent to an agent")
    p.add_argument("agent", help="who receives the brief")
    p.add_argument("file", help="the brief's text, or - to read it from a pipe")
    p.add_argument("--from", dest="sender", help="who sends it (default: the agent's parent)")

    p = sub.add_parser("result", help="an agent sends back a result")
    p.add_argument("agent", help="who sends the result")
    p.add_argument("file", help="the result's text, or - to read it from a pipe")
    p.add_argument("--to", help="who receives it (default: the agent's parent)")
    p.add_argument("--raw", type=int, help="how many words the full work was, if this result is a summary of it")

    p = sub.add_parser("read", help="an agent reads something into its own context window")
    p.add_argument("agent")
    p.add_argument("file", help="what it reads, or - to read it from a pipe")

    p = sub.add_parser("status", help="an agent is working, waiting or idle")
    p.add_argument("agent")
    p.add_argument("status", choices=runs.STATUSES)

    p = sub.add_parser("finish", help="an agent is done")
    p.add_argument("agent")
    p.add_argument("--failed", action="store_true", help="it stopped with an error")

    p = sub.add_parser("message", help="one agent sends another a message")
    p.add_argument("sender", metavar="from")
    p.add_argument("to")
    p.add_argument("file", help="the message's text, or - to read it from a pipe")

    p = sub.add_parser("handoff", help="the baton moves to an agent, which is now in charge")
    p.add_argument("agent", help="who gets the baton")
    p.add_argument("--from", dest="sender", help="who hands it over (leave out when the baton starts here)")

    p = sub.add_parser("note", help="an agent writes a note to shared memory")
    p.add_argument("agent")
    p.add_argument("key", help="the note's name")

    p = sub.add_parser("recall", help="an agent reads a note from shared memory")
    p.add_argument("agent")
    p.add_argument("key", help="the note's name")
    p.add_argument("file", nargs="?", help="the note's text, or - to read it from a pipe")

    p = sub.add_parser("conflict", help="two agents wrote the same note at the same moment")
    p.add_argument("first")
    p.add_argument("second")
    p.add_argument("key", help="the note's name")

    p = sub.add_parser("fail", help="an agent fails")
    p.add_argument("agent")

    p = sub.add_parser("retry", help="an agent is asked to try again")
    p.add_argument("agent")
    p.add_argument("attempt", type=int, help="which retry this is: 1 for the first")
    p.add_argument("file", nargs="?", help="what it is sent again, or - to read it from a pipe")

    p = sub.add_parser("tool", help="an agent uses a tool")
    p.add_argument("agent")
    p.add_argument("tool", help="the tool's name")
    p.add_argument("file", nargs="?", help="what the tool gave back, or - to read it from a pipe")

    p.add_argument("--allowed", action="store_true", help="a gate checked the call and let it through")

    p = sub.add_parser("refuse", help="the harness's gate refuses an agent's call to a tool")
    p.add_argument("agent")
    p.add_argument("tool", help="the tool's name")

    p = sub.add_parser("harness", help="the program round the agents starts, with its tools")
    p.add_argument("label", help="what to call it")
    p.add_argument("--tool", dest="tools", action="append", default=[], metavar="TOOL", help="a tool it can run (repeat for each tool)")
    p.add_argument("--machine", help="what its tools work on")
    p.add_argument("--gate", help="what its gate checks calls against")

    p = sub.add_parser("request", help="you ask an agent for something, through the harness")
    p.add_argument("agent")
    p.add_argument("file", help="the request's text, or - to read it from a pipe")

    p = sub.add_parser("answer", help="an agent answers you, through the harness")
    p.add_argument("agent")
    p.add_argument("file", help="the answer's text, or - to read it from a pipe")

    sub.add_parser("runs", help="list your runs")

    p = sub.add_parser("show", help="what a run adds up to: each agent and the tokens it holds")
    p.add_argument("run", nargs="?", help="which run (default: the current run)")
    p.add_argument("--plain", action="store_true", help="tab-separated lines, for scripts")

    p = sub.add_parser("report", help="how a run went: what failed, which tools were slow, how long each agent worked")
    p.add_argument("run", nargs="?", help="which run (default: the current run)")

    p = sub.add_parser("check", help="check a plan file")
    p.add_argument("plan")

    p = sub.add_parser("run", help="run a plan file: start its agents and record what they do")
    p.add_argument("plan")

    p = sub.add_parser("bridge", help="record a real Claude Code session and replay it in the viewer")
    bsub = p.add_subparsers(dest="bridge_command", metavar="action", required=True)
    q = bsub.add_parser("settings", help="print Claude Code hook settings that record a session")
    q.add_argument("--live", metavar="RUN", help="also draw the session in this run as it happens")
    q = bsub.add_parser("record", help="(run by Claude Code as a hook) keep one event, without its text")
    q.add_argument("--run", help="also add the event to this run as it happens")
    q = bsub.add_parser("show", help="print a recording as a timeline, with each event's time and JSON")
    q.add_argument("log", nargs="?", help="the recording (default: claude-hooks.jsonl in the runs folder)")
    q = bsub.add_parser("convert", help="turn a recording into a run, timed as it really happened")
    q.add_argument("name", help="name for the new run")
    q.add_argument("log", nargs="?", help="the recording (default: claude-hooks.jsonl in the runs folder)")
    q.add_argument("--replace", action="store_true", help="start the run again if it already exists")

    p = sub.add_parser("serve", help="show your runs in the browser")
    p.add_argument("--port", type=int, default=8000)
    p.add_argument("--all-interfaces", action="store_true", help="let other computers on the network reach the viewer")
    return parser


def _which(run: Optional[str]) -> str:
    """The run a command is about: the one named, or else the current one."""
    if run is None:
        return runs.current_run()
    runs.check_name(run, "a run name")
    if not runs.run_path(run).exists():
        raise runs.SwarmError(f"There is no run called '{run}'. See your runs with: swarm runs")
    return run


def _show(named: Optional[str], plain: bool) -> None:
    run = _which(named)
    summary = runs.summarise(run)
    if plain:
        print("\t".join(["run", run, str(summary["events"]), str(summary["seconds"]), str(summary["total"])]))
        for a in summary["agents"]:
            print("\t".join(["agent", a["name"], a["parent"] or "-", str(a["budget"]), str(a["held"]), a["status"]]))
        return
    print(f"Run {run}: {summary['events']} events over {summary['seconds']} seconds\n")
    width = max([len(a["name"]) for a in summary["agents"]] + [5])
    print(f"{'agent':<{width}}  {'holds':>6}  {'budget':>6}  status")
    for a in summary["agents"]:
        over = a["held"] - a["budget"]
        note = f"   OVER BUDGET by {over}" if over > 0 else ""
        print(f"{a['name']:<{width}}  {a['held']:>6}  {a['budget']:>6}  {a['status']}{note}")
    print(f"\nThe whole run used {summary['total']} tokens. In the labs, one token is one word.")


def _run(args: argparse.Namespace) -> int:
    command = args.command
    if command == "new":
        runs.new_run(args.name, args.replace)
        print(f"Started run '{args.name}'. Events will be recorded in {runs.run_path(args.name)}")
    elif command == "spawn":
        runs.spawn(runs.current_run(), args.agent, args.parent, args.orchestrator, args.budget)
    elif command == "brief":
        runs.brief(runs.current_run(), args.agent, _text(args.file), args.sender)
    elif command == "result":
        runs.result(runs.current_run(), args.agent, _text(args.file), args.to, args.raw)
    elif command == "read":
        runs.read(runs.current_run(), args.agent, _text(args.file))
    elif command == "status":
        runs.status(runs.current_run(), args.agent, args.status)
    elif command == "finish":
        runs.finish(runs.current_run(), args.agent, not args.failed)
    elif command == "message":
        runs.message(runs.current_run(), args.sender, args.to, _text(args.file))
    elif command == "handoff":
        runs.handoff(runs.current_run(), args.agent, args.sender)
    elif command == "note":
        runs.memory_write(runs.current_run(), args.agent, args.key)
    elif command == "recall":
        runs.memory_read(runs.current_run(), args.agent, args.key, _optional_text(args.file))
    elif command == "conflict":
        runs.conflict(runs.current_run(), args.first, args.second, args.key)
    elif command == "fail":
        runs.fail(runs.current_run(), args.agent)
    elif command == "retry":
        runs.retry(runs.current_run(), args.agent, args.attempt, _optional_text(args.file))
    elif command == "tool":
        runs.tool(runs.current_run(), args.agent, args.tool, _optional_text(args.file), args.allowed)
    elif command == "refuse":
        runs.refuse(runs.current_run(), args.agent, args.tool)
    elif command == "harness":
        runs.harness(runs.current_run(), args.label, args.tools, args.machine, args.gate)
    elif command == "request":
        runs.request(runs.current_run(), args.agent, _text(args.file))
    elif command == "answer":
        runs.answer(runs.current_run(), args.agent, _text(args.file))
    elif command == "runs":
        found = runs.list_runs()
        if not found:
            print("No runs yet. Start one with: swarm new my-run")
        for run in found:
            mark = "  (current)" if run["current"] else ""
            print(f"{run['name']}: {run['events']} events{mark}")
    elif command == "show":
        _show(args.run, args.plain)
    elif command == "report":
        print(report.build(_which(args.run)))
    elif command == "check":
        problems, summary = plan.check_plan(Path(args.plan))
        if problems:
            count = len(problems)
            print(f"{args.plan} has {count} problem{'s' if count != 1 else ''}:\n")
            for problem in problems:
                print(f"  {problem}")
            print("\nFix these and run the check again.")
            return 1
        print(f"{args.plan} looks good: {summary}.")
    elif command == "run":
        return runner.execute(Path(args.plan))
    elif command == "bridge":
        return _bridge(args)
    elif command == "serve":
        return server.serve(args.port, args.all_interfaces)
    return 0


def _bridge(args: argparse.Namespace) -> int:
    action = args.bridge_command
    if action == "settings":
        if args.live is not None:
            runs.check_name(args.live, "a run name")
        print(json.dumps(bridge.settings(args.live), indent=2))
        return 0
    if action == "record":
        bridge.record(sys.stdin.read(), run=args.run)
        return 0  # Never fail: a hook must not disturb the session it watches.
    log = Path(args.log) if args.log else bridge.log_path()
    if not log.is_file():
        raise runs.SwarmError(f"There is no recording at {log}. Record a session first: see swarm bridge settings")
    if action == "show":
        print(bridge.timeline(bridge.read_log(log)))
    elif action == "convert":
        count = bridge.convert(log, args.name, args.replace)
        print(f"Wrote {count} events to run '{args.name}'. Watch it at real speed: http://localhost:8000/?run={args.name}&pace=real")
    return 0


def main(argv: List[str]) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command is None:
        parser.print_help()
        return 0
    try:
        return _run(args)
    except runs.SwarmError as error:
        print(f"swarm: {error}", file=sys.stderr)
        return 1
