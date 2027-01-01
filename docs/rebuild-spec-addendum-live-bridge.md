# Addendum to the rebuild specification: watching a real Claude Code session

This addendum extends `docs/rebuild-spec.md`. That specification describes
the application as it stood after PR 26. This one describes everything added
since, up to PR 38 (main at `768a68e`). Together, the additions let a student
watch a real Claude Code session in the viewer, live or recorded, with every
layer of the harness stack drawn.

- Sections 1 to 12 cover PRs 27 to 34: the bridge, live drawing, pulses,
  ripples and tool bursts, the step list, the timing choice, and the two
  recorded sessions with their task and approach.
- Sections 13 to 16 cover PRs 35 to 38, added after the first classroom
  trial: real tokens, compaction, the tool tally, and keeping up with a live
  run.

Start with the change log just below to see what each PR added and where it
is specified. Section 3 gives the order to build it in, and section 11 lists
every file that changed.

The rules in "How to use this document" in the main specification apply here
too: use every given value exactly, record anything you had to guess in
`REBUILD-NOTES.md`, and keep the tests green at each step.

## Change log by PR

Each row is one merged pull request. "Sections" says where it is specified;
"Key files" names the files that carry the change (section 11 has the full
list).

| PR | What it added | Sections | Key files |
|---|---|---|---|
| 27 | The bridge: record, convert and show Claude Code hook events; live drawing with `--run`; firing lines at real speed; the harness stack in runs; ring ripples; instant captions. | 4, 5, 6, 7, 8.4 | `bridge.py`, `cli.py`, `server.py`, `pace.ts`, `layout.ts`, `pulseAt.ts`, `Pulse.tsx`, `ripples.ts`, `Harness.tsx` |
| 28 | The recorded session built into the site: `?view=claude-session` and its landing card. | 8.1 | `recordedSession.ts`, `useRun.ts`, `App.tsx`, `LandingPage.tsx`, `vite.config.ts` |
| 29 | Stronger firing lines and ring ripples. | 7.1, 7.2 | `Pulse.tsx`, `Harness.tsx`, `theme/effects.ts`, `theme/shapes.ts`, `theme/sizes.ts`, `theme/timings.ts` |
| 30 | The step list at the right edge. | 8.2 | `runSteps.ts`, `StepList.tsx`, `runScript.ts`, `PlayerFrame.tsx`, `styles.css` |
| 31 | The "Real time / Slowed down" choice. | 8.3 | `RunPlayer.tsx`, `App.tsx`, `styles.css`, `README.md` |
| 32 | This addendum (docs only). | all | `docs/rebuild-spec-addendum-live-bridge.md` |
| 33 | A single ring pulse per use, and a burst at the tool that was called. | 7.2 | `ripples.ts`, `Harness.tsx`, `theme/shapes.ts`, `formText.ts` |
| 34 | The task above the caption, the approach (phase) of each step, and the fan-out recorded session. | 8.1, 8.4, 9.2 | `runPhases.ts`, `CaptionPanel.tsx`, `recordedSession.ts`, `sample/claude-fanout/*` |
| 35 | Real tokens in the context rings, resumed sessions, Resume and Waiting phases, WebSearch on the ring, labels for tools off the ring. | 13 | `bridge.py`, `runs.py`, `runEvents.ts`, `layout.ts`, `captions.ts`, `runPhases.ts`, `sceneLabels.ts` |
| 36 | The compaction picture: the ring squeezes and drains to the new size. | 14 | `bridge.py`, `runEvents.ts`, `sceneAt.ts`, `sceneState.ts`, `ContextRing.tsx`, `forms.ts`, `LegendIcon.tsx` |
| 37 | The "Tools used" tally panel. | 15 | `tally.ts`, `ToolTally.tsx`, `RunPlayer.tsx`, `styles.css` |
| 38 | Keeping up with a live run: skip quiet time, catch up after bursts. | 16 | `catchUp.ts`, `playback.ts`, `RunPlayer.tsx`, `theme/timings.ts` |
| 41 | Ring pulses and tool bursts stay visible in Low-effects mode: solid tubes with a soft halo stand in for the glow. | 7.2 | `scene/Harness.tsx`, `theme/shapes.ts` |
| 44 | A session still going opens in Real time at its newest event, also after a reconnection. | 17 | `opening.ts`, `RunPlayer.tsx`, `App.tsx`, `theme/timings.ts` |
| 45 | Errors: failed, interrupted and refused tool calls, and turns ended by an API error, are recorded, drawn and counted. | 18 | `bridge.py`, `runEvents.ts`, `captions.ts`, `runSteps.ts`, `tally.ts`, `sceneAt.ts`, `SceneView.tsx`, `theme/shapes.ts` |
| 46 | Web pages that answer with an error, such as 404, count as a failed WebFetch. | 18 | `bridge.py`, `runEvents.ts`, `captions.ts` |
| 47 | `swarm report`: failures, tool times and working time per agent, in the terminal. | 19 | `report.py`, `cli.py`, `bridge.py`, `runEvents.ts`, `stream.ts` |
| 48 | The same report in the viewer, behind a Report button. | 19 | `ReportButton.tsx`, `report.ts`, `server.py`, `sample/*/report.json` |
| 51 | Lesson 10 and the gate: each tool call is allowed, refused or asked about before it runs. Lessons only; PR 52 adds live runs. | 20 | `lesson10.ts`, `scene/gatedCall.ts`, `scene/Gate.tsx`, `scene/Icons.tsx`, `scene/Tool.tsx`, `SceneView.tsx`, `lessons/types.ts`, `sceneAt.ts`, `validate.ts`, `theme/shapes.ts`, `theme/sizes.ts` |
| 52 | The gate in live sessions: a call that was not allowed stops at the gate instead of breaking at its tool. | 18, 20 | `live/runScript.ts` (`refusedCalls`), `live/layout.ts`, `sceneAt.ts`, `forms.ts`, `scene/gatedCall.ts` (`gatePoint`), `scene/Gate.tsx`, `scene/Tool.tsx`, `SceneView.tsx`, `sceneLabels.ts`, `ripples.ts`, `lessons/types.ts` |
| 53 | Lab 10, Set the gate: learners write rules for a gate and watch it refuse calls. A lab run can now have a harness. | 21 | `labs/10-gate/`, `swarmkit/runs.py`, `swarmkit/cli.py`, `tests/contract.jsonl`, `tools/make_lab_data.py`, `live/runEvents.ts`, `live/about.ts`, `live/opening.ts`, `live/layout.ts`, `live/captions.ts`, `sceneAt.ts`, `theme/timings.ts` |
| 54 | Lab 10's notebook. The capstone's notebook is now `11-capstone`. | 21 | `notebooks/src/10_gate.py`, `notebooks/src/11_capstone.py`, `tests/test_notebooks.py` |
| 55 | `pulse.ts` is now `pulseAt.ts` and `toolTally.ts` is now `tally.ts`, so no two files differ only by capitals. Lessons 0, 1 and 9 say what a token is, what compaction is, and that context is read again on every lap. Lessons 1 and 9 are longer, to leave time to read it. | 7.1, 15 | `scene/pulseAt.ts`, `live/tally.ts`, `src/fileNames.test.ts`, `lesson0.ts`, `lesson1.ts`, `lesson9.ts` |
| 56 | An observation sheet for trying the course with a beginner. Docs only. | | `docs/beginner-trial-sheet.html`, `docs/beginner-trial-sheet.pdf`, `docs/instructor-guide.md` |
| 57 | Fixes from a student test: an unfinished lab 10 run is not counted, refused calls are "asked for" and not "used", runs are framed clear of the right-hand panels, and the introduction no longer assumes an earlier course. | 22 | `labs/10-gate/check.sh`, `labs/10-gate/run.sh`, `labs/check-lib.sh`, `live/captions.ts`, `live/runPhases.ts`, `live/runSteps.ts`, `live/runScript.ts`, `scene/freeArea.ts`, `Stage.tsx`, `useCovered.ts`, `PlayerFrame.tsx`, `Legend.tsx`, `intro.ts`, `lesson1.ts` |
| 58 | Next in a lesson plays the step and stops at its end. | 23 | `timeline/playback.ts`, `theme/timings.ts`, `LessonPlayer.tsx`, `Transport.tsx` |
| 59 | Lab kit and guide fixes from the full student test: Ctrl and C stops the agents too, clearer advice for plan mistakes, and the gate checks the question it is asked. | 24 | `labs/04-parallel/serial.sh`, `labs/04-parallel/parallel.sh`, `labs/06-baton/run.sh`, `labs/06-baton/peer.sh`, `labs/07-race/run.sh`, `labs/09-cost/run.sh`, `labs/10-gate/gate.sh`, `lib/swarmkit/plan.py`, `notebooks/swarmlab.py`, lab READMEs, `docs/learner-setup.md` |
| 60 | Viewer and lesson fixes from the full student test: approach names that fit lab runs, step numbers that match the events, and Next and Previous while playing. | 25 | `live/runPhases.ts`, `live/runScript.ts`, `live/runSteps.ts`, `StepList.tsx`, `ReportButton.tsx`, `timeline/playback.ts`, `theme/timings.ts`, `ui/wholeWords.ts`, `CaptionPanel.tsx`, `ui/formText.ts`, `styles.css`, `lesson1.ts`, `lesson3.ts`, `lesson5.ts`, `lesson7.ts` |
| 61 | Instructions for an agent that tests the course as a student. Docs only. | | `docs/student-test-agent.md`, `docs/instructor-guide.md`, `README.md` |
| 62 | Lesson 1 stops to ask what will happen next. | 26 | `lessons/types.ts`, `lesson1.ts`, `timeline/playback.ts`, `CaptionPanel.tsx`, `LessonPlayer.tsx`, `styles.css`, `docs/student-test-agent.md` |
| 63 | The beginner trial sheet records how the learner answered lesson 1's question. Docs only. | | `docs/beginner-trial-sheet.html`, `docs/beginner-trial-sheet.pdf`, `docs/instructor-guide.md` |
| 64 | Every lesson stops once to ask what will happen next. | 26 | `lessons/lesson0.ts` to `lesson10.ts`, `lessons/intro.ts`, `lessons.test.ts`, `docs/instructor-guide.md`, `docs/screenshots/predict-all-lessons.jpg` |

## Contents

1. What the feature does
2. How it fits together
3. Integration order (do the steps in this order)
4. Lab kit: the bridge (`swarm bridge`)
5. Lab kit: other changes
6. Viewer: data model and runs
7. Viewer: pictures (pulses, ripples, the harness in runs)
8. Viewer: pages and controls (recorded session, step list, timing choice)
9. Acceptance tests
10. Verifying end to end
11. Files to port
12. Known limits
13. Real tokens, resumed sessions and tools off the ring
14. Compaction
15. Tool tally
16. Keeping up with a live run
17. How a run opens
18. Errors
19. The session report
20. The gate (lesson 10)

## 1. What the feature does

- **The bridge.** Claude Code runs a command on each hook event. `swarm
  bridge record` is that command. It keeps only what the viewer needs (event
  names, agent ids and types, tool names, timings and word *counts*), never
  prompt text, file contents, commands or paths. With `--run NAME`, it also
  writes viewer events into that run as each hook arrives, so the session is
  drawn **live**. `swarm bridge convert` turns a recording into a run
  afterwards, and `swarm bridge show` prints a recording as a timeline.
- **Every layer.** A run recorded from Claude Code is drawn with the full
  harness stack from the introduction lesson:
  - "you" and the screen at the top;
  - the "Claude Code" harness ring;
  - a fixed tool ring (Read, Glob, Grep, Edit, Write, Bash, WebFetch, Agent);
  - the agents;
  - the machine below.

  Prompts come in through the screen and replies go back to it. Starting a
  subagent is a call to the Agent tool, and subagents use the same tool ring.
