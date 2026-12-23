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

## Watch it live

To draw the session while it runs, give the hooks a run name:

```bash
swarm bridge settings --live claude-live > swarm-hooks.json
```

Start `swarm serve`, open `http://localhost:8000/?run=claude-live` (the page
waits until the run starts), then in another terminal:

```bash
claude --settings swarm-hooks.json
```

Three things that trip people up:

- **Give `--settings` every time**, also with `--continue` or `--resume`
  (`claude --settings swarm-hooks.json --continue`). A session started
  without it has no hooks, and draws nothing.
- **On Windows, run Claude Code inside WSL**, in the same Linux as the lab kit
  (`curl -fsSL https://claude.ai/install.sh | bash` in the WSL terminal, then
  check that `type -a claude` lists the Linux one first). The Windows build of
  Claude Code runs its hooks in Windows, where `swarm` does not exist; each
  hook then fails with "command not found" or "No such file or directory".
- **"swarm: command not found" in a hook**, on Linux: the hooks' shell does
  not read `~/.bashrc`, so it may not find `swarm`. Write its full path into
  the settings:
  `swarm bridge settings --live claude-live | sed "s|\"swarm |\"$(which swarm) |" > swarm-hooks.json`

The viewer draws the whole stack, as in the introduction lesson: you and the
screen at the top, the Claude Code harness ring, its tool ring (Read, Glob,
Grep, Edit, Write, Bash, WebFetch, WebSearch, Agent), the agents, and the
machine below. Any other tool (a connector, a skill, ToolSearch, the task
tools) is drawn beside the agent that uses it, with its name.
Your prompt fires down through the screen to `main`; each reply goes back up
to the screen. Each tool call goes up to its tool, which reaches down to the
machine, and the ring it hits ripples. A subagent appears when `main` calls
the Agent tool, and uses the same tool ring. A new session starts the run
again; a resumed one carries on, and says so.

On the right, under the token meter, **Tools used** keeps a running count of
every tool call so far, one bar per tool, most-used first. The tool just
called lights up. Hover over the panel to see which agent made the calls,
and any tools past the first six. Going back in the run lowers the counts.

When something **goes wrong**, the viewer shows it. A tool that fails bursts
into red pieces, its step gets a red cross, and **Tools used** counts it ("1
failed"). A web page that answers with an error, such as 404, counts as a
failed WebFetch. A call that auto mode refuses is counted as "not allowed". If an API
error ends the turn, such as a usage limit, `main` shows its error state until
your next prompt. Only the kind of error, a command's exit code and a
web page's status number are recorded, never the message. A failed command is not always a problem: a test
run that finds a bug also ends with exit code 1. If you made your settings file
before this was added, make it again with `swarm bridge settings`.

To see **how a session went**, during it or afterwards, run:

```bash
swarm report claude-live
```

Or press **Report** in the viewer, under the run's name: it shows the same numbers,
and keeps up with a session that is still going.

It lists what failed and how often, how many calls each tool had with its
typical and slowest time, and how long each agent worked. A few things to know
when you read it:

- An agent's working time includes its thinking, its tools and any wait for you
  to allow a tool. For `main` it can include waiting for a subagent.
- Tool times leave out the wait for permission. `Agent` has none: look at the
  subagent's own working time.
- If you stop a turn with Escape, Claude Code does not say so. The time is
  counted up to the last recorded event, so it can come out a little short.
- Runs recorded before this was added have no tool times. Your settings file
  does not need to be made again for them.

A session that is still going opens in **Real time** at its newest event, so you
can open or reload the page at any point. The steps before it are in the list on
the right; choose one to go back, or press Restart to play from the beginning.
A session that has ended opens slowed down, from the beginning.

While you follow a live session, the picture keeps up with Claude Code. A
quiet spell between tasks is skipped, so a new task shows up straight away
instead of after the pause. If a burst of tool calls leaves the picture
behind, it plays faster until it catches up, and says "Catching up". Pause or
go back and it leaves you where you are.

The context rings show **real tokens**. Each hook tells the bridge the size of
the model's context window, and the session's transcript records the token
usage of every reply; the recorder reads just those numbers. So each ring is
drawn to the real window (200,000 or 1,000,000 tokens, depending on the
model), and fills with what that agent really holds: its instructions, its
tools, the files it has read and the conversation so far. Expect a thin
sliver: a short session uses a few percent, and each subagent starts with a
fresh ring of its own. Requests, briefs, results and answers are still
counted in words, as in the labs. A recording made before this (such as the
samples here) has no usage, and is drawn in words as before.

When Claude Code **compacts** the conversation (by itself as the window fills,
or when you type `/compact`), the viewer names it. `main` swirls while the
history is summed up, then its ring squeezes in and drains to the new size,
with both sizes in the caption: "main now holds 38,000 tokens instead of
412,000 tokens". In a short session the next reply climbs straight back, as
Claude Code adds its instructions and tools again; in a long one the drop
lasts.

The screen shows prompts and replies as bars of the right length, never the
words: the recording keeps no text.
