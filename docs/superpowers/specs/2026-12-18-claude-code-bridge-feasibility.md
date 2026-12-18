# Feasibility: watching a real Claude Code session in the viewer

**Question.** Can a student run Claude Code from the command line and watch its
subagents work, live, in the 3D viewer, through a "middle man" that takes what
Claude Code does and turns it into the viewer's events?

**Answer: yes, and most of the pipe already exists.** The viewer already
follows a run file live (`swarm serve` streams new lines over server-sent
events). A bridge only has to write Claude Code's activity into a run file in
the same JSON-lines format the lab scripts use. Claude Code's **hooks** give
exactly the signals needed, including which subagent each tool call belongs to.
Two real limits need design work: the viewer's pacing (it can fall behind a
busy session) and model access on machines with no internet.

Facts below are from the Claude Code documentation as read on 2026-12-18
(hooks, sub-agents, headless, sessions, monitoring and Agent SDK pages). The
container this was written in has Claude Code 2.1.352, newer than every
version requirement mentioned. Nothing here has been tried against a live
session yet: verifying it is the first step of the plan.

## What we already have

- **Run files**: one JSON object per line, `{"ts": <seconds>, "type": ..., ...}`,
  appended by `swarm` (`labkit/lib/swarmkit/runs.py`, `append`).
- **Live stream**: `swarm serve` serves the viewer, `GET /api/runs` and
  `GET /api/runs/<name>/events` (server-sent events: a line is pushed whenever
  the run file grows).
- **Viewer**: `?run=<name>` follows a run live. It lays agents out by rule
  (root agents in a row, subagents on a ring round their parent), re-spaces
  events for watching, and since PR 24 draws a lap of the agent loop before
  each action.

So the bridge needs no new server and no new viewer route.

## Ways to observe a Claude Code session

| Source | Live? | Works for the interactive CLI? | Tells subagents apart? | Token counts | Verdict |
|---|---|---|---|---|---|
| **Hooks** (command hooks in settings) | yes, per event | yes | yes: tool events inside a subagent carry `agent_id` and `agent_type`; `SubagentStart` / `SubagentStop` fire | on the finished `Agent` call (`tool_response.usage`, `totalTokens`) | **Best fit** |
| `claude -p --output-format stream-json --verbose` | yes | no, headless only | yes: subagent messages carry `parent_tool_use_id`; `--forward-subagent-text` adds nesting depth | not guaranteed per message | Good for scripted demos |
| OpenTelemetry events (`CLAUDE_CODE_ENABLE_TELEMETRY=1`) | yes, after exporter batching | yes | yes: `agent_id` and `parent_agent_id` on events (v2.1.310+) | yes: `api_request` has input/output/cache tokens | Best for tokens, but needs an OTLP receiver |
| Transcript files (`~/.claude/projects/.../*.jsonl`, `subagents/agent-<id>.jsonl`) | tail-able | yes | yes | yes, but the format is documented as internal and may change | Avoid |
| Agent SDK (Python/TypeScript) | yes | no, it is our own program | yes: `SubagentStart`/`SubagentStop` hooks, `parent_tool_use_id` | yes | Most control, most work |

**Recommendation: hooks first.** They work in the normal interactive CLI a
student uses, need no extra service, and give per-event subagent identity.
Run them with `"async": true` so the viewer can never slow Claude Code down.

## The bridge: `swarm hook`

A new `swarm` subcommand that a hook calls. It reads the hook's JSON from
stdin, maps it to zero or more viewer events, and appends them to the current
run with the existing `runs.append`. It uses only the Python standard library,
like the rest of the kit.

Configuration a student adds (project `.claude/settings.json`, or a plugin's
`hooks/hooks.json`):

```json
{
  "hooks": {
    "SessionStart":  [{ "hooks": [{ "type": "command", "command": "swarm hook", "async": true }] }],
    "SubagentStart": [{ "hooks": [{ "type": "command", "command": "swarm hook", "async": true }] }],
    "SubagentStop":  [{ "hooks": [{ "type": "command", "command": "swarm hook", "async": true }] }],
    "PreToolUse":    [{ "hooks": [{ "type": "command", "command": "swarm hook", "async": true }] }],
    "PostToolUse":   [{ "hooks": [{ "type": "command", "command": "swarm hook", "async": true }] }],
    "Stop":          [{ "hooks": [{ "type": "command", "command": "swarm hook", "async": true }] }]
  }
}
```

