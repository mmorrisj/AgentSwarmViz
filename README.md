# Subagent and Swarm Visualizer

An interactive 3D teaching tool, plus hands-on terminal labs, about subagents
and agent swarms. One module in a larger class on agentic development.

**Status:** milestone 3 of 11 (motion). A test script that uses every event
type plays and scrubs in the 3D scene. The lessons and the lab kit are not
built yet.

## What is here

- `visualizer/` is the 3D viewer (Vite, TypeScript, React, React Three Fiber).
  It opens on a test script that plays every kind of event. Add `?view=tile`
  to the address for the *style tile*, which shows every visual form at once.
- `docs/screenshots/` holds pictures of the style tile in both modes.
- `docs/superpowers/` holds the design note and plan for each milestone.

## Run the visualizer

You need Node 20 or newer on a development machine. Learners never need Node:
they get a pre-built copy.

```bash
cd visualizer
npm install
npm run dev
```

Then open the address it prints. Add `?low=1` to the address to start in
low-effects mode, or use the toggle in the top-left corner. `?t=12.5` starts
at 12.5 seconds and `?play=1` starts playing.

## Checks

```bash
cd visualizer
npm test
npm run build
```

`npm test` checks that the palette stays distinguishable for colour-blind
viewers, that labels never overlap, and that the scene at any time is the
same whether you play, seek or scrub backward to it. `npm run build` type-checks and writes
the static site to `visualizer/dist/`.

## Where things live

| Folder | What it holds |
|---|---|
| `visualizer/src/theme/` | Every colour, size and duration. Nothing else may hard-code one. |
| `visualizer/src/scene/` | One component per visual form. They draw what they are given. |
| `visualizer/src/scene/tile/` | The authored layout of the style tile. |
| `visualizer/src/scene/labels/` | Label placement and overlap avoidance. |
| `visualizer/src/ui/` | Panels and controls outside the 3D scene. |
| `visualizer/src/lessons/` | Script types, and a test script that uses every event type. |
| `visualizer/src/timeline/` | Pure logic: events plus a time give the whole scene state. Playback and script checks. |
| `visualizer/src/live/` | Empty until the lab kit milestone. |
