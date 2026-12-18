# A recorded Claude Code session

`hooks.jsonl` is a real Claude Code session, recorded with `swarm bridge
record` as its hook command. The main agent started two subagents in the
background, `code-counter` and `doc-reader`, and combined their answers. Each
line is one hook event with the time it arrived. It keeps only event names,
agent ids and types, tool names, timings and word counts: no prompt text, file
contents, commands or paths.

`run.jsonl` is the same session converted to a run, timed as it really
happened.

## Replay it

```bash
swarm bridge show ~/swarm-labkit/sample/claude-session/hooks.jsonl
```

prints the timeline: each event's time from the start, its name and its JSON.

```bash
swarm bridge convert claude-demo ~/swarm-labkit/sample/claude-session/hooks.jsonl
```

makes it a run. With `swarm serve` running, open
`http://localhost:8000/?run=claude-demo&pace=real` to watch it at the speed it
happened (about 13 seconds). At real speed, briefs, results and messages fire along
their line, like a nerve, and their shape (document, block or round packet)
shows as they land, so the picture keeps up. Without `&pace=real` the viewer
spaces the events out so each can be followed, with packets travelling as in
the lessons. The speed menu slows either down.

## Record your own

On a machine where Claude Code is allowed:

```bash
swarm bridge settings > swarm-hooks.json
claude --settings swarm-hooks.json
```

Each event is added to `~/swarm-runs/claude-hooks.jsonl` (or the file named in
`SWARM_BRIDGE_LOG`). The hooks run in the background, so they never slow
Claude Code down. When the session ends, convert the recording as above.