### Mapping hook events to viewer events

`main` below is the session's own agent (the orchestrator). Inside a subagent,
tool events carry `agent_id`; outside, they do not.

| Hook event | Viewer events written |
|---|---|
| `SessionStart` | start a run named after the session; `agent_spawned` main, `orchestrator: true` |
| `PreToolUse` with `tool_name` `Agent` | `brief_sent` from the caller (`agent_id` or main) to the subagent, tokens ≈ words in `tool_input.prompt` |
| `SubagentStart` | `agent_spawned` `agent_id`, parent = the caller of the pending `Agent` call, name = `agent_type` (e.g. "Explore"), then `agent_status_changed` working |
| `PreToolUse` (any other tool) | `tool_call` agent = `agent_id` or main, tool = `tool_name` |
| `PostToolUse` with `tool_name` `Agent` | `result_returned` from the subagent to its caller, tokens from `tool_response.usage` / `totalTokens` |
| `PostToolUse` (other tools) | `context_changed` for the caller, if a size is worth showing |
| `SubagentStop` | `agent_finished` `agent_id` |
| `Stop` | `agent_status_changed` main idle (the turn is over) |

The viewer needs no changes for this mapping: every event above is one the
lab kit already records.

### Open questions to settle with a test run

1. **Linking a brief to its subagent.** `PreToolUse` for `Agent` has a
   `tool_use_id`, and `SubagentStart` has an `agent_id`, but the docs don't say
   `SubagentStart` carries the `tool_use_id`. If it doesn't, match them first
   in, first out per caller. That is exact for one subagent at a time, and a
   best guess when several start in the same instant.
2. **Full `SubagentStart` / `Stop` inputs.** The docs list the common fields
   but not every event-specific field. Record one real session's hook inputs
   as test fixtures before writing the mapping.
3. **Nested subagents.** If a subagent starts its own subagent, its `Agent`
   call carries its own `agent_id`, which gives the parent. The layout already
   handles rings within rings.
4. **Concurrent appends.** Async hooks may run in parallel. Appending one
   short line with a single `write` call in append mode is safe in practice
   on Linux. A lock file makes it certain.

## Real limits

1. **The viewer paces runs for watching.** It puts at least 1.2 s between
   events (`timings.live.stagger`). A real session can make dozens of tool
   calls a minute, so the picture would fall behind and stay behind. Options,
   smallest first:
   - write only what teaches (spawns, briefs, results, finishes) and leave
     ordinary tool calls out, or merge a burst into one;
   - add a "live" pacing mode that shortens the stagger when the queue grows
     and catches up to real time;
   - a "summary" mode that shows the subagent tree and counts, not every call.
2. **Learner machines have no internet.** Claude Code needs model access. This
   works only where the organisation provides Claude Code through an approved
   route (for example an internal gateway or a cloud provider it already
   uses). Otherwise it is an **instructor demo** on a machine with access,
   projected for the class, while learners keep the scripted labs.
3. **Privacy.** Hook inputs contain prompts, file paths and command text. The
   bridge should store only names, sizes and counts, never prompt text, so
   run files are safe to share and to show on a projector.
4. **Lesson-only pictures.** Harness rings, the screen and skills are lesson
   events today (`LESSON_ONLY`). A later step could draw a real session inside
   a harness (`UserPromptSubmit` → request, `Stop` → answer), but that is a
   design change, not needed for a first version.

## Step 1 results (2026-12-18)

A real session was recorded in this container (Claude Code 2.1.352, main agent
on Sonnet). The task made the main agent start two subagents in one message.
The cleaned recording is `labkit/sample/claude-session/hooks.jsonl`.

- **The brief-to-subagent link is exact.** The subagents were started in the
  background. The `Agent` call's PostToolUse arrived at once, and its
  `tool_response.agentId` named the new subagent. No first-in, first-out
  guessing is needed. `SubagentStart` can arrive a millisecond *before* that
  PostToolUse, so names are resolved over the whole recording.
