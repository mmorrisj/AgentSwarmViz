# A recorded fan-out and fan-in

`hooks.jsonl` is a real Claude Code session, recorded with `swarm bridge
record` as its hook command, like the session in `../claude-session`. The main
agent was asked to check four small Python files with four subagents started
in one message (fan-out), each reading only its own file, and then to combine
their four answers into one table (fan-in). It keeps no text: only event
names, agent ids and types, tool names, timings and word counts.

`run.jsonl` is the same session converted to a run, timed as it really
happened (about 7 seconds).

To replay it in the viewer:

```bash
swarm bridge convert claude-fanout ~/swarm-labkit/sample/claude-fanout/hooks.jsonl
```

Then, with `swarm serve` running, open `http://localhost:8000/?run=claude-fanout`.
The viewer also has it built in, at `?view=claude-fanout`.

Things to look for: the four subagents start within about two seconds of
each other; they read their files at the same time; their results come back
in a different order from the one they started in; and the main agent can
only answer once the last one is back.
