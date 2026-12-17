# M2 timeline engine: short design

## Intent
Lessons and labs both become a list of timed events. M2 builds the engine
that turns (events, time) into a complete picture of the scene, so that
playing, seeking and scrubbing backward can never disagree. Nothing is drawn
in M2; M3 wires this state to the visual forms from M1.

## Goals
- Typed lesson script: layout, timed events, steps (caption, camera, highlights).
- `sceneAt(script, t)`: a pure function returning the whole scene state.
- Playback state (time, playing, speed, step) with play, pause, seek, step, restart.
- Script validation with plain-language problems.
- A script that uses every event type, for tests now and for M3.
- Done when tests prove state at `t` is identical whether reached by playing,
  seeking, or scrubbing backward.

## Non-goals
Rendering, captions UI, camera moves, live lab events, rule-based layout.

## Approaches
1. **Recompute from the full event list each time (chosen).** `sceneAt` folds
   every event that has started by `t`. No hidden state, so the done-when
   property holds by construction. Cost is linear in events, which is tiny
   for a 5 to 10 step lesson.
2. **Incremental state with snapshots.** Faster for very long runs, but adds
   state that can drift between play and seek, which is the exact bug this
   milestone must rule out. Revisit only if lab runs prove slow in M8.
3. **Tween library timelines.** Rejected by the build spec (no fire-and-forget tweens).

## Decisions made here (mine, open to correction)
- Event times are seconds from the start. Travelling events have a duration,
  defaulting per type from `theme/timings`.
- Each event is split into a *start* moment and an *arrival* moment. State
  changes are applied in moment order, so overlapping events resolve by when
  they land, not when they were sent.
- Tokens are counted when they arrive: the receiver's context grows and the
  meter ticks. `context_changed` carries a change in tokens (`delta`), for
  work an agent does on its own, such as reading files.
- Ring fill eases in over a short, fixed time after tokens arrive, as a
  function of time.
- Status changes only when an event says so (`agent_status_changed`,
  `failure`, `retry`, `agent_finished`). A brief arriving does not silently
  start an agent working; the script says it.
- `result_returned` may carry `rawTokens`. If larger than `tokens`, the packet
  shrinks in flight (summarising).
- Unknown agents in events are reported by validation and ignored by
  `sceneAt`, so a bad lab event cannot crash the picture.
- Playback uses a plain zustand store with no React in it, so it is testable.
  Playback runs through step boundaries; next and previous jump to step starts.
