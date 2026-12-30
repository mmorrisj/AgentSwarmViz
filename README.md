# Subagent and Swarm Visualizer

An interactive 3D teaching tool, plus hands-on terminal labs, about subagents
and agent swarms. One module in a larger class on agentic development.

**Status:** milestone 11 of 11 (polish and handover). All twelve lessons
(lesson 0, an introduction mapping the harness onto orchestrators and
subagents, then lessons 1 to 10) play from start to finish. The lab kit installs on Rocky Linux 9 without root or
internet, and all ten labs and the capstone can be done in the terminal and
watched live in the viewer.

## Start here

| If you are | Read |
|---|---|
| Teaching the module | [docs/instructor-guide.md](docs/instructor-guide.md): preparation, timings, answers to every predict question, common mistakes. |
| Trying the course with a beginner | [docs/beginner-trial-sheet.pdf](docs/beginner-trial-sheet.pdf): a one-page observation sheet to print, one per learner. |
| Testing the course with an AI agent | [docs/student-test-agent.md](docs/student-test-agent.md): instructions to give an agent that works through the course as a student and reports problems. |
| A learner | [docs/learner-setup.md](docs/learner-setup.md): install the kit and open the viewer. |
| Reviewing the design | [docs/audit.md](docs/audit.md): every design principle checked against every lesson and lab, with what is still imperfect. |
| Rebuilding the app elsewhere | [docs/rebuild-spec.md](docs/rebuild-spec.md): a full development and design specification, detailed enough to rebuild the viewer and lab kit without the source. |
| Rebuilding the live Claude Code bridge | [docs/rebuild-spec-addendum-live-bridge.md](docs/rebuild-spec-addendum-live-bridge.md): the addendum for everything added since, up to PR 38 (watching a real session live or recorded, every harness layer, real time or slowed down, ripples, the step list, real tokens, compaction, the tool tally, keeping up with a live run), with a change log by PR and every changed file. |

## What is here

- `visualizer/` is the 3D viewer (Vite, TypeScript, React, React Three Fiber).
  It opens on the landing page, which lists every lesson. Add `?lesson=2` to
  the address to open a lesson directly, or use the list under the title. Add `?view=claude-session` or `?view=claude-fanout` to replay a real Claude Code session recorded with `swarm bridge` (built into the site, so it also works on the preview; it opens slowed down, and a switch on the page plays it in real time), `?view=events` to the address for a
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
- `monitor/` collects Claude Code's telemetry in Postgres, to compare models,
  tools and errors across sessions (FastAPI, SQLAlchemy). It is separate from
  the lab kit and runs on a development machine. See `monitor/README.md`.
- `tools/txt_transfer.py` converts the whole repository to `.txt` files and
  back, for transfer routes that only accept `.txt` (see below).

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

In a lesson, the space bar plays and pauses. The right arrow key plays one step
and stops at its end, and the left arrow key goes back a step. Drag the scene to look around; **Recentre view** returns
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

The lab kit's own checks are in `labkit/DEVELOPING.md`.

Every pull request runs all of these on GitHub (see `.github/workflows/ci.yml`):
the viewer's type check, tests and build, the lab kit's tests in a Rocky
Linux 9 container with its Python 3.9, as on the learners' machines, and
shellcheck.

## Moving the repository as .txt files

Some transfer routes accept only `.txt` files and reject any name that merely
contains an extension such as `.js`. To move the project through one:

```bash
python3 tools/txt_transfer.py convert            # writes ../AgentSwarmViz-txt
python3 tools/txt_transfer.py revert COPY DEST   # on the other side
```

Text files are copied unchanged and binaries are stored as base64. Every
stored name has exactly one dot, the one before `txt`, and `TXT_MANIFEST.txt`
records each file's real path, permissions and SHA-256, so `revert` restores
the exact folder and refuses to write anything if a file changed in transit.
Add `--text-only` to leave binaries out for routes that reject encoded
content. Only the Python 3.9 standard library is used.

Run `convert` where git is installed: it then copies exactly what git tracks.
Without git it copies every file in the folder, build output included
(`visualizer/dist/`, `labkit/dist/`). The tests run with
`python3 -m unittest discover -s tools`.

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