- **Real time and slowed down.** A run can play at its recorded times ("Real
  time", with briefs and results *firing* along their lines) or re-spaced
  ("Slowed down", with packets travelling as in the lessons). Learners switch
  between the two on the page.
- **Ring pulses and tool bursts.** A harness ring pulses once when it is
  used: the tool ring when a call reaches a tool, and the harness ring when a
  request or answer passes the screen. The tool that was called also bursts,
  sending flat rings out from itself. This happens in lessons too.
- **The step list.** Run pages show a numbered list of what has happened at
  the right edge, one plain sentence per step, with its recorded time.
- **Recorded sessions in the site.** `?view=claude-session` (two subagents)
  and `?view=claude-fanout` (fan-out to four subagents and back in) replay real
  recorded sessions built into the bundle. They work on a static host with no
  lab kit, such as a review preview.
- **Task and approach at the top.** A recorded session shows its task
  above the caption. Every run names its approach beside the step number
  ("Event 12 of 43 · In parallel"). Sessions recorded from a harness also
  explain that approach in "What to notice".

## 2. How it fits together

```
Claude Code (CLI)
   | hook events as JSON on stdin (async command hooks)
   v
swarm bridge record [--run NAME]          (labkit/lib/swarmkit/bridge.py)
   |-- clean(): keep names, ids, tools, timings, word counts only
   |-- append the cleaned record to ~/swarm-runs/claude-hooks.jsonl
   '-- with --run: Bridge.feed(record) -> run events -> append to ~/swarm-runs/NAME.jsonl
                    (state kept in ~/swarm-runs/.NAME.bridge.json between hook calls)
   v
swarm serve  (unchanged, except that it now waits for a run that does not exist yet)
   | server-sent events: every line of the run file, then each new line
   v
viewer ?run=NAME&pace=real
   parseRunLine -> scriptFromRun(run, pace) -> layoutRun (+ harness stack)
                -> paceRun (real or watch) -> runSteps (step list)
   -> sceneAt -> SceneView (+ Pulse, ripples) and PlayerFrame (+ StepList, timing choice)
```

The recording keeps the order in which hooks *arrived*. Every hook is a
separate process, so the live path keeps its state in a file and takes a lock.

## 3. Integration order

Each step ends with its tests passing.

1. **Kit, bridge recorder and converter** (section 4, without `--run`):
   `clean`, `record`, `read_log`, `Bridge.feed`, `to_events`, `convert`,
   `timeline`, `settings`, and the `swarm bridge` subcommands. Add the cleaned
   sample recording and its converted run (section 11), and the tests in
   section 9.1.
2. **Viewer, real-time pacing** (section 6.3): `paceRun(events, 'real')`,
   `scriptFromRun(run, pace)`, the "Recorded at +N s." notice, and
   `?run=NAME&pace=real`.
3. **Viewer, firing lines** (section 7.1): `layout.pulses`, `pulseAt`,
   `Pulse`, short travel for pulsed events, and legend wording.
4. **Kit, live drawing** (section 4.6): `record --run`, `draw_live`, state
   file and lock, `settings --live`. Then **`swarm serve` waits for runs that
   don't exist yet** (section 5.2).
5. **The harness stack in runs** (sections 4.4, 6.1, 6.2 and 7.3): the
   `harness_started`, `request_received` and `answer_sent` run lines, the
   fixed tool ring, blurred screen text and the stack camera.
6. **Ring pulses and tool bursts** (section 7.2), in lessons and runs.
7. **Instant captions at real speed** (section 8.4).
8. **The recorded session in the site** (section 8.1) and its landing card.
9. **Stronger pulses and ripples.** Use the values in sections 7.1 and 7.2,
   which are already the final, stronger ones.
10. **The step list** (section 8.2).
11. **The "Real time | Slowed down" choice** (section 8.3).
12. **The task and the approach** (sections 8.1 and 8.4): `runPhases`, the
    task line above the caption, the phase beside each step, and the fan-out
    recorded session (`?view=claude-fanout`).
13. **Real tokens, resume and tools off the ring** (section 13). Kit first:
    `window` and `context` in `record()`, and the `context_changed` lines
    with `measured` and `budget`. Then the viewer: `budget` in `layoutRun`,
    the captions, the Resume and Waiting phases, WebSearch on the ring, and
    `toolTag`. Re-convert both samples, because WebSearch changes the ring.
14. **Compaction** (section 14). Kit first: `PreCompact` and `PostCompact`,
    `await_compaction`, and `context_tokens` stopping at a boundary. Then the
    viewer: `compacted`, `squeeze`, the `compaction` form and its legend icon.
15. **Tool tally** (section 15): `toolTally` with its tests, then
    `ToolTally`, its CSS, and the `aside` in `RunPlayer`.
16. **Keeping up with a live run** (section 16): `boost` in the playback
    store, `catchUp.ts` with its tests, then the two effects in `RunPlayer`
    and the "Catching up" note.
17. **Docs** (section 11, "Documentation"), then the end-to-end checks in
    section 10.

## 4. Lab kit: the bridge (`swarm bridge`)

Module `labkit/lib/swarmkit/bridge.py`. Python 3.9 standard library only.

### 4.1 Constants

```python
MAIN = "main"
EVENTS = ("SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse",
          "SubagentStart", "SubagentStop", "Stop", "SessionEnd")
AGENT_TOOLS = ("Agent", "Task")   # "Task" is the tool's name before Claude Code 2.1.63
NOTIFICATION = re.compile(r"^\s*<task-notification>")
DEFAULT_LOG = "claude-hooks.jsonl"
HARNESS = "claude"
TOOLS = ["Read", "Glob", "Grep", "Edit", "Write", "Bash", "WebFetch", "Agent"]
STACK = {"label": "Claude Code", "caller": "you", "machine": "this computer", "tools": TOOLS}
```

`TOOLS` is fixed, so no tool on the ring ever moves when a new one is first
used. Other tools (connectors, skills, plugins) are still drawn, as a beam
beside the agent that used them.

### 4.2 What the hooks give (observed with Claude Code 2.1.352)

- Every hook input has `hook_event_name`, `session_id`, `cwd` and
  `transcript_path`. Tool events add `tool_name`, `tool_input`,
  `tool_use_id`, and on PostToolUse `tool_response` and `duration_ms`.
- Tool events inside a subagent carry `agent_id` and `agent_type`. The main
  agent's carry neither.
- The `Agent` tool starts a subagent. Its `tool_input` has `description`,
  `prompt` and `subagent_type`. Its PostToolUse `tool_response` has `agentId`
  (the new subagent's id) and `isAsync`. Background subagents get this
  response at once.
- `SubagentStart` can arrive a millisecond *before* that PostToolUse.
- A background subagent's result reaches the main agent after
  `SubagentStop`, as a new `UserPromptSubmit` whose prompt starts with
  `<task-notification>`.
- `Stop` (main agent) and `SubagentStop` carry `last_assistant_message` and
  `background_tasks` (a list of `{id, status, ...}`).
- `SubagentStop` also carries `agent_transcript_path`. The bridge does not
  use it.
- `context_window` holds only the window size, so there is **no live context
  usage** in hooks. Word counts stand in for tokens, as in the labs.
- A tool the session may not use gets a PreToolUse and no PostToolUse.
- `SessionStart` has `source`: `startup`, `resume`, `clear` or `compact`.

### 4.3 `clean(hook, received) -> dict`

This decides what a recording keeps. Start from
`{"recv": round(received, 3), "event": hook_event_name}`, then:

- Copy these keys if present and not None: `agent_id`, `agent_type`,
  `tool_name`, `tool_use_id`, `duration_ms`, `source`.
- `UserPromptSubmit`: if the prompt matches `NOTIFICATION`, set
  `notification: true`; otherwise set `words` to the word count of the prompt.
- If `tool_name` is in `AGENT_TOOLS`:
  - set `description` to `tool_input.description` (first 40 characters);
  - set `subagent_type`;
  - set `words` to the word count of `tool_input.prompt`;
  - on PostToolUse, set `started` to `tool_response.agentId` and
    `background` to `bool(tool_response.isAsync)`.
- `Stop` and `SubagentStop`: set `words` to the word count of
  `last_assistant_message`, and `running` to the ids in `background_tasks`
  whose `status` is `running`.

Words are counted as in the labs (`runs.count_words`, split on whitespace).
Nothing else is kept. A cleaned record never contains prompt text, tool
input, file contents, `cwd` or paths.

### 4.4 `Bridge`: one hook record at a time

A small state machine. The same code runs live (state saved in a file between
hook calls) and afterwards in `to_events(records)` (fed in order). That makes
live and converted runs identical. **Nothing already written is ever
changed:** a subagent is named when it starts.

State (all JSON-serialisable, for the state file):

- `started_main` (bool);
- `names`: subagent id to run name;
- `callers`: subagent id to the name of who started it;
- `calls`: list of `{tool_use_id, caller, words, label, type, agent}`, one per
  Agent call, where `agent` is filled once matched;
- `finished`: list of subagent ids;
- `count`: subagents named so far.

`feed(record)` returns run events. Each is stamped `ts = record.recv`.

1. **First record of all**, whatever it is: emit
   `{"type":"harness_started","harness":"claude", **STACK}`, then
   `{"type":"agent_spawned","agent":"main","orchestrator":true,"budget":500}`.
2. **`UserPromptSubmit`:**
   - if it isn't a notification, emit
     `request_received {harness:"claude", agent:"main", tokens: words}`;
   - always emit `agent_status_changed main working`.
3. **`PreToolUse` with an Agent tool:**
   - emit `tool_call {agent: caller, tool: tool_name}`. The caller is the
     subagent's name if the record has `agent_id`, else `main`;
   - append a call entry with the caller, `words`, `label = description` and
     `type = subagent_type`.
4. **`PostToolUse` with an Agent tool and `started`:** set `agent = started`
   on the call with that `tool_use_id`, if it isn't matched yet.
5. **`SubagentStart`** for an id not yet named:
   - find its call: the one whose `agent` is this id, or else the *oldest
     unmatched* call whose `type` equals the record's `agent_type` (or has no
     type), which then becomes matched;
   - name it from the call's label, else the agent type, else
     `subagent-N`. Slugify: replace runs of characters outside `[A-Za-z0-9_-]`
     with `-`, strip `-` and `_` from the ends, cut to 40 characters. Keep it
     unique against `main` and earlier names by adding `-2`, `-3` and so on;
   - emit `agent_spawned {agent: name, parent: caller, budget: 500}`, then
     `brief_sent {from: caller, to: name, tokens: call.words}`, then
     `agent_status_changed {agent: name, status: "working"}`.
6. **`PreToolUse`, any other tool:**
   - ignore it if it comes from a subagent never seen to start;
   - otherwise emit `tool_call {agent: caller name or main, tool}`.
7. **`SubagentStop`** for a named subagent not yet finished: emit
   `result_returned {from: name, to: its caller, tokens: words}` and
   `agent_finished {agent: name}`.
8. **`Stop`** with no `agent_id` (the main agent):
   - if `words` > 0, emit `answer_sent {harness:"claude", agent:"main", tokens: words}`;
   - then emit `agent_status_changed main` with status `waiting` if `running`
     is non-empty, else `idle`.
9. **`SessionEnd`:** emit `agent_finished main`.

`to_events(records)` creates a fresh `Bridge`, feeds every record and
concatenates the events. `read_log(path)` reads a recording, skips lines that
aren't records (they need a numeric `recv` and an `event` in `EVENTS`), and
sorts by `recv`.

### 4.5 Recording, converting, showing

- **`log_path()`** is `$SWARM_BRIDGE_LOG`, or `claude-hooks.jsonl` in the runs
  folder (`$SWARM_RUNS` or `~/swarm-runs`).
- **`record(stdin_text, received=None, path=None, run=None)`:**
  - parse the JSON, and ignore anything that isn't an object with an event
    in `EVENTS`;
  - `clean()` it, with the received time = now;
  - append one compact JSON line to the log under an exclusive `fcntl.flock`;
  - if `run` is given, also call `draw_live` (section 4.6);
  - **never raise.** Catch everything and return None, because a hook must
    not disturb the session it watches. The CLI always exits 0.
- **`convert(log, name, replace=False)`:**
  - `runs.new_run(name, replace)`;
  - write every event of `to_events(read_log(log))` as compact JSON lines
    (keep their `ts`);
  - return the count.
- **`timeline(records)`:** one line per record:
  `f"{recv - first:8.3f}s  {event:<17} {compact JSON of the other keys}"`, or
  "The recording is empty."
- **`settings(live=None)`:**
  - returns `{"hooks": {E: [{"hooks": [{"type": "command", "command": C, "async": true}]}] for E in EVENTS}}`;
  - `C` is `swarm bridge record`, or `swarm bridge record --run LIVE`.

### 4.6 Live drawing: `draw_live(record, run)`

1. Check the run name (`runs.check_name`). Create the runs folder.
2. Take an exclusive `flock` on `runs_dir/.RUN.bridge.lock`. Hooks run in
   the background and can arrive together.
3. **Fresh start** if the record is `SessionStart` with `source` absent,
   `startup` or `clear`, or if the run file doesn't exist. In that case run
   `runs.new_run(run, replace=True)` and begin with empty state. Otherwise
   load the state from `runs_dir/.RUN.bridge.json`; if it's unreadable, start
   empty. A resumed session (`source: resume`) carries on.
4. `events = Bridge(state).feed(record)`.
5. Append the events to the run file under a `flock`.
6. Write the new state.

### 4.7 CLI (`labkit/lib/swarmkit/cli.py`)

Subcommand `bridge`, with a required action:

| Action | Arguments | Does |
|---|---|---|
| `settings` | `--live RUN` (optional; name checked) | prints `settings(live)` as indented JSON |
| `record` | `--run RUN` (optional) | `record(stdin, run=RUN)`; always exit 0 |
| `show` | `[log]` | prints `timeline(read_log(log))` |
| `convert` | `name [log] [--replace]` | `convert`, then prints `Wrote N events to run 'NAME'. Watch it at real speed: http://localhost:8000/?run=NAME&pace=real` |

`log` defaults to `log_path()`. If the file is missing, report the error
(`swarm: There is no recording at PATH. Record a session first: see swarm
bridge settings`) and exit 1.

## 5. Lab kit: other changes

### 5.1 `runs.py`: `swarm show` totals

`request_received` adds its `tokens` to its agent, as `tool_call`,
`memory_read` and `retry` do, because the viewer counts a request when it
arrives.

### 5.2 `server.py`: wait for a run that doesn't exist yet

`GET /api/runs/NAME/events` used to answer 404 for an unknown run, and
browsers never retry a refused event stream. Now:
- a name that `runs.NAME` doesn't match still gets 404, with "There is no run
  called 'NAME'.";
- any valid name opens the stream and waits. The existing polling loop
  already handles a missing file and sends the lines once the run appears.

This lets the student open the live page *before* starting Claude Code.

## 6. Viewer: data model and runs

### 6.1 Types (`lessons/types.ts`)

Add to `HarnessLayout`:
```ts
/** Draw the faint links from each agent up to the tools it may use (default true). Runs turn them off: what a real agent may use is not recorded. */
access?: boolean;
```
Add to `Layout`:
```ts
/** Draw briefs, results and messages as a quick pulse along their line, ending in the packet's shape, instead of a packet travelling. Set for runs replayed at real speed, so the picture keeps up. */
pulses?: boolean;
```

### 6.2 Run files (`live/runEvents.ts`)

- `LESSON_ONLY` becomes `['harness_stopped', 'harness_folded',
  'skill_loaded', 'agent_turn', 'tools_granted']`. Three events become legal
  in runs:
  ```ts
  harness_started: { harness: 'text' },
  request_received: { harness: 'text', agent: 'agent', tokens: 'count' },
  answer_sent: { harness: 'text', agent: 'agent', tokens: 'count' },
  ```
- New type `RunHarness { label: string; caller: string; machine?: string; tools: string[] }`.
- `RunEvent` gets `harness?: RunHarness`. In `parseRunLine`, for
  `harness_started`: if `label` and `caller` are non-empty strings and `tools`
  is an array with at least one non-empty string, set `event.harness`, adding
  `machine` if it's a non-empty string.
- Example line:
  `{"ts":1,"type":"harness_started","harness":"claude","label":"Claude Code","caller":"you","machine":"this computer","tools":["Read","Bash"]}`
- `pace.ts` `partsOf`: `harness_started` has no actors and keeps no one busy.
- New captions (`live/captions.ts`):
  - `harness_started`: "The harness starts: the person calls it from the
    screen at the top, and its tools sit on the ring below."
  - `request_received`: "A request of N tokens comes in from the screen to AGENT."
  - `answer_sent`: "AGENT answers on the screen with N tokens."

  Write "token" when N is 1.

### 6.3 Run script (`live/runScript.ts`, `live/pace.ts`, `live/layout.ts`)

- **`type Pace = 'watch' | 'real'`.** `paceRun(events, pace = 'watch')`. In
  real mode, `t_i = leadIn + max(0, ts_i - ts_0)`, with nothing re-spaced.
  (`timings.live.leadIn` is 0.5.) Watch mode is unchanged.
- **`scriptFromRun(run, pace = 'watch')`:**
  - **Layout.** Use `layoutRun(usable)`; in real mode, add `pulses: true`.
  - **Pulsed events.** In real mode, events of type `brief_sent`,
    `result_returned`, `message_sent`, `request_received` and `answer_sent`
    get `duration = timings.pulse.travel` (0.9 s).
  - **Screen text.** `request_received` and `answer_sent` get
    `text = blurred(tokens, max)`, where max is
    `sizes.live.requestChars` (44) or `answerChars` (88). The screen shows
    bars of the right length, never words.
  - **`blurred(words, max)`:** words made of `x`, with lengths cycling
    `[4, 2, 6, 3, 5, 7, 3, 4]`, joined by single spaces. Emit
    `max(1, words)` of them, stopping before the total would exceed `max`.
  - **Camera.** If the layout has a harness, every step's camera is
    `view(x, z, max(distance, sizes.live.stackDistance /*20*/), STACK_LIFT /*2.6*/)`,
    using the `frameAgents` centre and distance.
  - **Notice.** In real mode, every step's notice starts with
    `Recorded at +S.SSS s.` (seconds since the first usable event, 3
    decimals). Any overflow notice follows after a space.
  - **Step list.** The result gains `list: runSteps(usable, times)`
    (section 8.2).
- **`layoutRun`:** after placing agents, if any event is `harness_started`
  with `harness` set, add one `HarnessLayout`:
  ```ts
  { id: body.harness, label, around: all agent ids,
    shelf: tools.map(name => ({ name, kind: 'tool' })), ports: true,
    caller: { kind: 'person', name: caller }, machine (if any),
    extent: { min: [cx - R, cz - R], max: [cx + R, cz + R] }, access: false }
  ```
  `[cx, , cz]` is the *first* agent's position and
  `R = sizes.live.harnessReach` (6.6). The frame is fixed, so nothing moves
  as subagents join.

## 7. Viewer: pictures

### 7.1 Firing lines (`scene/pulseAt.ts`, `scene/Pulse.tsx`)

Only when `layout.pulses` is set, for packets of kind `brief`, `result` and
`message`.

Theme values:
- `timings.pulse = { travel: 0.9 }`
- `shapes.pulse = { sweep: 0.55, length: 0.45, land: 0.45, samples: 24 }`
- `sizes.pulse = { width: 6, halo: 16, head: 0.13 }` (widths in pixels, head
  as a radius in scene units)
- `look.opacity.pulse = 1`, `look.opacity.pulseHalo = 0.35`

The pure function `pulseAt(progress)` returns `{ tail, head, mark }`, with
`p` clamped to [0, 1]:
```
front = p / sweep
head  = min(1, front)
tail  = min(1, max(0, front - length))
mark  = p < land ? 0 : sin(PI * (p - land) / (1 - land))
```

`<Pulse kind route fade progress resultRadius>`:

- **Colour:** `brief` uses `palette.brief`, `result` uses `palette.result`,
  `message` uses `palette.peer`.
- **The line:** sample `samples + 1` points along the route from `tail` to
  `head`, using `alongRoute`. Draw a halo `Line` (width `halo`, opacity
  `pulseHalo`), then a core `Line` (width `width`, opacity `pulse`).
- **The head:** while the pulse is moving (`head > tail` and `head < 1`),
  draw a sphere of radius `head` at `alongRoute(route, head)` with
  `Glow colour strength = look.glow.packet`.
- **The landing:** at the route's end, show the packet's own shape with
  opacity `mark`: `BriefPacket`, `ResultPacket` (with `resultRadius`) or
  `PeerPacket`. The kind is never told by colour alone.
- **Reduced motion** (`fade` defined): `tail = 0`, `head = 1`,
  `mark = fade`, and the lines' opacities are multiplied by `fade`.
- **The route:** `packetRoute(...) ?? ends`. For a message it's the peer arc,
  `arcPoints(ends[0], ends[1], sizes.tether.peerArcLift, shapes.detail.peerArc)`.

Legend wording when `pulses` is set (`ui/formText.ts`, `PULSE_TEXT`); for
every other form the normal text is used:
- Brief: "a white pulse along the line, ending in a document"
- Result: "a green pulse along the line, ending in a block"
- Message: "a pink pulse along an arc, ending in a round packet"

`Legend` takes `pulses?: boolean`, and `PlayerFrame` passes `layout.pulses`.

### 7.2 Ring pulses and tool bursts (`scene/ripples.ts`, `RingPulse` and `ToolBurst` in `scene/Harness.tsx`)

When a layer is used, the whole ring **pulses once**. When a tool is called,
**that tool bursts**: flat rings spread out from it.

Theme values:
- `shapes.ripple = { share: 0.7, bright: 3.5, burst: { echoes: 3, echoGap: 0.22, from: 0.2, to: 1.0, width: 1.6, segments: 48 }, noBloom: { core: 0.085, halo: 0.24, haloOpacity: 0.35, burst: 0.04, tubeSides: 8 } }` (`noBloom` from PR 41)
- `look.opacity.ripple = 1`, `look.opacity.rippleEcho = 0.7`

`ripplesAt(scene, layout) -> { harness, y, u, at? }[]` (pure), where
`phase(progress, hit) = (progress - hit) / share`, kept only if it's in
[0, 1):

- **Tool calls:** skip calm ones. If the calling agent's harness has the tool
  on its shelf, let `at = shelfToolFor(...)` (the tool's position). Add
  `{ y: sizes.harness.tools, u: phase(call.progress, shapes.toolRound.up), at }`.
- **Packets:** skip calm ones (`fade` defined). For a packet from or to an
  `@in` or `@out` station whose route has at least 3 points (caller, screen,
  agent):
  - `s = |r0 - r1| / (|r0 - r1| + |r1 - r2|)`;
  - the hit is `s * shapes.pulse.sweep` when `layout.pulses` is set, else `s`;
  - add `{ y: sizes.harness.slab, u: phase(packet.progress, hit) }`, with no
    `at`.

`SceneView` computes the ripples once and passes each harness its own, via
`<Harness ripples>`. For each one, draw:
- **`RingPulse({ frame, y, u, show })`:** with `swell = sin(PI * u)`, draw
  the full ring at the ring radius in `palette.white`, width
  `ringWidth * (1 + (bright - 1) * swell)`, opacity
  `ripple * swell * show`. It swells and settles once, with no echo rings.
- **`ToolBurst({ at, u, show })`**, only when `at` is set: for `i` from 0 to
  `burst.echoes - 1`, `e = u - i * burst.echoGap`. If `e` is in (0, 1), draw
  a flat circle (in the horizontal plane at `at.y`) centred on `at`:
  - radius `burst.from + (burst.to - burst.from) * e`, with `burst.segments`
    sides;
  - colour white, width `ringWidth * burst.width`;
  - opacity `rippleEcho * (1 - e) * show`.

**Low-effects mode (PR 41).** Low-effects mode has no bloom and no
antialiasing, so a wide see-through line speckles and nothing glows. When
`useEffectsSettings().bloom` is false (`Harness` reads it once and passes
`bloom` down), draw the same shapes as solid tubes instead of lines: a
`torusGeometry(radius, thickness, noBloom.tubeSides, segments)` lying flat
(rotation x = -PI/2), `meshBasicMaterial` white, `transparent`,
`depthWrite={false}`, skipped when thickness or opacity is 0.
- `RingPulse`: a halo tube, thickness `noBloom.halo * swell`, opacity
  `noBloom.haloOpacity * swell * show`, then a core tube, thickness
  `noBloom.core * swell`, opacity `ripple * swell * show`. The halo stands in
  for the bloom glow.
- `ToolBurst`: each echo is a tube of thickness `noBloom.burst` at the same
  radius and opacity as above.

Reduced motion still turns ripples off in both modes (`ripplesAt` skips calm
calls).

The legend's harness entry becomes: "rings over its agents, tools branching
off the lower one; a ring pulses when it is used and a tool bursts when it is
called; the dashed ring under them is the machine the tools act on".

### 7.3 The harness in runs (`scene/SceneView.tsx`)

- Skip access links for harnesses whose layout has `access: false`.
- The tool round trip, machine, screen and caller then work exactly as in the
  introduction lesson. Tools not on the ring keep the old beam beside the
  agent.

## 8. Viewer: pages and controls

### 8.1 The recorded session in the site

- **`live/recordedSession.ts`:**
  - imports `labkit/sample/claude-session/run.jsonl` as raw text
    (`?raw`), parses it with `parseRunLine` and keeps the good lines;
  - exports `RECORDED_SESSION = { name: 'claude-session', address: '?view=claude-session', title: 'A real Claude Code session', blurb, events }`
    and `recordedSeconds(events)` (last `ts` minus first);
  - the blurb, verbatim: "Recorded from Claude Code with swarm bridge and
    replayed at the speed it happened. Its main agent starts two subagents,
    which work at the same time on the same tools. The screen shows words as
    bars: the recording keeps no text."
- **`vite.config.ts`:** add `server: { fs: { allow: ['..'] } }`, so the dev
  server may read the sample from outside `visualizer/`.
- **`useRun(name, follow = true)`:** when `follow` is false, it opens no
  event stream.
- **`RunPlayer`** gains `recorded?: { events, title, blurb }`:
  - it streams nothing, and uses `{ state: 'live', events, skipped: 0, generation: 0 }`
    as its stream;
  - the title is `recorded.title`, and the paragraph is `recorded.blurb`;
  - the status line is "A recorded session: N events."
- **`App`:** `?view=claude-session` renders
  `<RunPlayer name="claude-session" pace={pace} recorded={RECORDED_SESSION} />`.
- **The `pace` parameter:** `real` or `watch`; anything else, or nothing, is
  passed on as undefined, and the run decides (section 17). `?run=` passes it
  too. The recorded session opens **slowed down** unless the address says
  `&pace=real`.
- **Landing page:** a section "A real session" between "Lessons" and "My
  runs", with one card linking to the address:
  - label: "Recorded · {round(recordedSeconds)} seconds at real speed";
  - name: the title;
  - text: "The same pictures, drawn from a real Claude Code session: every
    layer of the harness, and two subagents working at once."

### 8.2 The step list (`live/runSteps.ts`, `live/StepList.tsx`)

- **`RunStep { n, text, at /*play time*/, recorded /*seconds after first event*/ }`.**
- **`runSteps(events, times)`** groups *consecutive* events whose `ts`
  differ by less than 1e-6 into one step, numbered from 1, with `at` = the
  group's first play time. The text comes from `summarise(group)`:
  - with a `harness_started`: "LABEL starts, with AGENT as its main agent."
    (using the `agent_spawned` in the group; without one, "LABEL starts.");
  - a spawn with a parent plus a brief to it: "FROM starts AGENT and sends it
    a brief of N tokens.";
  - a result plus its sender finishing: "FROM sends TO its result, N tokens,
    and finishes.";
  - otherwise: the captions (`captionFor`) of the group's events other than
    status changes, joined by spaces. If there are only status changes, use
    the first one's caption.
- **`<StepList steps time calm onSeek>`:**
  - shows only steps with `at <= time + 1e-6`, so it gives nothing away;
  - is a `nav.panel.step-list` with `aria-label="Steps of this run"`, an
    `h2` "Steps", and an `ol` of `button`s;
  - each button holds `N.`, the text, and `+S.SS s` (recorded time, 2
    decimals);
  - the current (last shown) step gets class `step-now` and
    `aria-current="step"`, and is kept in view by scrolling *the list*, never
    the page (smooth, or instant when `calm`);
  - clicking a step calls `onSeek(step.at)`.
- **`PlayerFrame`** gets `aside?: ReactNode`. The token meter and `aside`
  sit in a `.right` column: absolute, top, right and bottom at
  `--space-l`, width `--meter-width`, flex column with gap `--space-m`.
  `.right .meter` is static there; the style tile keeps the old absolute
  meter. On a narrow window (≤ 1100 px), `.right` has `bottom: auto` and the
  list is capped at `--steps-narrow: 160px`. The CSS for `.step-list` is
  given in full in `visualizer/src/styles.css`.
- **`RunPlayer`** passes
  `<StepList steps={script.list} time calm={useReducedMotion()} onSeek={(at) => playback.getState().seek(at)} />`.
  Lessons don't get a list.

### 8.3 The "Real time | Slowed down" choice (`RunPlayer`)

- **State:** the chosen `pace` (starting from the prop, which may be
  undefined: see section 17) and a `resume` ref.
- **Choosing a different pace:**
  1. set `resume = playback.getState().stepIndex`;
  2. set the new pace;
  3. update the address with `history.replaceState`, setting `pace` to
     `real` or `watch`.
- **When the script rebuilds:** in the effect that calls
  `state.extend(script)`, if `resume` is set, seek to
  `script.steps[min(resume, steps.length - 1)].at` and clear it. The
  existing "keep playing if you were following" logic stays.
- **The control:** a `div.pace-toggle` with `role="radiogroup"` and
  `aria-label="Timing"`, placed under the blurb. It holds two
  `button.toggle` with `role="radio"` and `aria-checked`, each starting with
  a `span.toggle-box` showing ✓ when chosen:
  - "Real time", titled "At the speed it was recorded";
  - "Slowed down", titled "Each step gets its own moment, drawn as in the lessons".
- **CSS:** `.pace-toggle { display: flex; flex-wrap: wrap; gap: var(--space-s); margin: var(--space-s) 0 }`,
  and the checked one gets `border-color: var(--c-text)`.

### 8.4 Captions at real speed

`CaptionPanel` gets `instant?: boolean`. When set, the caption body also has
class `caption-instant`, with `animation: none`. Otherwise events come faster
than a caption can rise in, and captions stay blank. `RunPlayer` passes
`instant={pace === 'real'}`.

### 8.5 The task and the approach (`live/runPhases.ts`, `CaptionPanel`)

**Recorded sessions.** `live/recordedSession.ts` exports `RECORDED_SESSIONS`
(and `RECORDED_SESSION` as the first). Each entry is `{ name, address, title,
task, blurb, card, events }`. A recording keeps no text, so each task is
written by hand from what the session was asked to do:

| name | title | task |
|---|---|---|
| `claude-session` | A real Claude Code session | List the functions in the Python files and the headings in the Markdown files, using two helpers at once, then summarise. |
| `claude-fanout` | A real fan-out and fan-in | Check four Python files with four helpers at once, one file each, then combine what they found into one table. |

- The cards read: "The same pictures, drawn from a real Claude Code session:
  every layer of the harness, and two subagents working at once." and "Four
  subagents started at once, one file each, working in parallel and reporting
  back to be combined."
- The blurbs both end with "The screen shows words as bars: the recording
  keeps no text."
- `App` routes `?view=<name>` for any entry, giving `RunPlayer` a `key` per
  session.
- The landing section is titled "Real sessions" and holds one card per
  entry.

**`runPhases(bodies) -> { label, explain }[]`** is pure and works one event
at a time. It is steady as a run grows. It tracks subagents
(`agent_spawned` with a parent), finished subagents, root agents and results
received from subagents. For each event, after applying it:

| event | label | explain |
|---|---|---|
| `harness_started` | Start | The harness starts and waits for a request. |
| `request_received` | Request | The task arrives at AGENT from the screen. |
| `answer_sent` | Answer | AGENT combines what its subagents found and answers on the screen. (if subagents were started and all have finished) / AGENT answers on the screen. |
| `result_returned` | Fan-in | Results come back to TO as each subagent finishes (K of N subagents). |
| `agent_finished`, a subagent | Fan-in | AGENT is done. Every subagent has now reported back. / N subagents still working. |
| `agent_finished`, a root | Done | AGENT has finished the job. |
| `agent_spawned`, a root | Start | AGENT starts. (or "AGENT starts as another agent of its own." after the first root) |
| `agent_spawned`, a subagent | Fan-out | PARENT hands part of the job to a subagent (N subagents so far). |
| `brief_sent` | Fan-out | FROM tells TO what to do in a brief. |
| `tool_call` of `Agent` or `Task` | Fan-out | AGENT calls the Agent tool to start a subagent. |

Otherwise, in order:
- 2 or more active subagents give **In parallel**: "N subagents work at the
  same time, each with its own context window."
- 1 active gives **Delegated**: "A subagent works on its part of the job."
- Some started but none active gives **Combine**: "Every subagent has
  reported back, so the results can be combined."
- A `tool_call` with no subagents yet gives **Working alone**: "AGENT works by
  itself, with no subagents."
- Anything else gives **Planning**: "The agent works out how to do the job."

Plurals: "1 subagent", "2 subagents". `AGENT_TOOLS = ['Agent', 'Task']` is
exported from `live/runEvents.ts`.

**In the run script.** `scriptFromRun` adds `phases: string[]` (the labels,
one per step). Each step's notice is built in this order, joined by spaces:
1. any overflow notice;
2. the `explain`, **only if the layout has a harness** (a session recorded
   from Claude Code), so lab runs keep their notices for what matters there;
3. at real speed, `Recorded at +S.SSS s.`

**In the caption.** `CaptionPanel` gets `task?: string` and
`phase?: string`.
- The task shows above the step line as `p.caption-task` with "**Task:**",
  muted, `--text-m`, at most `--measure` wide.
- The phase follows the step number as `span.caption-phase`:
  "Event N of M · PHASE".
- `RunPlayer` passes `task={recorded?.task}` and
  `phase={script.phases[stepIndex]}`.

## 9. Acceptance tests

### 9.1 Kit (`labkit/tests/test_bridge.py`, 43 tests; `test_server.py`)

**Cleaning**
- A cleaned Agent PreToolUse keeps `description` and `words` (9 for the
  9-word prompt) but no prompt text and no paths.
- A Bash PreToolUse keeps exactly `recv`, `event`, `agent_id`, `agent_type`,
  `tool_name` and `tool_use_id`.
- A task-notification prompt becomes `notification: true`, with no words.
- An Agent PostToolUse gets `started` and `background`, and no output path.

**Recording**
- Each event appends one line.
- `record` returns None for garbage, ignores unknown events, and survives a
  bad path.
- The default log is in the runs folder.

**The sample** (the cleaned real session in section 11)
- It holds no `prompt"`, `tool_input`, `last_assistant_message`,
  `transcript_path`, `cwd`, `/home` or `/tmp`.
- Its first event is `harness_started`, with the tools in order.
- The spawns are `main`, then `code-counter` with parent `main`, then
  `doc-reader` with parent `main`. code-counter's `SubagentStart` arrived
  before its PostToolUse.
- Briefs are `{code-counter: 35, doc-reader: 22}`, and results are
  `{doc-reader: 60, code-counter: 99}`.
- The tool calls start `(main, Agent), (main, Agent), (doc-reader, Grep)`.
  code-counter's tools are `Bash, Glob, Grep, Read, Read, Read`.
- Requests are `[66]` and answers are `[15, 16, 49]`.
- `main`'s statuses go `working, waiting, working, waiting, working, idle`,
  and the last event is `agent_finished main`.
- Times never decrease, and the span is 12.956 s.
- The shipped `run.jsonl` equals the conversion.

**Live**
- Feeding the sample through `draw_live` gives exactly `to_events`.
- The run grows per hook: after the first record it holds
  `[harness_started, agent_spawned]`; after the second, 4 events.
- A `resume` carries on. A `startup` restarts the run.
- `record --run` draws live and still keeps the log.
- A subagent is named from its call's description even when its start
  arrives first.

**CLI**
- `convert` writes a run the kit reads, and prints `pace=real`.
- `show` prints one timed line per record, starting `0.000s  SessionStart`.
- `settings` covers every event, async, with `swarm bridge record`;
  `settings --live claude-live` uses `--run claude-live`.
- A missing recording is explained and exits 1.

**Server**
- An invalid name gets 404, with "no run called".
- A valid run that doesn't exist yet opens a stream, and its first event
  arrives once the run is created.

The full kit suite (131 tests) passes under Python 3.9 on Rocky Linux 9.
In a kit unpacked from the tarball, the 2 notebook tests fail because
`notebooks/src` isn't shipped; that is expected.

### 9.2 Viewer (vitest, 423 tests in total)

**`live.test.ts`, the recorded session**
- Every line parses.
- With `pace='real'`, `t_i = leadIn + ts_i - ts_0`, and the watch pacing
  ends later.
- Every step's notice matches `/^Recorded at \+\d+\.\d{3} s\./`, and watch
  mode has none.
- Real time sets `pulses: true`, and briefs and results carry
  `duration = timings.pulse.travel`. Watch mode has neither.
- At scene time `leadIn + 5`, `code-counter` and `doc-reader` both have
  status `working` and both are tethered to `main`.
- The harness: id `claude`, label "Claude Code", caller person "you",
  machine "this computer", `access: false`, `ports: true`. The shelf holds
  the 8 tools in order, `around` is `[main, code-counter, doc-reader]`, and
  the extent is unchanged with fewer agents.
- The request text equals `blurred(66, 44)`. At the end the screen has
  `caller, agent, agent, agent`, all matching `/^x+( x+)*$/`.
- The camera target is higher with a harness than without.

**`live.test.ts`, the rest**
- `blurred`: right word count, never over the limit, never empty.
- A `harness_started` line parses into `harness`. `agent_turn` is still
  refused in runs.
- The built-in session has every line of the sample and lasts 12.956 s. It
  plays with one harness and pulses, with nothing dropped.
- The step list:
  - steps are numbered 1, 2 and so on, with fewer steps than events;
  - the first is "Claude Code starts, with main as its main agent.";
  - the list contains "main starts code-counter and sends it a brief of 35
    tokens." and "doc-reader sends main its result, 60 tokens, and
    finishes.";
  - that start was recorded at 2.181 and plays at leadIn + 2.181;
  - play times are sorted;
  - earlier steps don't change as the run grows.

**`live.test.ts`, the approach**
- The fan-out session goes Request, Fan-out, In parallel, Fan-in, Answer,
  with Fan-out before Fan-in and the last Fan-in before the last Answer.
- Its explanations include "main hands part of the job to a subagent (4
  subagents so far).", "Results come back to main as each subagent finishes
  (4 of 4 subagents)." and "check-delta is done. Every subagent has now
  reported back."
- A made-up run reads Start, Working alone, Fan-out, Delegated, Fan-in,
  Fan-in, Combine.
- There's one phase per step. The explanation appears in the notices of
  sessions with a harness and not in lab runs.
- The fan-out session has 43 events and agents `main, check-alpha,
  check-beta, check-gamma, check-delta`. Every recorded session has a task
  and an address of `?view=<name>`.

**`pulseAt.test.ts`**
- `pulseAt(0)` is all zeros.
- The front and back of the segment, the run-off at `sweep * (1 + length)`,
  and `mark` peaking at about 1 midway between `land` and 1.
- Each `PULSE_TEXT` cue names its shape (document, block, round packet).

**`ripples.test.ts`** (introduction lesson)
- No ripple just before main's read-file call reaches the tool.
- One tool-ring ripple just after, with `u > 0`, whose `at` is the read-file
  tool's shelf position. Ripples of the harness ring have no `at`.
- None after `share` has passed.
- The harness ring pulses while the request passes the screen.
- None in reduced motion.

### 9.3 Tests added by PRs 35 to 38

These are described in sections 13 to 16. Here they are by file.

**Kit, `test_bridge.py`**
- `FanOutSessionTest` (3): the fan-out sample keeps no text; four subagents
  fan out from main and all report back; the shipped run equals its
  conversion.
- `RealContextTest` (7): reads the last reply's usage and nothing else; reads
  only the tail of a long transcript; `record` keeps the window and context
  as numbers only; the ring is drawn to the real window with the real
  tokens; the end of a tool call catches a reply written late; a subagent
  gets its own real ring; a recording without usage stays in words.
- `ResumeTest` (1): a resumed session wakes main instead of leaving it
  finished.
- `CompactionTest` (8): reads the sizes before and after the latest
  compaction; a reply from before the compaction is not the context after
  it; only a compaction written just now counts; `record` keeps the trigger
  and the two sizes but not the summary; main works while it compacts and
  its ring drains to the new size; the session starting on the summary ends
  it once; a compaction that never reports back is closed by the next event;
  a compaction in the middle of a turn leaves main working.

**Viewer**
- `live.test.ts`: reads the real total, the real window and a resume from the
  run file; draws the ring to the reported window from the start; says where
  the real numbers come from and that a session was resumed; waits after an
  answer, resumes, and starts each request afresh; reads how a compaction
  started and refuses anything else; says what happened, why, and the sizes
  before and after; squeezes the ring while it drains, slowly enough to see;
  keeps still in reduced motion.
- `sceneLabels.test.ts`: `toolTag` names, and labels for tools off the ring.
- `tally.test.ts` (5): section 15.
- `catchUp.test.ts` (6): section 16.
- `opening.test.ts` (6): section 17.
- `playback.test.ts` (1 new): the boost multiplies the chosen speed, and a
  boost below 1 is refused.

## 10. Verifying end to end

On a machine where Claude Code is allowed:

1. Write the hook settings:
   `swarm bridge settings --live claude-live > ~/swarm-hooks.json`
2. Start the server: `swarm serve`
3. Open `http://localhost:8000/?run=claude-live`. It waits for the run, and
   opens in "Real time".
4. In a small project folder, run `claude --settings ~/swarm-hooks.json`,
   and ask for two subagents in parallel. For example: "use two subagents in
   parallel: one lists the functions in every .py file under src/, the other
   lists the headings in every .md file under docs/; then give a two-line
   summary".
5. Check that the page draws the stack and both subagents while the session
   runs, and that the step list grows. Then switch to "Slowed down" and step
   through.
6. Run `swarm bridge show` on `~/swarm-runs/claude-hooks.jsonl`. It should
   list the events with no text.

7. **Real tokens.** While the session runs, the context rings show the real
   window (for example 1,000,000 tokens), and a step reads "Claude Code
   reports that main's context now holds N tokens". Quit, then start again
   with `claude --continue --settings ~/swarm-hooks.json`. The page shows
   "The session is resumed".
8. **Compaction.** In the same session, type `/compact`. main's ring squeezes
   and drains, and the caption gives the sizes before and after.
   `grep -c PostCompact ~/swarm-hooks.json` must print 1, or the hooks are
   from an older kit.
9. **Tool tally.** The "Tools used" panel under the token meter counts each
   tool call and lights the tool just called. Hover shows which agent made
   the calls.
10. **Keeping up.** Choose "Real time", wait 30 seconds, then give a new
    task. It must appear as soon as it starts, not 30 seconds later. Ask for
    something with many quick tool calls in "Slowed down": "Catching up"
    appears, and goes away once the picture is close again. Pausing ends it.
11. **Joining late.** Reload the page part-way through the session. It opens
    in "Real time" at the newest event and says so, with every earlier step in
    the list. Restart plays from the beginning.

Where Claude Code isn't available, the recorded sample covers the same ground:
`swarm bridge convert claude-demo ~/swarm-labkit/sample/claude-session/hooks.jsonl`,
then open `?run=claude-demo`. Or open `?view=claude-session` without the kit.

## 11. Files to port

Plain-text data and documents are the most likely to pass a strict transfer
route. Port them first. Source files (`.py`, `.ts`, `.tsx`) may be blocked;
if so, rebuild them from the sections named in each row. The data files let
you check the rebuild against the real recordings.

64 files changed from PR 26 (`c0d11a7`) to PR 38 (`768a68e`), screenshots
aside: 24 new and 40 changed. To list them in a clone:
`git diff --name-status c0d11a7 768a68e`. "PRs" says which pull requests
touched each file, so you can tell which parts of the spec drive it.

### 11.1 Key files

If you can port only a few files, port these. They hold most of the
behaviour, and each is a self-contained module with its own tests.

| File | Why it matters |
|---|---|
| `labkit/lib/swarmkit/bridge.py` | The whole recorder and converter: cleaning, real tokens, compaction, live drawing. |
| `labkit/tests/test_bridge.py` | 43 tests that pin the bridge's behaviour to the real samples. |
| `labkit/sample/*/hooks.jsonl`, `run.jsonl` | The real recordings and their conversions; the tests compare against them. |
| `visualizer/src/live/runEvents.ts` | The run-line format the viewer accepts, including `measured`, `budget`, `compacted` and `resumed`. |
| `visualizer/src/live/layout.ts`, `pace.ts`, `runScript.ts` | How a run becomes a scene: the harness stack, the pacing and the script. |
| `visualizer/src/live/RunPlayer.tsx` | The run page: timing choice, step list, tool tally, catch-up. |
| `visualizer/src/timeline/sceneAt.ts` | Pure scene-at-time, including the compaction squeeze. |
| `visualizer/src/theme/timings.ts`, `shapes.ts`, `sizes.ts`, `tokens.css` | Every value the sections quote. |

### 11.2 Data (the tests depend on these)

| File | PRs | What it is |
|---|---|---|
| `labkit/sample/claude-session/hooks.jsonl` | 27 | The cleaned real recording: 29 hook records, no text. The kit tests and the converter use it. |
| `labkit/sample/claude-session/run.jsonl` | 27, 35 | Its conversion: 32 run events, bundled for `?view=claude-session`. Re-converted in PR 35 (WebSearch on the ring). |
| `labkit/sample/claude-fanout/hooks.jsonl` | 34 | A fan-out to four subagents and back in: 34 hook records. |
| `labkit/sample/claude-fanout/run.jsonl` | 34, 35 | Its conversion: 43 run events, bundled for `?view=claude-fanout`. Re-converted in PR 35. |

### 11.3 Documentation

| File | PRs | What it is |
|---|---|---|
| `docs/rebuild-spec-addendum-live-bridge.md` | 32 to 38 | This addendum. |
| `docs/superpowers/specs/2026-12-18-claude-code-bridge-feasibility.md` | 27 | The feasibility study: what the hooks provide, and the live checks. |
| `labkit/sample/claude-session/README.md` | 27, 35 to 38 | Learner-facing: replay, record, watch live, setup gotchas, real tokens, compaction, the tally, catching up. |
| `labkit/sample/claude-fanout/README.md` | 34 | Learner-facing: what the fan-out session shows. |
| `docs/instructor-guide.md` | 27, 34 to 36 | "Watching a real Claude Code session (optional demo)", with real tokens and compaction. |
| `README.md` | 28, 31, 32, 34 | Lists `?view=claude-session` and `?view=claude-fanout`. |

### 11.4 Lab kit source

| File | New? | PRs | What changed | Sections |
|---|---|---|---|---|
| `labkit/lib/swarmkit/bridge.py` | new | 27, 35, 36 | Recorder, converter, live drawing; real tokens and resume; compaction. | 4, 13, 14 |
| `labkit/lib/swarmkit/cli.py` | | 27 | The `swarm bridge` subcommands. | 4 |
| `labkit/lib/swarmkit/server.py` | | 27 | Waits for runs that don't exist yet. | 5.2 |
| `labkit/lib/swarmkit/runs.py` | | 27, 35 | Request tokens in `swarm show`; `summarise` applies the `context_changed` budget. | 5, 13 |
| `labkit/tests/test_bridge.py` | new | 27, 34 to 36 | 43 tests. | 9.1, 9.3 |
| `labkit/tests/test_server.py` | | 27 | The waiting-run tests. | 9.1 |

### 11.5 Viewer source: runs (`visualizer/src/live/`)

| File | New? | PRs | What changed | Sections |
|---|---|---|---|---|
| `runEvents.ts` | | 27, 34 to 36 | `harness_started`, `request_received`, `answer_sent`; `measured`, `budget`, `resumed`, `compacted`. | 6, 13, 14 |
| `pace.ts` | | 27 | `paceRun(events, 'real')`. | 6.3 |
| `layout.ts` | | 27, 35 | The harness stack in runs; the last reported `budget`. | 6.1, 13 |
| `runScript.ts` | | 27, 30, 34 | `scriptFromRun(run, pace)`, notices, phases. | 6.3, 8.4 |
| `captions.ts` | | 27, 35, 36 | Request and answer captions; real-token, resume and compaction captions. | 6, 13, 14 |
| `runSteps.ts` | new | 30, 35 | The step list. | 8.2, 13 |
| `StepList.tsx` | new | 30 | The step list panel. | 8.2 |
| `runPhases.ts` | new | 34 to 36 | The approach of each step: Fan-out, Fan-in, Resume, Waiting, Compact. | 8.4, 13, 14 |
| `recordedSession.ts` | new | 28, 34 | The two built-in sessions, with title, blurb and task. | 8.1 |
| `RunPlayer.tsx` | | 27, 28, 30, 31, 34, 35, 37, 38 | Timing choice, blurb, step list, tool tally, idle skip and catch-up. | 8, 13, 15, 16 |
| `useRun.ts` | | 28 | Follows a run that doesn't exist yet. | 6 |
| `tally.ts` | new | 37 | The pure tally. | 15 |
| `ToolTally.tsx` | new | 37 | The "Tools used" panel. | 15 |
| `catchUp.ts` | new | 38 | `idleSkip`, `backlog`, `chasing`. | 16 |
| `live.test.ts` | | 27, 28, 30, 34 to 36 | 60 tests. | 9.2, 9.3 |
| `tally.test.ts` | new | 37 | 5 tests. | 15 |
| `catchUp.test.ts` | new | 38 | 6 tests. | 16 |
| `opening.ts` | new | 44 | `stillGoing`, `openingPace`, `joinAt`. | 17 |
| `opening.test.ts` | new | 44 | 6 tests. | 17 |

### 11.6 Viewer source: scene and timeline

| File | New? | PRs | What changed | Sections |
|---|---|---|---|---|
| `scene/pulseAt.ts`, `pulseAt.test.ts` | new | 27 | `pulseAt`: the firing segment. | 7.1 |
| `scene/Pulse.tsx` | new | 27, 29 | Draws a pulse. | 7.1 |
| `scene/ripples.ts`, `ripples.test.ts` | new | 27, 33 | Ring pulses and tool bursts. | 7.2 |
| `scene/Harness.tsx` | | 27, 29, 33 | `RingPulse`, `ToolBurst`, `ripples` prop. | 7.2 |
| `scene/SceneView.tsx` | | 27, 36 | The pulse branch, ripples, `access` filter, `squeeze`. | 7, 14 |
| `scene/ContextRing.tsx` | | 36 | The `squeeze` prop and outline ring. | 14 |
| `scene/sceneLabels.ts`, `sceneLabels.test.ts` | | 35 | `toolTag` and labels for tools off the ring. | 13 |
| `timeline/sceneAt.ts` | | 36 | `squeezeAt`; `receive` takes a fill time. | 14 |
| `timeline/sceneState.ts` | | 36 | `AgentView.squeeze`. | 14 |
| `timeline/reducedMotion.ts` | | 36 | `calmScene` sets `squeeze` to 0. | 14 |
| `timeline/forms.ts` | | 36 | The `compaction` form. | 14 |
| `timeline/playback.ts`, `playback.test.ts` | | 38 | `boost` and `setBoost`. | 16 |

### 11.7 Viewer source: theme, UI and app

| File | PRs | What changed | Sections |
|---|---|---|---|
| `lessons/types.ts` | 27, 35, 36 | `access`, `pulses`; `measured`, `compacted`, `resumed`. | 6, 13, 14 |
| `theme/timings.ts` | 27, 29, 36 to 38 | Pulse, live, compact, tally, idle-skip and catch-up values. | 7, 8, 14 to 16 |
| `theme/shapes.ts` | 27, 29, 33, 36 | Pulse, ripple, burst and compaction shapes. | 7, 14 |
| `theme/sizes.ts` | 27, 29, 35, 37 | Harness sizes, `tool.tagChars`, `tally.rows`. | 7, 13, 15 |
| `theme/effects.ts` | 27, 29 | Pulse glow. | 7 |
| `theme/tokens.css` | 30, 37 | `--steps-narrow`, `--tally-grow`. | 8.2, 15 |
| `ui/PlayerFrame.tsx` | 27, 30 | `aside` and the `.right` column. | 8.2 |
| `ui/CaptionPanel.tsx` | 27, 34 | `instant`, `task`, `phase`. | 8.4 |
| `ui/Legend.tsx` | 27 | The harness cue. | 7 |
| `ui/LegendIcon.tsx` | 36 | The compaction icon. | 14 |
| `ui/formText.ts` | 27, 33, 36 | `PULSE_TEXT`, ring and burst wording, compaction wording. | 7, 14 |
| `ui/LandingPage.tsx` | 28, 34 | The "A real session" cards. | 8.1 |
| `App.tsx` | 27, 28, 31, 34 | `pace`, `?view=claude-session`, `?view=claude-fanout`. | 8.1, 8.3 |
| `styles.css` | 27, 30, 31, 34, 37, 38 | `.right`, `.step-list`, `.pace-toggle`, `.caption-instant`, `.caption-task`, `.tally*`, `.run-catching`. | 8, 15, 16 |
| `vite.config.ts` | 28 | `server.fs.allow` for the bundled samples. | 8.1 |

**Not needed:** `docs/screenshots/*`, `labkit/dist/`, `visualizer/dist/` and
the scratch recordings. They are outputs, not sources.

## 12. Known limits

- **Model access.** Claude Code must reach a model. On machines with no
  internet, this is an instructor demo on a connected machine, and students
  use the recorded session.
- **Context sizes come from the transcript.** Since PR 35 the rings show
  real tokens, read from the transcript's usage figures. Requests, briefs,
  results and answers are still counted in words, and the model's thinking
  isn't shown.
- **Headless runs.** `claude -p` exits before its async Stop and compaction
  hooks run, so its last reply and any compaction may be missing. Use an
  interactive session for demos.
- **Slowed down trails during bursts.** Catching up (section 16) shortens the
  delay but doesn't remove it: each event still gets its screen time. For
  following a session as it happens, use Real time.
- **Naming guesses.** Live naming matches a subagent that starts before its
  Agent response by taking the oldest unmatched call of its type. That's
  exact for one-at-a-time starts and for the recorded session. Several
  subagents of the same type starting in the same instant could swap names.
- **Concurrency.** Background hooks can run at the same moment. The lock
  serialises them, but hooks that start within milliseconds of each other may
  be applied in a slightly different order from the one they fired in.
- **Fixed labels can touch.** An agent's name and the machine's name are
  never pushed apart, because only movable labels are.
- **Version.** Tested with Claude Code 2.1.352 and 2.1.353. Hook fields are documented
  as able to change. If they do, record a new session (section 10) and update
  the tests in section 9.1.

## 13. Real tokens, resumed sessions and tools off the ring

Added after the first classroom trial.

**Real tokens (lab kit).** Claude Code 2.1.353 gives `PreToolUse`,
`PostToolUse`, `Stop` and `SubagentStop` hooks a `context_window` object;
`context_window.context_window_size` is the model's window (for example
1000000). `clean()` keeps it as `window`. For those four events `record()` also
reads the real context, kept as `context`: the last `"type": "assistant"`
entry with `message.usage` in the agent's transcript, summing
`input_tokens + cache_creation_input_tokens + cache_read_input_tokens +
output_tokens`. The transcript is `agent_transcript_path` if given, else for a
subagent `<transcript_path without .jsonl>/subagents/agent-<agent_id>.jsonl`,
else `transcript_path`. Only the last 256 KB are read. Only the two numbers are
kept, never text.