- **A background subagent's result reaches the main agent after
  `SubagentStop`,** as a new `UserPromptSubmit` whose prompt is a
  `<task-notification>` naming the subagent and its `tool_use_id`. The main
  agent's `Stop` fires between, with `background_tasks` listing what is still
  running. That is a clean signal for "waiting".
- **`SubagentStop` carries `agent_transcript_path`** in the CLI too, not only
  in the SDK.
- **No live context size in hooks.** `context_window` holds only the window
  size (1,000,000). Word counts of briefs and results stand in for tokens, as
  in the labs. Real token counts are in stream-json (all 17 assistant
  messages carried `usage`; subagent ones carried `parent_tool_use_id`).
- **A denied tool** (the subagent tried `Bash`, which was not allowed) got a
  PreToolUse and no PostToolUse or failure hook.
- **Hook inputs hold full prompts, tool inputs and file contents.** The
  recorder keeps none of them.

Built on this branch from those findings:

- `swarm bridge settings | record | show | convert` (`labkit/lib/swarmkit/bridge.py`),
  with 18 tests on the real recording.
- `?run=NAME&pace=real` in the viewer: a run plays at the times it was recorded,
  and each step's notice gives its recorded time ("Recorded at +2.181 s.").
- Firing lines at real speed: a brief, result or message takes 0.7 s, not 1.6 s.
  It lights its line from sender to receiver, and its shape shows at the
  receiver as it lands (`scene/Pulse.tsx`, `pulseAt` in `scene/pulse.ts`). This
  happens only with `pace=real`; lessons and normal lab runs keep travelling
  packets, and the legend says which it is.
- The recording and its converted run ship in the kit as
  `sample/claude-session/`, so the replay works on machines without Claude Code.

What this is not yet: a *live* view. Recording happens live, but convert runs
afterwards. Making `record` also append run events as they happen needs a
small state file (each hook is a separate process), which is the next step.

## Step 2 results: live, with every layer (2026-12-18)

- **Live.** `swarm bridge record --run NAME` (from `swarm bridge settings --live NAME`)
  feeds each hook through the same state machine `convert` uses, keeping its
  state in a file between hook calls, under a lock. A real session was drawn
  live in this environment: the viewer, opened first, showed 4, 13, 21, 27 and
  28 events about two seconds apart while Claude Code ran. `swarm serve` now
  waits for a run that does not exist yet instead of refusing it, since a
  browser does not retry a stream that was refused.
- **Every layer.** A run recorded from Claude Code starts with a
  `harness_started` line describing the stack. The viewer draws it as the
  introduction does: caller and screen, harness ring, a fixed tool ring (Read,
  Glob, Grep, Edit, Write, Bash, WebFetch, Agent), the agents, the machine.
  Prompts come in through the screen (`request_received`), replies go out to
  it (`answer_sent`), starting a subagent is a call to the Agent tool, and
  subagents use the same tool ring. The frame is fixed round the main agent,
  so nothing moves as subagents join. Access links are off for runs, because
  what a real agent may use is not recorded. The screen draws bars of the
  right length, never words.
- **Rings ripple when hit:** the tool ring as a call reaches a tool, the
  harness ring as a request or answer passes the screen. This also works in
  the introduction lesson. Not in reduced motion.
- **Captions appear at once at real speed:** events came faster than the
  caption's rise-in animation, which left captions blank.
- **Known nit:** fixed labels (an agent's name, the machine's name) can touch,
  because only movable labels are pushed apart.

## Plan

Each step is a separate small change, as the rest of the project was built.

1. **Record.** Done (see "Step 1 results").
2. **`swarm hook`.** Map hook inputs to run events as in the table above,
   with unit tests on the fixtures and a contract test that the viewer can
   parse every line it writes. Add `swarm hook --print-settings` to print the
   settings snippet.
3. **Pacing.** Filter or merge tool calls by default (`--detail low|full`),
   then try the live pacing mode in the viewer if it is still needed.
4. **Lab 10 (optional).** "Watch a real agent": run Claude Code on a small
   task that uses subagents, predict the tree, then watch it.

**Effort.** Steps 1 and 2 are small: one Python module and its tests, no
viewer changes. Step 3 is small for filtering and moderate for live pacing.
The main risk is not the code. It is whether Claude Code is available on the
target machines, which the transfer team or IT would have to confirm.
