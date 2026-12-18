# Subagent and Swarm Visualizer

An interactive 3D teaching tool, plus hands-on terminal labs, about subagents
and agent swarms. One module in a larger class on agentic development.

**Status:** milestone 11 of 11 (polish and handover). All twelve lessons
(lesson 0, two introductions on the agent loop and on orchestrators and
subagents, then lessons 1 to 9) play from start to finish. The lab kit installs on Rocky Linux 9 without root or
internet, and all nine labs and the capstone can be done in the terminal and
watched live in the viewer.

## Start here

| If you are | Read |
|---|---|
| Teaching the module | [docs/instructor-guide.md](docs/instructor-guide.md): preparation, timings, answers to every predict question, common mistakes. |
| A learner | [docs/learner-setup.md](docs/learner-setup.md): install the kit and open the viewer. |
| Reviewing the design | [docs/audit.md](docs/audit.md): every design principle checked against every lesson and lab, with what is still imperfect. |

## What is here

- `visualizer/` is the 3D viewer (Vite, TypeScript, React, React Three Fiber).
  It opens on the landing page, which lists every lesson. Add `?lesson=2` to
  the address to open a lesson directly, or use the list under the title. Add `?view=events` to the address for a
  test script that plays every kind of event, or `?view=tile` for the *style
  tile*, which shows every visual form at once.
- `labkit/` is what learners install on their Rocky Linux 9 machine: the
  `swarm` command, the server for the viewer, the labs (`labkit/labs/`) and
  the scripts that play agents in them (`labkit/agents/`). It uses only
  Bash and the Python 3.9 standard library. See `labkit/README.md`.
- `labkit/notebooks/` holds coded versions of the labs as Jupyter notebooks
  (one for each lab and the capstone). They are optional and are the only part that
  needs anything installed: Jupyter, from the class package mirror.
- `docs/` holds the instructor guide, the learner setup guide and the design
  audit. `docs/screenshots/` holds pictures from each milestone.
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
low-effects mode, or use the toggle in the top-left corner. The choice is
remembered between lessons. `?t=12.5` starts
at 12.5 seconds and `?play=1` starts playing.

If the device asks for reduced motion, packets fade from place to place
instead of travelling and the camera stays still. `?motion=reduce` turns this
on by hand and `?motion=full` turns it off. While a lesson is paused the
viewer draws only when something changes, so it does not keep the machine
busy.

In a lesson, the space bar plays and pauses, and the left and right arrow keys
move between steps. Drag the scene to look around; **Recentre view** returns
to the lesson's own view.

## Preview on the web

Every merge to `main` builds the visualizer and publishes it to GitHub Pages
(see `.github/workflows/pages.yml`). This is a preview for reviewers. Learners
do not use it, because their machines have no internet.

## Checks

```bash
cd visualizer
npm test
npm run build
```

`npm test` checks that the palette stays distinguishable for colour-blind
viewers, that labels never overlap, and that the scene at any time is the
same whether you play, seek or scrub backward to it. It also checks the camera
moves, dimming, legend and tooltip wording, and that every lesson script is
well formed. `npm run build` type-checks and writes
the static site to `visualizer/dist/`.

## Where things live

| Folder | What it holds |
|---|---|
| `visualizer/src/theme/` | Every colour, size and duration. Nothing else may hard-code one. |
| `visualizer/src/scene/` | One component per visual form. They draw what they are given. |
| `visualizer/src/scene/tile/` | The authored layout of the style tile. |
| `visualizer/src/scene/labels/` | Label placement and overlap avoidance. |
| `visualizer/src/ui/` | Panels and controls outside the 3D scene. |
| `visualizer/src/lessons/` | Script types, one file per lesson, and a test script that uses every event type. All lesson content lives here. |
| `visualizer/src/timeline/` | Pure logic: events plus a time give the whole scene state. Playback, camera, dimming, legend and script checks. |
| `visualizer/src/live/` | Lab runs: reads the lab kit's events, spaces them out, lays the team out by rule and follows a run live. |
