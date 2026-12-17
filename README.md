# Subagent and Swarm Visualizer

An interactive 3D teaching tool, plus hands-on terminal labs, about subagents
and agent swarms. One module in a larger class on agentic development.

**Status:** milestone 2 of 11 (timeline engine). The style tile is drawn; the
engine that turns timed events into a scene is built and tested but not yet
wired to the picture. The lessons and the lab kit are not built yet.

## What is here

- `visualizer/` is the 3D viewer (Vite, TypeScript, React, React Three Fiber).
  Right now it shows one static scene, the *style tile*, with every visual
  form labelled.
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
low-effects mode, or use the toggle in the top-left corner.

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