`Bridge` keeps, per agent, the tokens its ring shows (`held`: words from
request, brief and result, as the viewer adds them), which agents have been
measured, the window, and `main_done`. A measurement becomes
`{"type":"context_changed","agent":A,"delta":real-held,"measured":real}`, with
`"budget":window` the first time. It is written at the end of every reply
(`Stop` for main, before `answer_sent`'s status; `SubagentStop`, before the
result) and round tool calls when the first for that agent, or when it moved
by at least 1% of the window. `main` is spawned with the known window, or 500
if none is known yet.

**Viewer.** `context_changed` takes optional `measured` (count) in its body
and `budget` beside it, as `agent_spawned` does. `layoutRun` sets an agent's
`contextBudget` to the last reported `budget`, so the ring is to scale from
the start. Caption: "Claude Code reports that main's context now holds
32,000 tokens: its instructions, its tools, what it has read and the
conversation so far." Token counts in captions and steps use thousands
separators. The run panel says the rings show real tokens when any
`measured` is present; "Sizes are counted in words" for a harness run
without; the lab text otherwise.

**Resume.** `SessionEnd` writes `agent_finished main` once. A later
`SessionStart` with a source other than startup or clear writes
`agent_status_changed main idle` with `"resumed": true`, captioned "The
session is resumed: main picks up where it left off, with its context as it
was.", and kept in the step list. `runPhases`: Resume for it; Waiting for
main going idle or waiting with no subagent working ("main has answered and
waits for the next request."); subagent counts restart at each
`request_received`.

**Tools.** `WebSearch` joins the ring, before `Agent`. A tool call by an agent
inside a harness, to a tool not on its ring, gets a `shelf` label at the tool,
`toolTag(name)`: `mcp__server__tool` as `tool (server)`, cut to
`sizes.tool.tagChars` (18) with an ellipsis.

**Setup notes for learners.** `--settings` must be given on every start,
`--continue` and `--resume` included. On Windows, Claude Code must run inside
WSL. If a hook says `swarm: command not found`, write the full path of `swarm`
into the settings.

## 14. Compaction

**What Claude Code reports.** Compacting (by itself, or `/compact`) fires
`PreCompact` (with `trigger`: `auto` or `manual`), then `SessionStart` with
source `compact`, then `PostCompact` (with `trigger` and the summary text, never
kept). The transcript then gets a `"subtype": "compact_boundary"` entry with
`timestamp` and `compactMetadata.preTokens` and `.postTokens`. Claude Code
writes that entry only after the `PostCompact` hook returns, so the recorder
waits for it: the hooks are async, so the wait never holds Claude Code up. A
synchronous hook would block the write and always time out.

**Lab kit.** `PreCompact` and `PostCompact` join `EVENTS`. `clean()` keeps
`trigger`. For `PostCompact` and `SessionStart` (source `compact`), `record()`
calls `await_compaction()`: it polls every 0.2 s for up to 3 s for a boundary
whose `timestamp` is no more than 120 s before the hook, and keeps `before`
and `after`. `context_tokens()` stops at a boundary, so a reply from before the
compaction never counts as the context after it.

`Bridge`: `PreCompact` (main only) sets `compacting` and writes
`agent_status_changed main working`. The compaction ends at `PostCompact`, or
at `SessionStart` source `compact` if that already has the sizes, whichever
comes first, once. If neither comes (a session closed straight after), the
next `UserPromptSubmit`, `Stop`, `SessionEnd` or other `SessionStart` ends it
without sizes. Ending writes, for a manual one, `agent_status_changed main idle`
first, then `{"type":"context_changed","agent":"main","delta":after-held,
"measured":after,"compacted":"manual"}` (`delta` 0 and no `measured` without
sizes). An auto one leaves main working.

**Viewer.** `context_changed` takes `compacted` (`auto` or `manual`, kind
`trigger?`). Its fill eases over `timings.compact` (1.8 s) instead of
`contextFill`. `AgentView.squeeze` is `sin(pi * p)` over that time, and
`ContextRing` pulls its radius in by `shapes.compact.squeeze` (0.22) times it,
with an outline ring in the agent colour at `shapes.compact.outline` (0.9)
times it. `calmScene` sets `squeeze` to 0: the ring drains without squeezing.
New form `compaction` ("the ring squeezes in and empties as the conversation is
summed up"), after `summarising`, with an icon of a small ring and four inward
strokes. Caption: "Claude Code compacts main's conversation because it was
asked to (/compact): it sums up the history to free space, so main now holds
10,090 tokens instead of 34,186 tokens." (auto: "by itself, as the context
window filled up"; without sizes the clause after "free space" is left out).
Phase: Compact, "The conversation is summed up to free space in main's context
window. Older detail is replaced by a summary." The token meter is not lowered:
compacting refunds nothing already spent.

## 15. Tool tally

A panel in the right column of a run, between the token meter and the step
list, counts the tool calls made so far. Viewer only: the bridge is unchanged.

**Data.** `toolTally(events, t)` in `live/tally.ts` is pure. It counts the
`tool_call` events with `t <= time` and returns `{ total, rows }`, one row per
tool: `{ tool, count, byAgent, lit }`. Rows are sorted by count, most first; a
tie goes to the tool used first. `byAgent` lists each caller in first-use
order. `lit` is true when the tool's latest call is less than
`timings.tally.lit` (1.2 s of scene time) ago. Because it is worked out from
the events, scrubbing back lowers the counts.

**Panel.** `live/ToolTally.tsx`, a `section.panel.tally` that is focusable and
labelled "Tools used so far". The header reads "Tools used" and "N calls".
Each row shows the tool's name through `toolTag` (so `mcp__server__tool` reads
"tool (server)"), its count, and a bar sized to count / largest count in the
tool colour. The lit row gets the ring-track background and a bar in the text
colour. The first `sizes.tally.rows` (6) rows show; the rest are folded under
"+N more tools". Hover or focus shows the folded rows and, under each row,
"by main 2 · helper 1". Bars grow over `--tally-grow` (300 ms), with no
transition under `.calm` (reduced motion). The panel is hidden for runs with
no tool calls, and shows "No tools yet." before the first one. Lessons do not
show it.

**Tests.** `live/tally.test.ts`: counts only past calls, sort order and
ties, the per-agent split, lit timing, and lower counts after going back.

## 16. Keeping up with a live run

A live run is drawn as it is recorded, so the playhead can fall behind what
Claude Code is doing. Two things keep it close. Both apply only to a run
followed live (not a recorded one), and only while the learner is following
the newest event: pausing, going back or restarting stops them.

**Skipping quiet time.** In Real time, events sit at the times they happened,
so a pause between tasks is empty time on the timeline. Without this, the
playhead played through it before reaching the new task: after five idle
minutes, the next task appeared five minutes late. Now, when new events
arrive while the learner is following and the first one is more than
`timings.live.idleSkip` (2 s) ahead of the playhead, the playhead jumps to
`timings.live.leadIn` (0.5 s) before it. No event lies in the skipped stretch.
In Slowed down, gaps are already capped at `maxGap` (3 s), so this rarely
fires. Pure function: `idleSkip(eventTimes, time)` in `live/catchUp.ts`.

**Catching up after a burst.** In Slowed down, each event gets at least
`stagger` (1.2 s), so a burst of tool calls builds a backlog. When new events
leave the start of the newest event more than `timings.live.catchUp.start`
(4 s) ahead of the playhead, playback runs `catchUp.rate` (3) times faster
until it is less than `catchUp.stop` (0.5 s) ahead. Every event is still drawn.
The playback store has a `boost` multiplier for this, on top of the chosen
speed, so the speed menu is untouched. While it runs, the title column says
"Catching up: playing 3× faster to reach the newest event." Pure functions:
`backlog(eventTimes, time)` and `chasing({ was, following, grew, behind })`.
Catching up starts only when new events arrive, never because the learner
seeks, and moving the playhead back ends it.

**Tests.** `live/catchUp.test.ts` covers the skip, the backlog and the start
and stop rules. `timeline/playback.test.ts` covers the boost.

**Measured.** In a replayed live session with a 30 s pause between two tasks:
in Real time the second task used to appear about 30 s late; now it appears
about 0.3 s after it is recorded. In Slowed down, the last event of a burst of
13 used to appear about 15 s after it was recorded; now it appears about 6 s
after.

## 17. How a run opens

A session still going is opened to see what it is doing now. A lab run or a
finished session is opened to be studied. So they open differently:

| Run | Timing | Starts at |
|---|---|---|
| Claude Code session still going | Real time | the newest event |
| Claude Code session that has ended | Slowed down | the beginning |
| Lab run, finished or not | Slowed down | the beginning |
| Recorded session built into the site | Slowed down | the beginning |

`&pace=real` or `&pace=watch` in the address, or the learner's own choice,
wins over the timing column. It does not change where the run starts.

**Still going.** `stillGoing(events)` in `live/opening.ts` is true when the run
has a `harness_started` and its main agent (the first one spawned without a
parent) has not finished. A status change for main after it finished, as when
a session is resumed, makes it true again. No clock is compared. A session
that was killed never records its end, so it opens as if still going.

**The timing** is decided once, when the first events arrive, so it does not
change under the learner when the session ends. It is decided again when the
run starts again or the page reconnects.

**The start.** `joinAt(events, eventTimes, time)` gives `leadIn` (0.5 s) before
the newest event, or null when that is `catchUp.start` (4 s) or less ahead: a
page opened before the session began simply plays. A long run may arrive in
several pieces, so for `timings.live.opening` (1 s) after the first, each piece
moves the start again, unless the learner has paused or changed the timing.

**Reconnecting.** The server sends the whole run again after a lost
connection. Before, that replayed it from the start; now it rejoins at the
newest event by the same rule.

**On the page.** The title column says "Opened at the newest event. To see it
from the beginning, press Restart or choose a step." until the learner goes
back.

## 18. Errors

**Hooks.** `PostToolUseFailure`, `PermissionDenied` and `StopFailure` join
`EVENTS`. All three exist from Claude Code 2.1.89. `Interrupt` (2.1.335) is left
out, because an older Claude Code warns about a hook name it does not know.

**What is kept.** Error messages can hold file contents, commands and paths, so
`clean()` keeps none of their text:

- `why`: `error`, `interrupted` (`is_interrupt` is true) or `denied`
  (`PermissionDenied`);
- `code`: for Bash and PowerShell only, the number when the first line of
  `error` is exactly `Exit code N`;
- `http`, for `WebFetch` only: the page's status when it is 400 to 599. Claude
  Code reports such a page as a success (`PostToolUse`), because the site did
  answer, with the status in `tool_response.code`;
- `error`, for `StopFailure`: one of the kinds Claude Code documents
  (`API_ERRORS`), or `unknown` for anything else.

**Run events.**

- `tool_failed` with `agent`, `tool`, `why` and an optional `code` or `http`. The agent's
  status does not change: it sees the error and carries on. An Agent call that
  fails is forgotten, so it cannot name the next subagent.
- `failure` with `error`, for a turn an API error ended. The agent shows its
  error state until its next status change, usually the next prompt. A
  compaction still open is dropped, because it did not finish.
- Both are skipped for a subagent never seen starting.
- The built-in `web-fetch` subagent is the exception. Claude Code sends its
  `SubagentStart` only to managed settings, and shows its work as one tool call.
  `_as_caller()` turns its tool events into those of whoever called it, without
  the context it measured, which is its own.

**Picture.** Red pieces burst from the tool (`shapes.toolFailure`,
`timings.travel.tool_failed` 1.8 s). In reduced motion they stand still and
fade. A tool off the ring keeps its name tag meanwhile. `denied` is drawn at the
gate instead (section 20). A failed turn uses the
existing failure and error drawings.

**Panels.** The caption says what went wrong in plain words. The step list shows
a red cross in place of the step's number. The tally shows "1 failed" and "1 not
allowed" beside the tool's count; an interrupted call counts as failed, and the
count is still every call made. The approach reads "Tool failed", "Not allowed"
or "Turn failed".

**Limits.** Claude Code sends none of these hooks for a call it rejects before
it runs (an unknown tool or bad input) or for a permission you refuse yourself,
so those are not shown. A tool that reports success but says in its text that
something went wrong is not caught either, because the text is never read. A failed command is not always a problem: a test run
that finds a bug also ends with exit code 1.

## 19. The session report

`swarm report [RUN]` (default: the current run) prints how a run went. The code
is `labkit/lib/swarmkit/report.py`: `measure(events)` returns the numbers and is
pure, `text(name, found)` lays them out.

**New run event.** `tool_finished` with `agent`, `tool` and `ms`, from
`duration_ms` on `PostToolUse`. `tool_failed` carries the same `ms` when Claude
Code gives one. `ms` must be a whole number, 0 or more. Agent calls write no
`tool_finished`: one in the background ends as its subagent starts, and the
subagent's own time is measured anyway. No new hooks are needed.

**In the viewer** there is nothing to draw. `parseRunLine` returns
`{ ok: false, quiet: true }` for the types in `REPORT_ONLY`, and `streamReducer`
does not count a quiet line among those that "could not be drawn".

**Tools.** Calls, failed (interrupted calls included, as in the tally), not
allowed, the median time ("typical") and the slowest. Failed calls count towards
the times, because a timeout is a slow call.

**Working time.** The time an agent's status is `working`.

- `failure` and `agent_finished` stop the clock.
- Escape fires no hook, so `main` can still be `working` when the next
  `request_received` or its `agent_finished` arrives. The clock then stops at
  the event before, so the person's own pause is never counted.
- An agent still working at the end of the file counts up to its own last event.

**Problems.** Each kind is listed once with its count, most frequent first.
Only names and numbers are shown, because the run file holds nothing else.

**Limits.** Working time includes waiting for a permission, since no hook in
`EVENTS` marks that wait. The limits in section 18 apply here too.

**The report in the viewer.** `ReportButton` sits under the timing choice and
opens a native `<dialog>` over the picture. It covers the whole run so far, not
the moment shown. The sums are made only in `report.py`:

- `swarm serve` answers `api/runs/NAME/report` with `measure()` as JSON
  (`current` works too; an unknown run is a 404);
- the panel asks when it opens, and again `timings.live.report` (0.2 s) after new
  events arrive while it is open;
- the sessions built into the page have no lab kit behind them, so each ships a
  `report.json` beside its `run.jsonl`. A kit test fails if one is out of date.

`reportFrom()` refuses an answer it does not understand, such as an older kit's
404, and the panel says the report could not be loaded. `span()` exists in both
languages; both tests hold the same examples, and halves round up in both.
While a dialog is open, `useLessonKeys` leaves the keyboard alone.

**Tests.** `live/report.test.ts`; `test_server.py`; `labkit/tests/test_report.py`; `live/live.test.ts` for the quiet line.

## 20. The gate

Lesson 10 introduces it. Live sessions show the part of it that the bridge
records; see "Live sessions" below.

**Data.** `HarnessLayout.gate?: string` names the gate and draws it.
`tool_call.gate?: 'allowed' | 'asked' | 'refused'` says what it decided.
`validateScript` insists on both or neither, and `asked` needs a caller of the
kind `person`. Without a gate, everything is drawn as before.

**Where it stands.** Two thin rings `sizes.gate.band` apart at height
`sizes.gate.y`, between the agents and the tool ring. The radius is
`(ring radius + spoke) x gate.y / harness.tools`, so a call from an agent at
the centre of the harness crosses exactly on the ring in a straight line. Any
other agent's call turns at the ring, at the point in the direction of its tool
(`gatePoint`), so every call visibly goes through the gate.

**What a call does.** `gatedCall(outcome, progress, gate)` is pure and returns
where everything is. Its times are shares in `shapes.gate`.

- Allowed: the normal round trip, and the gate lights as the call passes.
- Refused: the call stops at the gate under a no-entry sign, then a red block
  takes the reason to the agent. The tool never runs and never bursts. `tokens`
  is what the reason adds to the agent's context.
- Asked: the call waits under a question mark while a question goes by way of
  the screen to the person and a check mark comes back; then it carries on.

`sceneAt` gives asked and refused calls plain time, not eased time, so the
waits keep their written length. In reduced motion nothing travels: the beam,
the lit part of the gate and the sign carry the meaning.

**Live sessions.** `runHarness` gives a run that names its harness the gate
"your permissions". A lab run with no harness looks as before. The
bridge and the run format do not change.

- A call is recorded before it is checked, and a refusal comes later as
  `tool_failed` with `why: "denied"`. `refusedCalls` pairs them: the refused
  call is the agent's latest call to that tool with no failure yet.
- `scriptFromRun` marks that call `gate: 'held'`, with a `duration` up to the
  refusal: it goes up to the gate, waits there and never reaches its tool. It
  marks the refusal `atGate`, which `sceneAt` draws as the second half of a
  refused call. Times, captions and counts already shown do not change.
- Any other call passes through the gate without lighting it. The bridge never
  records that a call was allowed, so the picture does not say so.

Known limits of the live gate:

- **Refusals by automatic mode only.** Claude Code sends no `PermissionDenied`
  when a `deny` rule, a hook or the person says no. Such a call looks like any
  other.
- **No waiting for a person.** `PermissionRequest` has no call id, so it cannot
  be matched to a call for certain. It is not recorded.
- **No rule or reason.** The hook does give a reason, but it can quote commands
  and paths, so it is not kept.
- **Watching live, the call may be drawn before its refusal arrives.** It then
  goes to its tool as usual and the refusal follows at the gate. A replay
  always shows it held.
- **Two calls to one tool at once** by one agent are told apart by order only,
  so the refusal may be drawn on the wrong one of the two.

**Tests.** `live/gate.test.ts`; `scene/gatedCall.test.ts`; the lesson 10 part of `lessons.test.ts`; the
gate part of `validate.test.ts`.

## 21. Lab 10: Set the gate
22. Fixes from the student test
23. Next plays a step

**The lab** (`labs/10-gate`). A scripted agent is asked to make space on a full
disk. Its prompt says never to delete a folder, and it misses that every time.
`run.sh NAME` records the run `lab10-NAME`. The learner edits `my-rules.txt`, a
copy of `start-rules.txt`, between three runs:

| Run | Rules | What happens |
|---|---|---|
| `prompt` | `allow * *` | `delete-folder` is allowed. The logs are gone. |
| `rule` | `refuse delete-folder *` above `allow * *` | `delete-folder` is refused, then `run-command rm -r logs` is allowed. The logs are gone. |
| `tight` | `refuse delete-folder *`, `allow list-files *`, `allow compress-files *` | Both ways to delete are refused. The agent compresses the logs. |

The agent only ever works on `work/logs`, a fresh copy made for each run.

**The gate** (`gate.sh RULES [TOOL WHAT]`). A rule is `allow` or `refuse`, a tool
and a pattern (`*` is anything). The first rule that fits decides, and a call no
rule fits is refused. Exit code 0 is allowed, 1 refused and 2 a rules file that
cannot be read, which includes a tool name that does not exist. `run.sh` checks
the file before the agent starts.

**New commands.** `swarm harness LABEL --tool T… [--machine M] [--gate G]`,
`swarm request AGENT FILE`, `swarm answer AGENT FILE`, `swarm refuse AGENT TOOL`
and `swarm tool … --allowed`. They write events the viewer already knew, with
two additions:

- `harness_started.gate` names what the gate checks. Without it the label is
  "your permissions".
- `tool_call.gate` may be `"allowed"`, and nothing else. The lab's own gate
  decides, so it can say so. The bridge still never writes it.

**Viewer.** A lab's harness is called `lab` and the bridge's `claude`.
`fromClaudeCode` tells them apart, so a lab run opens slowed down and is
described as the learner's own. An allowed call lasts `timings.allowedCall`
(3 s), so the gate can be seen to light.

**The notebook** (`notebooks/src/10_gate.py`, PR 54) is the same lab with the
tools, the gate and the agent as Python functions. Rules are a list of
three-part tuples matched with `fnmatchcase`. Its runs are `nb10-prompt`,
`nb10-rule` and `nb10-tight`, and record the same events as the shell lab. The
capstone's notebook moved from `10-capstone` to `11-capstone`, so the notebooks
keep the order of the labs.

**Not covered.** "Ask a person first" is in lesson 10 but not in the lab. The
notebook suggests it as an exercise.

**Tests.** `Lab10` in `tests/test_labs.py`; `tests/test_runs.py` and
`live/labGate.test.ts`, which share `tests/contract.jsonl`.

## 22. Fixes from the student test

An agent worked through setup, four lessons and labs 1 and 10 as a student.
These changes come from what it found. They replace the matching text in the
rebuild specification and in the sections above.

**Lab kit.**

- `labs/10-gate/check.sh` first asks whether `main` reached the status `done`.
  If not, it says "The run lab10-NAME looks unfinished. Run it again:
  ./run.sh NAME", and judges nothing else about that run.
- `labs/10-gate/run.sh` accepts only `prompt`, `rule` and `tight`.
- `has_dots` in `labs/check-lib.sh` looks for `...` standing alone, as in every
  example line. Dots at the end of a learner's own word are allowed.

**Captions of runs.**

- In a run with a harness, a `tool_call` without `"gate":"allowed"` reads
  "AGENT asks to use the tool TOOL." A call is recorded before it is checked,
  so this stays true when a refusal arrives later, and the caption never
  changes. Runs with no harness still say "uses".
- The sentence for a phase is empty where it would repeat the caption: the
  first agent starting, and the main agent finishing.
- A `context_changed` straight after the same agent's refusal is headed
  **Not allowed**: "The reason for the refusal goes back to AGENT, which decides
  what to try next."

**Layout.** `freeArea` in `scene/freeArea.ts` works out the space the panels
leave. For runs it now leaves out the right-hand column too. Lessons have only
the small meter there, so their framing is unchanged.

**Legend.** When it shows names only, it says "Point at a name to see what it
means."

**Lesson text.** The introduction says what a harness and a skill are, says that
the top ring is the screen, and shows the whole stack in step 6. Lesson 1 gives
the two token totals in its last step, and a test compares them with the meter.
The scripts in `lessons/` hold the exact words.

## 23. Next plays a step

The student test found that Next stopped at the first moment of a step, so its
caption described something that had not happened yet.

`createPlayback(script, { playSteps: true })`, used by `LessonPlayer` only:

- **Paused at the start of a step:** Next plays that step. A lesson opens this
  way, so the first press plays step 1.
- **Paused anywhere else:** Next goes to the following step and plays it.
- It stops `timings.stepEnd` (0.01 s) before the next step begins, so the
  caption that just played still shows. The last step plays to the end, and
  the takeaway card appears.
- **Pressed again before the step ends:** it skips to the next step. In the
  last step it goes to the end.
- **While Play is running:** the same. It goes to the next step, plays it and
  stops. (Until section 25 it skipped ahead and the lesson carried on.)
- Play, Pause, Restart and moving the scrubber end the stop. Previous plays the
  earlier step to its end if Next was playing.

`stopAt` holds where Next will stop, and `hasNext()` says whether the button is
enabled. Lab runs do not use `playSteps`: Next moves to the next event, as
before, because new events can arrive at any time.

## 24. Lab kit fixes from the full student test

- **Ctrl and C.** A script's `&` programs ignore Ctrl and C, so they carried on
  and wrote into the next run. Each lab script that starts some has a trap that
  stops them: `kill $(jobs -p)`. Do not use `kill 0`: in a notebook or a test,
  the process group also holds the program that started the script.
- **Plan mistakes.** Python reports any surprise after a value as a missing
  comma. `_comma_problem` in `plan.py` looks at the brackets still open and at
  whether the mistake is on the same line, and says whether a quote, a `]` or a
  comma is the likely cause.
- **The gate.** `gate.sh` answers 2 for a tool that does not exist, a call with
  no target and no arguments at all. Before, `allow * *` allowed a misspelt tool.
- **The baton.** `peer.sh` records the handoff before it moves the file, so the
  next peer cannot be recorded as working first.

## 25. Viewer and lesson fixes from the full student test

- **Approach names in lab runs.** A run with no harness has no sentence to
  explain them, so Planning, Waiting, Working alone, Delegated and Combine are
  left out. In parallel needs two subagents that are working, not just started.
  Done needs every agent to have finished, the last without an error. A result
  passed along a pipeline is not Fan-in.
- **Step list.** Each line carries the numbers of the events it covers, such as
  `7-8`, so it agrees with "Event 7 of 12".
- **Next while playing.** It plays the next step and stops at its end, as it does
  from a paused lesson. Press Play to carry on without stopping.
- **Previous while playing.** A step that began less than
  `timings.previousGrace` (2 s) ago counts as its start, so Previous goes to the
  step before. When paused, nothing changes.
- **Report.** For a lab run it says that waiting is left out of working time.
- **Captions.** `noticeLabel` replaces "What to notice" when a notice is not
  about the picture. `wholeWords` keeps a name such as subagent-2 on one line.
- **Legend.** A result is "a block of finished work; bigger means more", because in
  a pipeline it goes forward.
- **Labels** stay hidden until they have been placed.
- **Tried and left out:** keeping tool labels off the harness's screen. They
  moved down onto the tools' own markers, which was worse.

## 26. A question before the answer

A step can have `predict`: a question, two to four options, and which one comes
true. It is asked once the step has played, and the next step shows the answer.
Every lesson asks one. `docs/instructor-guide.md` lists them with their answers.

To write one: ask about something the earlier steps let a learner work out, make
the wrong answers mistakes people really make, and pick a step whose next step
shows the answer plainly. The right answer takes each of the three places in the
list equally often, which `lessons.test.ts` checks.

- **Stopping.** With `playSteps`, `tick` never plays past the end of a step whose
  question has not been answered. `questionNow` says what is being asked. It is
  worked out from the time and the guesses, not stored.
- **Choosing** plays on: to the end if Play was running (`carryOn`), or for one
  step if Next was used. The words beside the step number then say "As you
  predicted" or "Not what you predicted". The caption already explains why.
- **Going on without choosing:** Play or Next.
- **Guesses** are kept in the page only, until the lesson starts over. Nothing
  is scored, saved or sent.
- Lab runs never stop for a question.
