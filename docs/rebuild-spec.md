# Subagent and Swarm Visualizer: development and design specification

## How to use this document (read first)

This document describes an existing application completely enough to rebuild it
without its source code. It was written from the source, by reading every file,
for an AI coding agent (or a developer) working on a different system.

Rules for the agent doing the rebuild:

1. **The document is the specification.** Where it gives a value (a colour, a
   size, a duration, a caption, an event time), use that value exactly. The
   look and the teaching depend on these numbers.
2. **Anything marked `UNVERIFIED:` was not certain from the source.** Make a
   reasonable choice, keep it in one place (the theme or the lesson script),
   and list it in a `REBUILD-NOTES.md` so a person can check it.
3. **Fill gaps from the principles, not from taste.** When something is not
   specified, follow the eight design principles in this section. They decide
   almost every visual question.
4. **Build in the order given in "Rebuild plan" below,** and keep the tests
   green at each step. The tests listed in each section are the acceptance
   criteria.
5. **Do not add dependencies** beyond the ones listed in "Technology", unless
   the target system cannot supply one; then note the substitute.
6. **Keep the separation of concerns exactly:** pure timeline logic, theme
   constants, lesson data, rendering components and HTML UI are separate
   layers. The tests rely on it.
7. **Then apply the addendum.** This document describes the application as
   it stood after PR 26. `docs/rebuild-spec-addendum-live-bridge.md` covers
   PRs 27 to 38: the Claude Code bridge, live and recorded sessions, real
   tokens, compaction, the tool tally and keeping up with a live run. Build
   this document first, then follow the addendum's integration order. Its
   section 11 lists every file that changed since.

Sections:

1. Overview (this section): purpose, audience, environment, principles, architecture, plan.
2. Visual layer: theme and scene. Every constant and every 3D component.
3. Timeline engine and data model. The pure functions that turn a script and a time into a scene.
4. Application shell and user interface. Routing, page layout, panels, controls, keyboard.
5. Lesson scripts. Every lesson's layout, events, steps and captions, verbatim.
6. Lab runs and the lab kit. The run file format, the `swarm` command, the server, the labs.
7. Build, test, delivery and documentation.

## Contents

1. Overview
2. Visual layer: theme and scene
3. Timeline engine and data model
4. Application shell and user interface
5. Lesson scripts
6. Lab runs and the lab kit
7. Build, test, delivery and documentation
8. Open questions

## 1. Overview

### Product summary

An interactive 3D teaching tool, plus hands-on terminal labs, about **subagents
and agent swarms**. It is one module in a larger class on agentic development.
Learners already know what an agent, the agent loop and a harness are; this
module teaches how work is split between an orchestrator and subagents, and the
trade-offs (context windows, briefs, summaries, parallelism, pipelines, peer
handoffs, shared memory, failure and verification, cost).

It has two halves that use **the same pictures**:

- **The viewer** (a static web site): eleven short animated lessons, a landing
  page that lists them, a "style tile" page that shows every visual form at
  once, and a player for the learner's own lab runs.
- **The lab kit** (a tarball installed in the learner's home folder): a `swarm`
  command that small Bash scripts call to record what "agents" do, run files
  of JSON lines, a tiny Python web server that serves the viewer and streams a
  run live, nine labs and a capstone, and optional Jupyter notebooks.

No real AI model is used anywhere. The "agents" in the labs are scripts, so
learners can see exactly what each one does.

#### The lessons, in order

| # | Title | Lab |
|---|---|---|
| 0 | Lesson 0: Reading the picture | none |
| – | Introduction: Harness, orchestrator and subagent | none |
| 1 | Lesson 1: Why subagents | 01-overflow |
| 2 | Lesson 2: The brief | 02-brief |
| 3 | Lesson 3: Context isolation | 03-summary |
| 4 | Lesson 4: Fan-out and fan-in | 04-parallel |
| 5 | Lesson 5: Pipeline or orchestrator | 05-shape |
| 6 | Lesson 6: Peer swarms and handoffs | 06-baton |
| 7 | Lesson 7: Shared memory | 07-race |
| 8 | Lesson 8: Failure and verification | 08-failure |
| 9 | Lesson 9: Cost, and when not to | 09-cost, then capstone |

`?lesson=N` opens a lesson by the number in its title, so `?lesson=1` is
Lesson 1 even though the Introduction sits between 0 and 1 in the list.

### Audience and environment

- **Learners are novices.** Every caption is one or two plain sentences.
  No jargon without explanation. Nothing moves faster than a person can follow.
- **Learner machines:** Rocky Linux 9, **no internet, no root**, stock Bash,
  coreutils and **Python 3.9 standard library only**. Some have no graphics
  card, so the viewer has a low-effects mode and switches to it automatically
  when the frame rate stays low.
- **The viewer is a static site.** The built files (HTML, one CSS file, one
  script bundle) are copied into the lab kit as `site/` and served by
  `swarm serve`. A relative base path (`./`) lets it work from any folder.
- **Accessibility:** a reduced-motion mode (from the operating system setting,
  or `?motion=reduce`) replaces every movement with fades and still frames;
  colour is never the only cue; the palette is tested against three kinds of
  colour blindness; keyboard control of playback.

### Design principles

These eight principles governed every decision. When the specification is
silent, apply them.

1. **One concept, one encoding.** Each idea has exactly one picture, and each
   picture means exactly one idea, in every lesson and every lab run. (An agent
   is always a glowing sphere; a brief is always a small document; a result is
   always a green block; and so on.) Never reuse a shape or colour for a second
   meaning.
2. **Position carries meaning.** Orchestrators stand in front and centre;
   subagents stand on a ring or row around their parent; shared memory lies
   below. Once placed, an agent never moves. In lab runs, placement is by rule
   so it is the same every time.
3. **Motion means something happened.** Nothing moves for decoration. Every
   moving thing is an event (a packet travelling, a lap of the loop, a tool
   call). Idle states are shown by slow, quiet loops (a swirl for working, a
   pulse for waiting) whose meaning is in the legend.
4. **One new idea per lesson.** Each lesson has a one-sentence principle and a
   one-sentence takeaway, and introduces only the visual forms named for it.
   The legend shows only forms that have appeared so far.
5. **Slow enough to follow.** Every step is on screen for at least 6 seconds, and long enough to read its caption and notice at 180 words a minute.
   Travel times are long enough to watch. The camera glides between views.
   Every step's view keeps every agent on screen, ring included, clear of the
   panels (`lessons/views.test.ts`).
6. **Never colour alone.** Every colour is paired with a shape, an icon or a
   motion. The hues are based on the Okabe-Ito set and tested for protanopia,
   deuteranopia and tritanopia.
7. **Caption and scene agree.** The caption describes what is on screen now,
   in one or two sentences, and never says something has arrived while it is
   still travelling.
8. **The lab uses the same pictures.** Lab runs are drawn by the same
   components, from the same kinds of event, as the lessons. One shared
   contract file of example events is read by both the kit's tests and the
   viewer's tests.

#### Working rules the code follows

- **Every colour, size and duration comes from the theme** (`src/theme/`). No
  component contains a literal colour, size or duration. CSS gets the palette
  as `--c-*` custom properties set at start-up from the same palette object.
- **Lesson content lives in lesson script files only.** Components never
  contain lesson-specific text or logic.
- **The scene is a pure function of time.** `sceneAt(script, t)` returns the
  complete state of the picture at time `t`. Playing, seeking, scrubbing
  backwards and jumping to a step all give the same picture for the same `t`.
  This is tested.
- **Plain language** everywhere a learner reads: captions, legend, tooltips,
  error messages from `swarm`, validation messages for script authors.

### Architecture

```
 lesson script (TypeScript data)          lab run file (JSON lines, live)
   layout + timed events + steps            ts + event fields per line
              |                                         |
              |                          parseRunLine -> paceRun -> layoutRun
              |                                         |  scriptFromRun
              v                                         v
            LessonScript  ------------------->  same shape: {layout, events, steps}
              |
   playedEvents(script)  (adds derived loop laps when layout.actionLaps)
              |
   sceneAt(script, t)  -- pure, cached compile per events array
              |
         SceneState (plain data: agents, tethers, packets, baton, tool calls,
                     memory, effects, tokens, harnesses, turns, grants)
              |
   calmScene(...) if reduced motion
              |
   +----------+-----------+---------------+-----------------+
   |                      |               |                 |
 SceneView (R3F)    sceneLabels()     formsSeen()      TokenMeter
 3D components      -> HTML label     -> Legend        (tokens)
 from theme         overlay, placed
                    without overlap
              ^
   playback store (zustand): time, playing, speed  <- Transport, keys, clock
   camera: cameraAt(steps, time) eases between per-step views
   caption: the current step's caption and notice, in the headline band
```

Layers, from the bottom up:

1. **Theme** (`src/theme/`): palette, sizes, timings, effects/look, shapes.
2. **Data model** (`src/lessons/types.ts`): layouts, events, steps, scripts.
3. **Timeline engine** (`src/timeline/`): pure functions and the playback store.
4. **Lessons** (`src/lessons/`): one data file per lesson.
5. **Live runs** (`src/live/`): turns a run file into a script, follows it live.
6. **Scene** (`src/scene/`): React Three Fiber components, one per visual form,
   plus label placement. They draw what they are given and hold no lesson logic.
7. **UI** (`src/ui/`): the HTML around the canvas: title column, legend,
   caption band, transport, token meter, landing page, style tile page.
8. **App** (`src/App.tsx`): routes by URL query.

### Technology

Viewer (`visualizer/`), versions as built:

| Package | Version | Role |
|---|---|---|
| react, react-dom | ^19.3.1 | UI |
| three | ^0.187.0 | 3D |
| @react-three/fiber | ^9.8.2 | React renderer for three |
| @react-three/drei | ^10.7.9 | `Line`, `Billboard`, `Edges` and other helpers |
| @react-three/postprocessing | ^3.2.2 | bloom in full-effects mode |
| zustand | ^5.1.0 | playback, settings and tooltip stores |
| typescript | ^7.0.2 | `tsc --noEmit` type check |
| vite | ^8.4.4 | dev server and build (`base: './'`) |
| @vitejs/plugin-react | ^6.3.1 | |
| vitest | ^5.1.2 | tests (`environment: 'node'`, `src/**/*.test.ts`) |
| @types/react, @types/react-dom, @types/three | matching | |

Scripts: `dev` (vite), `build` (`tsc --noEmit && vite build`), `preview`,
`typecheck`, `test` (`vitest run`).

If the target's package mirror has older majors, the code uses only ordinary
APIs of each (R3F `Canvas`, `useFrame`, `useThree`; drei `Line`, `Billboard`,
`Edges`; postprocessing `EffectComposer` + `Bloom`; zustand `create`), so
earlier majors (React 18, R3F 8, drei 9) should work with small changes.

Lab kit (`labkit/`): Bash and the Python 3.9 standard library only. Tests use
`unittest`. Notebooks need Jupyter (optional, from the class package mirror).

### Repository layout

```
README.md
.github/workflows/pages.yml   build + test + publish a review preview (not used by learners)
docs/
  instructor-guide.md         timings, predict-question answers, teaching notes, handout table
  learner-setup.md            installing the kit and opening the viewer
  audit.md                    each principle checked against each lesson and lab
  screenshots/                pictures per milestone (not needed to rebuild)
  superpowers/                design notes and plans for early milestones
tools/
  txt_transfer.py             convert the repo to .txt files and back (for transfer)
  test_txt_transfer.py
visualizer/
  index.html  vite.config.ts  tsconfig*.json  package.json
  src/
    main.tsx  App.tsx  styles.css
    theme/      palette, sizes, timings, effects, shapes, colourVision, tokens.css
    lessons/    types, views, find, index, lesson0, intro, lesson1..9, everyEvent
    timeline/   sceneAt, sceneState, laps, forms, validate, reducedMotion,
                camera, steps, playback, emphasis, stations, easing, usePlaybackClock
    scene/      one component per visual form, SceneView, Stage, harnessFrame,
                sceneLabels, sceneLayout, labels/ (overlay + separation), tile/
    ui/         PlayerFrame, LessonPlayer, LandingPage, Legend, Transport, ...
    live/       runEvents, pace, layout, runScript, captions, stream, useRun,
                RunPlayer, RunsList
labkit/
  README.md install.sh build.sh bin/swarm lib/swarmkit/ (Python)
  agents/ (fake agent scripts)  labs/01..09, capstone  sample/  notebooks/
  tests/ (unittest, contract.jsonl, rocky9.sh)
```

### Rebuild plan

Build in this order. Each milestone ends with its tests green and a screenshot
checked against the description.

1. **Theme and style tile.** Palette (with the colour-vision test), sizes,
   timings, effects. A static page drawing every visual form once, in its
   authored layout (section 2, "style tile"). This fixes the look before any
   motion exists.
2. **Data model and timeline engine.** Types, `sceneAt`, `durationOf`, easing,
   stations, the playback store. Tests: the same scene whether you play, seek
   or scrub backwards; tokens counted on arrival; first baton appears without
   travelling.
3. **Player frame.** Stage, SceneView, transport, caption band, legend, token
   meter, camera easing between steps, keyboard shortcuts, label overlay with
   overlap avoidance.
4. **Lessons 0 to 3,** then **4 to 9** (section 5), each passing the lesson
   rules (caption length, step length, forms per lesson, validation).
5. **Reduced motion and low effects.** `calmScene`, `calmPose`, the automatic
   low-effects switch.
6. **Landing page and lesson picker, thumbnails, takeaway card.**
7. **Lab kit:** `swarm` command and run files, `swarm serve` with live
   streaming, then the viewer's run player (`live/`), then the labs.
8. **Introduction lesson and harness stack** (harness rings, tool ring,
   caller and screen, machine ring, loop laps, tool round trips, access links).
9. **Derived loop laps** (`actionLaps`) for lessons 1–9 and lab runs.
10. **Notebooks** (optional).
11. **Docs and audit.**

#### Definition of done

- `npm test`, `npm run build` and the kit's `python3 -m unittest` all pass.
- Every lesson plays from start to end with no console errors, in full and
  low effects, and with reduced motion.
- The kit installs and every lab runs on a clean Rocky Linux 9 with no
  network and no root, and the run shows live in the viewer.

## 2. Visual layer: theme and scene

This section covers everything that decides how the 3D scene looks: the theme tokens in `visualizer/src/theme/` and the React Three Fiber components and pure helpers in `visualizer/src/scene/` (with `scene/labels/` and `scene/tile/`). It gives exact constant values, component inputs, geometry, materials, per-frame behaviour and the tests that pin each behaviour down.

Libraries: `three`, `@react-three/fiber` (`Canvas`, `useFrame`, `useThree`, `ThreeEvent`), `@react-three/drei` (`Billboard`, `Line`, `OrbitControls`, `ContactShadows`) and `@react-three/postprocessing` (`EffectComposer`, `Bloom`).

### The theme rule

The theme is the single source of every colour, size, duration, opacity, glow strength and mesh detail level. Components import from `../theme` (the barrel `theme/index.ts`) and never write a colour literal, a size, or a duration inline. The palette header says: "Every colour in the visualizer. Components never write a colour literal." The HTML layer works the same way: `main.tsx` loops over `palette` before React mounts and sets each entry as a CSS custom property on `document.documentElement`, named `--c-<name>` (for example `--c-agent`, `--c-panelBorder`, `--c-textMuted`). The style sheet uses only those variables for colour. `tokens.css` holds the HTML-layer sizes.

The few numeric literals that do appear in scene code are listed where they occur: sphere segments `12, 8` in `ToolRound`'s machine spot, capsule cap segments `4` in `Caller`, the `/4`, `/5`, `2/5` clock-hand fractions, the `0.5` row centring in `Screen`, `Math.PI / 2.05` for the orbit controls' polar limit, and the tile's own layout constants.

`theme/index.ts` re-exports `palette`, `sizes`, `timings`, `effects` and `shapes`. `colourVision.ts` is not re-exported because only tests use it.

### theme/palette.ts

The six semantic hues are based on the Okabe-Ito set, which stays distinguishable for common kinds of colour-blindness. Colour is never the only cue: every hue is paired with a shape, an icon or a motion.

```ts
export const hues = {
  agent:  '#78C6FF', // Agents, their tethers and their context rings.
  result: '#12A678', // Results and summaries travelling back up, and the done check mark.
  peer:   '#D98BB9', // Round messages between peers.
  baton:  '#F0E442', // The baton halo: who is in charge now.
  warn:   '#E69F00', // Context ring nearly full.
  error:  '#FF4B33', // Error, overflow, conflict and failure.
} as const;
export type HueName = keyof typeof hues;

export const neutrals = {
  background: '#070B14',
  fog:        '#070B14',
  brief:      '#E8EEF7', // Briefs are neutral: the document shape carries the meaning.
  tool:       '#7C8799', // Tools stay visually quiet.
  toolBeam:   '#9AA6B8',
  memory:     '#1B2A44',
  memoryRim:  '#8FA3C4',
  harness:    '#B8C4D9', // The frame of a harness: quiet, because it is the setting, not an actor.
  caller:     '#D7DEEA', // A person or a schedule. Neutral, because it is outside the system.
  skill:      '#B8C4D9', // Skills on a harness shelf: quiet cards, told apart from briefs by shape.
  ringTrack:  '#2A3550',
  text:       '#F2F5FA',
  textMuted:  '#9AA7BD',
  panel:       'rgba(12, 18, 32, 0.82)',
  panelBorder: 'rgba(143, 163, 196, 0.28)',
  white:      '#FFFFFF',
} as const;

export const palette = { ...hues, ...neutrals } as const;
export type ColourName = keyof typeof palette;
```

#### Palette tests (palette.test.ts)

- For each of the four vision kinds (`normal`, `protan`, `deutan`, `tritan`) and every unordered pair of the six `hues` (15 pairs, so 60 cases), the CIE76 distance between the two simulated colours is at least `MIN_HUE_DISTANCE = 15`.
- Every hue has a WCAG contrast ratio of at least `MIN_CONTRAST_ON_BACKGROUND = 3` against `neutrals.background`.

### theme/colourVision.ts (test support only)

- `type VisionKind = 'normal' | 'protan' | 'deutan' | 'tritan'`. `type Lab = readonly [number, number, number]`.
- Simulation matrices come from Machado, Oliveira and Fernandes (2009), severity 1.0, applied in linear RGB:

| kind | row 1 | row 2 | row 3 |
|---|---|---|---|
| protan | 0.152286, 1.052583, -0.204868 | 0.114503, 0.786281, 0.099216 | -0.003882, -0.048116, 1.051998 |
| deutan | 0.367322, 0.860646, -0.227968 | 0.280085, 0.672501, 0.047413 | -0.01182, 0.04294, 0.968881 |
| tritan | 1.255528, -0.076749, -0.178779 | -0.078411, 0.930809, 0.147602 | 0.004733, 0.691367, 0.3039 |

- `hexToLinear(hex)`: parse `#RRGGBB`. For each channel, `s = c/255`, then `s <= 0.04045 ? s/12.92 : ((s+0.055)/1.055)^2.4`.
- `apply(m, rgb)`: matrix times vector, with each output clamped to [0, 1].
- `linearToLab`: linear sRGB to XYZ (D65), giving `x = (0.4124564r + 0.3575761g + 0.1804375b)/0.95047`, `y = 0.2126729r + 0.7151522g + 0.072175b`, `z = (0.0193339r + 0.119192g + 0.9503041b)/1.08883`. Then `f(t) = t > 216/24389 ? cbrt(t) : (24389/27·t + 16)/116`, and Lab = `[116 f(y) − 16, 500 (f(x) − f(y)), 200 (f(y) − f(z))]`.
- `simulate(hex, kind): Lab`: for `normal`, no matrix is applied.
- `deltaE(a, b)`: the Euclidean distance (CIE76).
- `contrastRatio(hexA, hexB)`: the relative luminance `0.2126r + 0.7152g + 0.0722b` on linear values, giving `(hi + 0.05)/(lo + 0.05)`.

### theme/effects.ts

```ts
export type EffectsMode = 'full' | 'low';
export interface EffectsSettings { bloom: boolean; fog: boolean; shadows: boolean; litMaterials: boolean; maxPixelRatio: number; antialias: boolean; }

export const effects = {
  full: { bloom: true,  fog: true,  shadows: true,  litMaterials: true,  maxPixelRatio: 2, antialias: true  },
  low:  { bloom: false, fog: false, shadows: false, litMaterials: false, maxPixelRatio: 1, antialias: false },
};

export const look = {
  bloom:  { intensity: 0.42, threshold: 0.82, smoothing: 0.25, radius: 0.7 },
  fog:    { near: 16, far: 46 },
  shadow: { opacity: 0.55, blur: 2.6, scale: 26, far: 8, resolution: 512 },
  light:  { ambient: 0.55, key: 1.6, keyPosition: [6, 10, 8], fill: 0.5, fillPosition: [-8, 4, -6] },
  camera: { fov: 34, referenceAspect: 1.6, position: [-0.6, 12.2, 17.6], target: [-0.6, -0.55, 0],
            minDistance: 8, maxDistance: 36, dragThreshold: 4 /* px */ },
  glow:   { idle: 0.12, active: 1.15, packet: 1.3, quiet: 0.25, halo: 0.16, haloIdle: 0.04 },
  opacity: {
    shell: 0.3, shellIdle: 0.1, halo: 0.1, haloIdle: 0.03, coreIdle: 0.45, errorDim: 0.35,
    waitPulse: 0.9, idleAgent: 0.55, tether: 0.55, orbit: 0.12, toolBeam: 0.5, ghost: 0.35,
    memory: 0.9, trail: 0.5, harnessLine: 0.6, harnessFill: 0.07, slabFill: 0.16, layerFill: 0.05,
    accessIdle: 0.3, shelfDim: 0.3, machine: 0.4, machineDrop: 0.14, loopTrack: 0.45, loopTrackIdle: 0.12,
  },
  dim: 0.3,                                    // how strongly an agent shows when the step is not about it
  material: { roughness: 0.35, metalness: 0.1 },
  lowMode: { base: 0.3, gain: 0.7 },           // low-effects flat brightness = min(1, base + gain × glow)
} as const;
```

Low-effects mode is for machines without a graphics card. It turns off post-processing, fog and shadows, uses flat materials and caps the pixel ratio at 1. Everything that teaches must stay legible in both modes. In `glow`, values above 1 are the ones bloom picks up.

Tokens that are declared but not referenced outside the theme (grep-verified): `look.glow.halo`, `look.glow.haloIdle`, `look.opacity.idleAgent`, `harnessFill`, `slabFill`, `layerFill`, and `look.dim`. `look.dim` is not used in `scene/`, but `timeline/emphasis.ts` uses it as the emphasis value for agents a step does not highlight (it reaches the scene as the `emphasis` multiplier). Keep them for fidelity.

### theme/sizes.ts

All values are in scene units. One unit is roughly one and a half subagent diameters.

```ts
export const sizes = {
  agent: { radius: 0.42, orchestratorRadius: 0.68, segments: 48, haloScale: 1.28, swirlRadiusFactor: 0.62,
           swirlTube: 0.035, swirlArc: Math.PI * 1.1, outlineScale: 1.42, outlineWidth: 0.025, iconSize: 0.34,
           iconLift: 0.5, errorSpikes: 9, errorSpikeDepth: 0.22, coreFactor: 0.6, nameDrop: 0.16, waitPulseFrom: 1.04 },
  ring:  { radiusFactor: 1.75, width: 0.075, trackWidth: 0.03, segments: 96, overflowGap: 0.1, overflowDash: 12,
           warnAt: 0.8, tickLength: 0.16, tickWidth: 0.035, maxOverflow: 0.5 },
  tether: { width: 1.4, peerArcLift: 1.5, peerArcWidth: 1.2 },
  packet: { briefWidth: 0.3, briefHeight: 0.4, briefDepth: 0.04, briefFold: 0.1, briefLineInset: 0.05,
            resultRadius: 0.17, resultLargeRadius: 0.36, largeAtTokens: 400, peerRadius: 0.16, writeSize: 0.2,
            arrowLength: 0.24, arrowRadius: 0.1, arrowGap: 0.3, trailLength: 0.9, shardCount: 7, shardSize: 0.11,
            shardSpread: 0.42 },
  summarising: { steps: 4, spacing: 0.72 },
  baton: { radiusFactor: 2.5, tube: 0.05, rayCount: 8, rayLength: 0.22, rayWidth: 0.06, lift: 0.0 },
  tool:  { reach: 1.9, fanStep: 22 /*deg*/, centreAngle: 250 /*deg*/, size: 0.2, beamWidth: 0.9, orbitWidth: 0.5, orbitSegments: 128 },
  memory: { drop: 2.7, landing: 0.6, radius: 2.3, height: 0.12, rimTube: 0.03, grooves: 3, segments: 96 },
  conflict: { burstRadius: 0.34, burstPoints: 8, burstInner: 0.45, gap: 0.2 },
  retry: { badgeRadius: 0.2 },
  thumbnail: { width: 160, height: 100, agent: 6, orchestrator: 10, pad: 6, maxScale: 13, memoryHeight: 10 }, // pixels
  live: { rootSpacing: 4.5, ringRadius: 4.8, innerRingScale: 0.6, perRing: 8, slotAngle: 45, ringStep: 0.75,
          camera: { min: 9, base: 6.5, perWidth: 0.8, perDepth: 1.1 }, maxDots: 12, memoryDrop: 4.1 },
  harness: { pad: 1.6, drop: 1.1, corner: 0.6, cornerSegments: 8, lineWidth: 1.3, tools: 2.6, slab: 5.0,
             ringShare: 0.78, ringWidth: 2.2, ringSegments: 128, spoke: 0.9, arc: 220 /*deg*/, labelAngle: 40 /*deg*/,
             labelOut: 0.6, machine: -1.1, machineDash: 0.3, machineGap: 0.22 },
  shelf: { inset: 1.2, back: -0.4, lift: 0.35, cardWidth: 0.42, cardHeight: 0.56, ribbon: 0.12, litScale: 1.5,
           labelOffset: [0, -34] /* px at reference height */ },
  access: { width: 1.1, dash: 0.16, gap: 0.12 },
  screen: { width: 3.4, depth: 2.4, lift: 0.01, perRow: 22, rows: 6, barDepth: 0.13, backingOpacity: 0.6 },
  caller: { above: 2.0, back: 0.6, head: 0.26, body: 0.3, bodyHeight: 0.75, clock: 0.42, rim: 0.82, hand: 0.05, detail: 24 },
  loop: { radiusFactor: 1.7, marker: 0.16, markerDetail: 16, width: 1.1, segments: 96, dash: 0.18, gap: 0.14 },
  ground: { y: -3.3 },
  label: { gap: 6, margin: 10, nameGap: 4, maxPasses: 60, tagOffset: [0, -70], referenceHeight: 1000 },
} as const;
```

What the documented fields mean:
- `ring.radiusFactor`: the ring radius as a multiple of its agent's radius. `ring.overflowGap`: overflow spills onto a second, outer ring. `ring.warnAt`: the share of the ring that counts as nearly full, marked by a tick. `ring.maxOverflow`: how far past full the overflow arc can show.
- `packet.largeAtTokens`: a result of this many tokens or more is drawn at the large size.
- `tool.reach`: how far outside its agent a tool sits. `fanStep`: degrees between tools called by the same agent. `centreAngle`: the direction used when the centre agent calls a tool.
- `memory.drop`: how far below the centre the disc sits. `memory.landing`: how far out from the middle a write lands, as a share of the radius.
- `thumbnail`: the small lesson maps on the landing page, in pixels. `maxScale` is pixels per scene unit. These are used by the UI, not the scene.
- `live`: rule-based layout for lab runs. Agents with no parent stand in a row. Subagents stand on a ring around their parent in fixed places that never move when more join: left and right of the front first, then round the sides. `innerRingScale`: a ring around a subagent is smaller. `slotAngle`: degrees between neighbouring places. `ringStep`: each further ring is this much wider. `camera`: the camera stands back by `base` plus a share of the team's width and depth. `maxDots`: above this many events, the transport shows a count. `memoryDrop`: in lab runs, shared memory sits this far below the centre. These are used by `live/` and the UI.
- `harness`: a harness is drawn as a stack. The agents are on the floor, the tools and skills on a layer above them, and the harness as a slab on top. `tools` and `slab` are heights above the agents' centres (absolute y values in practice; see harnessFrame). `ringShare`: the rings' radius as a share of the narrower half of the footprint. `spoke`: how far a tool's spoke reaches out past the tool ring. `arc`: the arc round the back of the tool ring that tools spread over. `labelAngle`/`labelOut`: where each ring's name sits (90 degrees is the front). `machine`: the height of the machine's dashed ring, under the agents.
- `shelf`: `back` is how far behind the middle of the layer the row of tools stands. `lift` is how far the tools float above their layer. `labelOffset` is where a shelf item's name starts, just above it.
- `screen`: `perRow` characters fit across and `rows` rows fit from back to front.
- `caller`: `above` is how high above the harness ring the caller stands, `back` how far behind the screen's middle, and `rim` the inner edge of the clock's rim as a share of its radius.
- `label.tagOffset`: where a step's tag starts, above the agent. `referenceHeight`: label offsets are authored for a window this tall and scale with it.

Not referenced in rendering code (grep-verified): `agent.errorSpikes`, `summarising.spacing`, `baton.lift`, `shelf.inset`, `shelf.lift`, `shelf.back`, `packet.briefDepth` (the brief is a flat shape) and `retry.badgeRadius` (the badge is HTML). `harness.corner` and `cornerSegments` are used only by `frameOutline`, which is tested but not drawn by any component.

### theme/timings.ts

All durations are in seconds. Motion only ever shows a state or an event.

```ts
export const timings = {
  lap: { lead: 2.4, shortest: 0.8, afterSpawn: 0.4 },
  swirlPeriod: 4.5,          // working: one slow turn of the inner swirl
  waitPulsePeriod: 2.4,      // waiting: one outline pulse
  stillAt: 0.6,              // the scene time the state loops are frozen at in reduced motion
  errorFlickerPeriod: 0.9,
  errorFlickerOn: 0.6,       // share of each flicker period the error shell is at full opacity
  travel: { brief_sent: 1.6, result_returned: 1.6, message_sent: 1.4, handoff: 1.2, tool_call: 1.0,
            memory_write: 1.2, memory_read: 1.2, conflict: 1.4, failure: 1.2, retry: 1.6,
            request_received: 1.8, answer_sent: 1.8, skill_loaded: 1.6, agent_turn: 4, tools_granted: 3.5 },
  spawn: 0.5,
  screen: { typing: 22, streaming: 45 },   // characters per second
  harnessFade: 1.2,
  contextFill: 0.6,
  maxFrame: 0.25,
  cameraMove: 1.4,
  dimFade: 0.6,
  lowFps: { below: 20, forSeconds: 3, settle: 2, ignoreAbove: 1 },
  live: { stagger: 1.2, maxGap: 3, leadIn: 0.5, batch: 0.05 },
  scrubStep: 0.02,
  speeds: [0.5, 1, 1.5, 2],
  defaultSpeed: 1,
} as const;
```

- `lap`: laps of the agent loop added before each action, in lessons that ask for them. `lead` is how long before the action a lap starts, `shortest` the shortest lap worth drawing, and `afterSpawn` how soon after an agent appears its first lap may start.
- `stillAt`: chosen so the swirl is turned enough to read as a swirl and the waiting outline is still strong.
- `travel`: the default duration of each travelling event unless the script says otherwise.
- `spawn`: how long an agent takes to grow in. `harnessFade`: harness frame fade in or out. `contextFill`: how long a context ring takes to fill after tokens arrive. `maxFrame`: the longest one frame may count for. `cameraMove`: the camera glide to a new step's view. `dimFade`: how long agents take to dim or brighten when a step changes focus.
- `lowFps`: switch to low-effects automatically when frames stay below `below` fps for `forSeconds`, ignoring the first `settle` seconds and any single frame longer than `ignoreAbove`.
- `live`: lab runs re-space recorded events so they are never closer than `stagger`, never further than `maxGap`, and start `leadIn` after the run opens. `batch` is how long new lines are gathered before a redraw.
- `scrubStep`: the scrubber step. `speeds`: playback speeds offered. The second (1) is the default.

Within the scene layer only `swirlPeriod`, `waitPulsePeriod`, `errorFlickerPeriod`, `errorFlickerOn` and `stillAt` are read directly. The rest drive the timeline (`sceneAt`), which produces the `progress`, `appear`, `fill`, `show` and `present` values the components receive.

### theme/shapes.ts

```ts
type Point = readonly [number, number];
export const shapes = {
  detail: { swirlTube: 8, swirlArc: 40, batonTube: 12, batonRing: 72, iconCircle: 32, iconDot: 16, coin: 24,
            arrow: 12, peerPacket: 24, peerArc: 32, overflowDash: 8 },   // faces per curved surface
  layer: 0.002,                                   // lift between flat layers to stop z-fighting
  agent: {
    swirlTilts: [[Math.PI / 2.6, 0, 0], [Math.PI / 1.7, Math.PI / 2, 0.6]],
    errorTurn: [1.3, 2.1],                        // radians per flicker beat (x, y)
    iconAcross: 0.85, iconUp: 0.5,
  },
  icon: {
    check: [[-0.5, 0], [-0.1, -0.4], [0.5, 0.3], [0.35, 0.45], [-0.1, -0.05], [-0.35, 0.15]],
    triangle: [[0, 0.55], [-0.6, -0.45], [0.6, -0.45]],
    backing: 0.82, rim: 0.95, checkScale: 0.95, warningScale: 1.2,
    barWidth: 0.13, barHeight: 0.4, barY: 0.05, dotRadius: 0.08, dotY: -0.3,
  },
  ring: { dashFill: 0.55, dashesPerStep: 2 },
  baton: { rayOffset: 0.9 },
  brief: { rows: [-1, 0, 1], rowSpacing: 0.2, rowDrop: 0.05, rowHeight: 0.07 },
  result: { tilt: [0.5, 0.7, 0], sideFactor: 1.5 },
  coin: { thickness: 0.4 },
  shard: { innerSpread: 0.45, heightSpread: 0.45, heightSteps: 3, sizeStep: 0.5, spin: 2 },
  peerArc: { dash: 0.18, gap: 0.12, trailShare: 0.5, trailBack: 0.12 },
  toolRound: { up: 0.38, run: 0.24, resultScale: 0.7, callScale: 0.75, runGlow: 1.6, machineGlow: 0.8 },
  trail: { routeBack: 0.06, widthFactor: 2 },
  retryIcon: { size: 13, box: '0 0 24 24', arc: 'M12 5a7 7 0 1 1-6.6 4.7', head: 'M12 1.2 7.4 5l4.6 3.8z', stroke: 2.6 },
  leaderDot: 2.5,
  conflict: { lift: 0.9, forward: 0.5, meetAt: 0.6, burstFrom: 0.55, burstGrow: 0.2, tilePose: 0.85 },
  failure: { breakAt: 0.4, travelShare: 0.45, lift: 0.9, calmSpread: 0.6 },
  badge: { packetLift: 0.45, agentCorner: 1.15 },
  entry: { ringShare: 0.3, turn: 2.4, markLift: 0.35, markScale: 0.5 },
  nameAppearsAt: 0.5,
} as const;
```

Meanings: `peerArc.trailBack` is how far back along the arc (0 to 1) a message's streak begins. `toolRound` describes a round trip: the call travels up for the first `up` share of the time, the tool runs for the next `run` share, and the result comes back down for the rest. `machineGlow` is the size of the spot on the machine where a running tool works, as a share of a tool's size. `trail.routeBack` is used on a route with a corner: how far back along it the streak starts. `conflict`: the two writes meet by `meetAt` of the way through and then the clash grows. `forward` is the share of the disc radius towards the front at which the clash happens. `tilePose` is the progress used on the style tile. `failure`: the packet travels towards the parent and breaks at `breakAt`. `calmSpread` is how far apart the pieces sit when drawn still in reduced motion. `nameAppearsAt`: an agent's name tag appears once it has grown in this far.

### theme/tokens.css (HTML layer sizes)

```css
:root {
  --font: system-ui, -apple-system, 'Segoe UI', Roboto, 'Liberation Sans', Arial, sans-serif;
  --text-s: 11px; --text-m: 12.5px; --text-l: 15px; --text-xl: 26px;
  --space-xs: 3px; --space-s: 6px; --space-m: 12px; --space-l: 18px;
  --radius: 7px; --radius-pill: 999px; --line: 1px;
  --meter-width: 230px; --meter-bar: 6px; --transport-width: 760px;
  --title-width: 280px; --title-narrow: 200px; --caption-min: 150px;
  --text-headline: clamp(20px, 1.95vw, 30px); --headline-width: 900px;
  --scrim-strength: 88%; --scrim-solid: 78%;
  --caption-in: 520ms; --caption-rise: 10px;
  --main-button: 96px; --text-caption: 18px; --text-title: 30px; --space-xl: 32px;
  --landing-width: 1100px; --measure: 640px; --card-min: 230px;
  --icon: 22px; --dot: 12px; --dot-now: 16px; --bar: 2px; --tooltip-width: 260px;
}
```

The file's header comment says colours arrive as `--c-*` variables, set from palette.ts in main.tsx.

### Shared scene primitives

#### geometry.ts (pure)

`Vec3 = [x, y, z]`, re-exported from `lessons/types`. In this layout +y is up, +z points towards the viewer and +x is right.

- `along(a, b, t)`: linear interpolation.
- `distance(a, b)`: Euclidean distance.
- `trimSegment(a, b, ra, rb): [Vec3, Vec3]`: the segment shortened by `ra` at the start and `rb` at the end. With `d = distance || 1`, this returns `[along(a,b,ra/d), along(a,b,1-rb/d)]`. It is used so lines stop at sphere surfaces.
- `behind(at, from, back)`: the point `back` units from `at` towards `from`, clamped so it never goes past `from` (`along(at, from, min(1, back/d))`).
- `arcPoint(a, b, lift, t)`: `along(a,b,t)` with y raised by `lift · 4t(1−t)`. This is a parabola whose peak is `lift` at the middle.
- `arcPoints(a, b, lift, count)`: `count + 1` samples for t = i/count.
- `onRing(centre, radius, angleDeg)`: `[cx + r cos a, cy, cz + r sin a]`. 0 degrees is right (+x) and 90 degrees is towards the viewer (+z).
- `raise(p, dy)`.

#### agentSize.ts

`agentRadius(orchestrator = false)` returns 0.68 for the orchestrator and 0.42 otherwise.

#### ringLevel.ts

`type RingLevel = 'ok' | 'nearlyFull' | 'overflow'`. `ringLevel(fill)` returns `'overflow'` if `fill > 1`, `'nearlyFull'` if `fill >= 0.8`, and `'ok'` otherwise. Exactly 1.0 counts as nearlyFull, not overflow.

#### Glow.tsx: the one emissive material

Props: `{ colour: string; strength?: number = look.glow.active (1.15); opacity?: number = 1 }`. It is placed as the material child of a mesh.
- Full mode (`litMaterials` true): `meshStandardMaterial` with `color = emissive = colour`, `emissiveIntensity = strength`, `roughness 0.35`, `metalness 0.1`, `transparent = opacity < 1`, `opacity`, `depthWrite = !transparent` and `toneMapped = false`. Strengths above 1 exceed the bloom threshold and glow.
- Low mode: `meshBasicMaterial` whose colour is `new Color(colour).multiplyScalar(min(1, 0.3 + 0.7 × strength))` (memoised on colour and strength), with the same transparency and depthWrite rule and `toneMapped false`. Examples: quiet (0.25) gives ×0.475, idle (0.12) gives ×0.384, and active or packet strengths give ×1.
- It reads the mode from `useEffectsSettings()`, which returns `effects[settings.effectsMode]` from a zustand store.

#### SceneClock.tsx

`SceneClock = createContext<RefObject<number> | null>(null)`. `useSceneTime()` returns `(fallback) => clock ? clock.current : fallback`. The state loops (swirl, wait pulse, error flicker) call it with `clock.elapsedTime` from R3F as the fallback.
- In a lesson (`ui/PlayerFrame.tsx`), the provider's ref holds the playback time, so pausing freezes the loops and scrubbing is exact. In reduced motion the ref is pinned to `timings.stillAt` (0.6).
- On the style tile page the provider value is `null` in normal motion, so the loops run on real time, and `{ current: 0.6 }` in reduced motion.

#### Hover.tsx

`Hover({ info: Description | null, children })`. If `info` is null it renders the children unchanged. Otherwise it wraps them in a `<group>` with `onPointerOver`, `onPointerMove` and `onClick`, each of which calls `e.stopPropagation()` (so only the nearest element answers) and then `tooltip.show(info, clientX, clientY)`. `onPointerOut` calls `tooltip.hide`. The `Description` values come from `ui/describe` (`describeAgent`, `describeTether`, `describePacket` and so on), which is outside this section.

#### Icons.tsx

`polygon(points)` builds a closed `THREE.Shape` from 2D points. All icons are drawn on a drei `Billboard`, so they always face the camera, and all use `meshBasicMaterial` with `toneMapped false`.
- `CheckIcon({ position, size = 0.34, opacity = 1 })` is a Billboard scaled by `size`, containing three layers:
  1. A `circleGeometry(0.95, 32)` in `palette.result`, forming the rim.
  2. At z = 0.002, a `circleGeometry(0.82, 32)` in `palette.background`, forming a dark badge.
  3. At z = 0.004, scaled by 0.95, a `shapeGeometry` of the check polygon in `palette.result`.

  All three layers are `transparent` with the given opacity.
- `WarningIcon({ position, size = 0.34, opacity = 1 })` is a Billboard scaled by `size × 1.2`, containing:
  1. A triangle `[[0,0.55],[-0.6,-0.45],[0.6,-0.45]]` in `palette.error`.
  2. At `[0, 0.05, 0.002]`, a `planeGeometry(0.13, 0.4)` in background colour, forming the exclamation bar.
  3. At `[0, -0.3, 0.002]`, a `circleGeometry(0.08, 16)` in background colour, forming the dot.

  All three layers are transparent with the given opacity.
- `Burst({ position, radius, points, inner, colour })` is a flat star on a Billboard. The polygon has `2 × points` vertices. Vertex i has radius `radius` when i is even and `radius × inner` when i is odd, at angle `i/(2·points) × 2π`, starting at +x. It uses an opaque `meshBasicMaterial`.

### Stage.tsx: canvas, camera, lights, effects

`Stage({ children, pose = DEFAULT_POSE, covered = {left:0, top:0, bottom:0}, still = false })`.
- `DEFAULT_POSE = { position: look.camera.position, target: look.camera.target }`, which is position [-0.6, 12.2, 17.6] and target [-0.6, -0.55, 0]. `CameraPose` comes from `timeline/camera` and has the shape `{ position: Vec3, target: Vec3 }`.
- The `Canvas` takes these props:
  - `key={mode}`, so the whole canvas is rebuilt when the effects mode changes (anti-aliasing can only be chosen at start).
  - `frameloop={still ? 'demand' : 'always'}`. `still` is true while the lesson is paused; frames are then drawn only on invalidation.
  - `dpr={[1, fx.maxPixelRatio]}`, which is [1, 2] in full mode and [1, 1] in low mode.
  - `gl={{ antialias: fx.antialias, powerPreference: 'high-performance' }}`.
  - `camera={{ fov: 34, position: initialPose.position, manual: true }}`. `manual` stops R3F from setting the aspect itself.
  - `onPointerMissed={tooltip.hide}`.
- Children, in order:
  1. `FitCameraToWindow({covered})`, in a layout effect. With `freeWidth = max(width − covered.left, 1)` and `freeHeight = max(height − covered.top − covered.bottom, 1)`, it sets `camera.aspect = freeWidth/freeHeight` and `camera.fov = fovForAspect(aspect)`, calls `camera.setViewOffset(freeWidth, freeHeight, -covered.left, -covered.top, width, height)`, and then `updateProjectionMatrix()`. The negative offsets make the authored view centre in the uncovered part of the window, not behind the side panel, the headline or the dock. Covered sizes come from `ui/useCovered`.
  2. `fovForAspect(aspect)` is exported. If `aspect >= 1.6` it returns 34. Otherwise it returns `deg(2·atan(tan(rad(34)/2) · 1.6 / aspect))`, which widens the vertical fov so the authored horizontal extent stays visible on narrow windows.
  3. `CameraRig({pose})`. On every frame, unless `settings.cameraFree` is set, it sets `camera.position` to `pose.position`, sets the orbit controls' target to `pose.target` and calls `controls.update()` (or `camera.lookAt` if there are no controls). An effect calls `invalidate()` whenever `free` or `pose` changes, so demand-mode frames update. The camera glide itself is computed by the timeline (`cameraAt`) and passed in as `pose`.
  4. `TakeHoldWatch`. It listens on the canvas for `pointerdown` (records x and y), `pointermove` (if the pointer is down and has moved more than 4 px, it calls `setCameraFree(true)`) and `wheel` (passive; it calls `setCameraFree(true)` straight away), and on the window for `pointerup` (clears the recorded point). A plain click or tap does not free the camera. "Recentre" in the UI clears `cameraFree`.
  5. `FrameRateWatch`, only when `mode === 'full' && !still`. Each frame, if the document is not hidden, it updates `watchFrame(state, delta)` from `ui/frameRate`. When that reports `slow`, it calls `settings.switchToLowAutomatically()`, which does nothing if the user chose a mode or the mode is already low.
  6. `<color attach="background" args={[palette.background]} />`.
  7. In full mode only, `<fog attach="fog" args={[palette.fog, 16, 46]} />`, a linear fog.
  8. In full mode only (when `litMaterials` is true): `ambientLight` with intensity 0.55; `directionalLight` at [6, 10, 8] with intensity 1.6 (white); `directionalLight` at [-8, 4, -6] with intensity 0.5 and colour `palette.agent` (a blue rim fill). Low mode has no lights, because every material there is unlit.
  9. `{children}`.
  10. In full mode only, drei `ContactShadows` at `[look.camera.target[0] (-0.6), sizes.ground.y (-3.3), 0]` with `opacity 0.55`, `blur 2.6`, `scale 26`, `far 8`, `resolution 512` and `frames 1` (rendered once).
  11. `OrbitControls` with `makeDefault`, `target` set to the initial pose target (only the first pose; after that the rig moves it), `enablePan false`, `minDistance 8`, `maxDistance 36` and `maxPolarAngle π/2.05` (the camera cannot go below the horizon).
  12. In full mode only, `EffectComposer` > `Bloom` with `intensity 0.42`, `luminanceThreshold 0.82`, `luminanceSmoothing 0.25`, `radius 0.7` and `mipmapBlur`.
- Low vs full mode in summary: no fog, no lights, no contact shadows, no bloom, no anti-aliasing, a pixel ratio of 1, and `Glow` falls back to flat brightness-scaled colour. Additive halos and basic materials are identical in both modes.

### SceneView.tsx: one instant of a lesson scene

`SceneView({ scene: SceneState, layout: Layout, emphasis?: (agentId) => number = () => 1 })`. It is stateless: the same scene gives the same picture. It builds `agents = Map(id → AgentView)` and `disc = memoryCentre(layout)`.

Inputs it uses from `SceneState` (computed by the timeline, described in another section):
- `AgentView` fields: `id`, `name`, `position`, `orchestrator`, `status` (`idle | working | waiting | done | error`), `fill` (context use, where above 1 means overflow), `appear` (0 to 1 spawn growth), `retries`, `present` (0 to 1, fades out when its harness program stops).
- `TetherView {parent, child}`.
- `PacketView` fields: `id`, `kind` (`brief | result | message | memory_write | memory_read | skill`), `from`, `to` (agent id, `MEMORY`, or a station id `@in:<h>`, `@out:<h>`, `@shelf:<h>:<item>`), `progress` (0 to 1), `tokens`, `summarising`, `retry`, and `fade?` (set only in reduced motion).
- `BatonView {holder, from|null, progress}`.
- `tools: string[]` (the order of first use) and `ToolCallView {id, agent, tool, progress, calm?}`.
- `MemoryView {visible, entries:[{key, writer, conflicted}]}`.
- `EffectView`, which is either `conflict` with `agents: [a, b]`, or `failure` with `agent` and `toward` (`agentId | null`). Both have `progress` and `calm?`.
- `HarnessView` fields: `id`, `label`, `shelf`, `caller?: {kind, name}`, `machine?: string`, `around: string[]`, `screen: ScreenLine[]`, `show` (0 to 1).
- `TurnView {id, agent, progress, calm?}` and `GrantView {agent, harness, allowed, strength}`.

Render order (React order, which is also the transparent draw order between equal-depth objects):
1. **Harnesses.** For each `scene.harnesses` entry with a frame (`frameOf(layout, h.id)`), wrapped in `Hover(describeHarness(label))`, it draws `<Harness frame show={h.show × harnessFocus(scene, h.around, emphasis)} shelf caller screen machine={h.machine !== undefined} lit={grant && {items: grant.allowed, strength: grant.strength}} />`. The grant used is the first `scene.grants` entry whose `harness === h.id`.
2. **Caller links.** For each harness with a frame and a caller, with `focus = h.show × harnessFocus(...)` and wrapped in `Hover(describeTether(caller.name, orchestrator name or harness label))`:
   - a `Tether` from `callerAt(frame)` to `screenCentre(frame)` with `fromRadius = sizes.caller.body (0.3)`, `toRadius 0` and `dim = focus`;
   - if the orchestrator agent among `h.around` has `appear > 0`, a `Tether` from the screen to `along(screen, agent.position, agent.appear)` with `fromRadius 0`, `toRadius = agentRadius × appear` and `dim = focus × agent.present`. This link grows down as the agent appears.
3. **Access links.** For each harness and each agent in `h.around` with `appear === 1`, it takes `grant = (grant for this agent)?.strength ?? 0` and `strength = max(0.3, grant) × h.show × harnessFocus × a.present`. For each item in `allowedFor(layout, a.id)` (the agent layout's `tools` list filtered against the shelf, or the whole shelf if the agent has no list), if `shelfItemAt` finds a spot, it draws `<AccessLink from={a.position} to={spot} fromRadius={agentRadius} strength />`.
4. **Loops.** For each `scene.turns` entry, it draws `<Loop centre={agent.position} radius={agentRadius × 1.75} progress calm />`. Loop multiplies by its own factor of 1.7, so the track radius is `agentRadius × 1.75 × 1.7`: 1.2495 for a subagent and 2.023 for the orchestrator.
5. **Agents.** For each agent, wrapped in `Hover(describeAgent(a))`, it draws `<Agent position state={a.status} orchestrator appear dim={emphasis(id) × present} />`. If `appear === 1` it also draws `<ContextRing position agentRadius fill dim={same} />`, so the ring is absent while the agent grows in.
6. **Tethers.** For each `{parent, child}` where both exist and `child.appear > 0`, it computes `reach = along(p.pos, c.pos, c.appear)` and draws `<Tether from={p.pos} to={reach} fromRadius={rP × c.appear} toRadius={rC × c.appear} dim={min(emphasis(parent) × p.present, emphasis(child) × c.present)} />`. The tether grows out from the parent as the subagent appears.
7. **Packets.** Each packet is wrapped in `Hover(describePacket(packet, nameOf))` and drawn by the internal `Packet` function:
   - `ends = packetEnds(...)`; if it is null, nothing is drawn. `position = packetPosition(...)`.
   - `still = packet.fade !== undefined` and `opacity = fade ?? 1`.
   - `route = packetRoute(...) ?? ends`. The streak origin `from` is undefined when `still`. If the route has more than 2 points (it turns a corner), `from = alongRoute(route, max(0, progress − 0.06))`; otherwise `from = ends[0]`.
   - By kind:
     - `brief` draws `BriefPacket`.
     - `result` draws `ResultPacket` with `radius = resultRadius(packet.tokens)`.
     - `message` draws `PeerArc(ends[0], ends[1])` plus a `PeerPacket` whose `from` is `arcPoint(ends[0], ends[1], 1.5, max(0, progress − 0.12))`, or undefined when still.
     - `memory_write` and `memory_read` draw `MemoryItem` with direction write or read.
     - `skill` draws `SkillCard`.
8. **Baton.** If `scene.baton` exists and its holder exists: if `from` is not null and that agent exists, the position is `arcPoint(from.pos, holder.pos, 1.5, baton.progress)`; otherwise it is the holder's position. It is drawn as `<Baton position agentRadius={agentRadius(holder.orchestrator)} />`, wrapped in `Hover(describeBaton(holderName))`. The baton always uses the holder's radius, even mid-flight.
9. **Tool calls.** For each call whose agent exists, with `slot = scene.tools.indexOf(call.tool)`:
   - `onShelf = shelfToolFor(layout, agent.id, call.tool)`, which is the shelf spot of that tool on the agent's harness.
   - `machine = onShelf && (some harness with machine !== undefined includes this agent) ? machineUnder(onShelf) : undefined`.
   - If `onShelf` is set, it draws `<ToolRound position={onShelf} from={agent.pos} fromRadius progress calm machine />`. Otherwise it draws `<Tool position={toolPosition(layout, agent.pos, slot)} from={agent.pos} fromRadius />`.
   - The call is wrapped in `Hover(describeToolCall(agentName, tool))`.
10. **Memory.** If `scene.memory.visible`, it draws one `Hover(describeMemory(memory))` containing `<MemoryDisc position={disc} />` and, for each entry index `slot`, `<MemoryEntry disc slot conflicted />`.
11. **Effects.** Each effect is wrapped in `Hover(describeEffect(kind))` and drawn by the internal `Effect` function:
    - **Conflict.** Both agents must exist. The meeting point is `[disc.x, disc.y + 0.12/2 + 0.9, disc.z + 2.3 × 0.5]`, that is 0.96 above the disc centre and 1.15 towards the front. It draws `<Conflict position={meet} fromA={a.pos} fromB={b.pos} progress={calm ? 1 : progress} />`.
    - **Failure.** The agent must exist. The parent is `toward`'s agent, if any. With a parent, `[start, end] = trimSegment(agent.pos, parent.pos, rAgent, rParent)`. Without one, `start = agent.pos` and `end = raise(agent.pos, 0.9 / 0.45)`, which is 2.0 straight up. Then `breakPoint = along(start, end, 0.45)`.
      - If `calm`, it draws `<FailureShatter position={breakPoint} packetColour={palette.result} spread={0.6} opacity={1 − progress} />`.
      - Else if `progress < 0.4`, it draws `<ResultPacket position={along(start, breakPoint, progress/0.4)} from={start} />` at the default radius 0.17.
      - Else, with `scattered = (progress − 0.4)/0.6`, it draws `<FailureShatter position={breakPoint} packetColour={palette.result} spread={scattered} opacity={1 − scattered} />`.

`Summarising` and `ToolOrbit` are not used by SceneView. They appear only on the style tile.

### Agent.tsx

`Agent({ position: Vec3, state: 'idle'|'working'|'waiting'|'done'|'error', orchestrator = false, appear = 1, dim = 1 })`. `AgentState` is the alias of `AgentStatus` from lessons/types. The component re-exports `agentRadius`.

With `radius` = 0.42 or 0.68 and everything inside `<group position scale={max(appear, 0.002)}>` (so it grows in from almost nothing, never from scale 0):
- **Core.** `sphereGeometry(radius × 0.6, 48, 48)` with `Glow(palette.agent, strength = idle ? 0.12 : 1.15, opacity = (idle ? 0.45 : 1) × dim)`. Only non-idle cores pass the bloom threshold.
- **Shell and halo.** Two spheres of `sphereGeometry(radius, 48, 48)`:
  - the shell at scale 1, with opacity `idle ? 0.1 : 0.3`;
  - the halo at scale 1.28, with opacity `idle ? 0.03 : 0.1`.

  Each uses `meshBasicMaterial(palette.agent, transparent, opacity × dim, AdditiveBlending, depthWrite false, toneMapped false)`. This reads as glow even with bloom off.
- **working: Swirl.** A group rotating about y with `rotation.y = (sceneTime / 4.5) × 2π`. It holds two open torus arcs, each `torusGeometry(radius × 0.62, 0.035, 8 radial, 40 tubular, arc = 1.1π)`, rotated by the tilts `[π/2.6, 0, 0]` and `[π/1.7, π/2, 0.6]`. Each uses `meshBasicMaterial(white, transparent, opacity = dim, toneMapped false)`.
- **waiting: WaitPulse.** Inside a Billboard, a `ringGeometry(radius − 0.0125, radius + 0.0125, 48)` in `palette.agent` (transparent, depthWrite false). Each frame, `phase = (t mod 2.4)/2.4`, `scale = 1.04 + (1.42 − 1.04) × phase` and `opacity = 0.9 × (1 − phase)`. It expands and fades, then repeats. It does not use `dim`.
- **done.** `CheckIcon` at `iconAt = [radius × 0.85, radius + 0.5 × 0.5, 0]`, with opacity `dim`. For a subagent this is [0.357, 0.67, 0].
- **error.**
  - `ErrorFlicker`: an `icosahedronGeometry(radius × 1.22, 0)` (20 faces), drawn with `meshBasicMaterial(palette.error, wireframe, transparent)`. Each frame, `beat = floor(t/0.9)`; opacity is 1 if `t mod 0.9 < 0.54`, else 0.35, so it never vanishes. The rotation is set to `(beat × 1.3, beat × 2.1, 0)`, which makes it jump to a new orientation each beat.
  - `WarningIcon` at the same `iconAt`, with opacity `dim`.
  - The flicker ignores `dim`.
- idle has no extra parts. It is dim and still.
- **Reduced motion.** The scene clock is frozen at 0.6. The swirl sits at 0.6/4.5 of a turn; the wait pulse sits at phase 0.25 (scale 1.135, opacity 0.675); the error flicker sits on beat 0 with rotation (0, 0, 0). Because 0.6 mod 0.9 = 0.6 is not below 0.54, the shell is drawn at errorDim opacity 0.35. UNVERIFIED: whether the intent was for the error shell to be shown dim or full at stillAt; the code gives dim.

### ContextRing.tsx

`ContextRing({ position, agentRadius, fill, dim = 1 })`. It is drawn on a Billboard, so it always faces the viewer. `radius = agentRadius × 1.75` (0.735 for a subagent, 1.19 for the orchestrator). `TOP = π/2` and `TURN = 2π`. The level colour is ok → `agent`, nearlyFull → `warn`, overflow → `error`.
1. **Track.** `ringGeometry(radius − 0.015, radius + 0.015, 96)` in `ringTrack`, with opacity `dim`.
2. **Warn tick.** At angle `tickAngle = π/2 − 0.8 × 2π` (the 80 % point going clockwise from the top), a `planeGeometry(0.16, 0.035)` positioned at `(r cos, r sin, 0)` and rotated about z by `tickAngle`, so it lies tangentially. Its colour is `memoryRim` and its opacity `dim`.
3. **Fill arc.** Shown if `filled = clamp(fill, 0, 1) × 2π` is above 0. It is a `ringGeometry(radius − 0.0375, radius + 0.0375, 96, 1, thetaStart = TOP − filled, thetaLength = filled)` at z = 0.002, in the level colour, with opacity `dim`. Because it starts at `TOP − filled` and ends at TOP, it fills clockwise from 12 o'clock.
4. **Overflow (level overflow only).** With `overflow = min(max(fill − 1, 0), 0.5) × 2π`, `dashCount = max(1, round((overflow/2π) × 12 × 2))` and `dashSpan = overflow/dashCount`, there is an outer radius `outer = radius + 0.075 + 0.1`. Dash i is a `ringGeometry(outer − 0.0375, outer + 0.0375, 8, 1, TOP − (i+1) × dashSpan, dashSpan × 0.55)` in the error colour at z = 0.002. The dashes go clockwise from the top, and at most half a turn of overflow is shown. Example: fill 1.3 gives 0.3 × 24 = 7.2, which rounds to 7 dashes over 0.6π.

All ring materials are `meshBasicMaterial`, transparent, with `toneMapped false`. Colour plus shape (the tick, the dashed outer arc) separate the three levels.

### Tether.tsx

All four exports use drei `Line` (screen-space line width in pixels).
- `Tether({ from, to, fromRadius, toRadius, dim = 1 })`: a solid line along `trimSegment(from, to, fromRadius, toRadius)` in `palette.agent`, width 1.4, transparent, opacity `0.55 × dim`. It means delegation: a lasting parent → subagent link.
- `PeerArc({ from, to })`: a dashed arc of `arcPoints(from, to, 1.5, 32)` (33 points) in `palette.peer`, width 1.2, with `dashSize 0.18` and `gapSize 0.12`, at opacity 0.55. It is a route, not a lasting link, so it is dashed. It runs between the trimmed ends.
- `Trail({ at, from, colour, length = 0.9 })`: a straight streak from `behind(at, from, length)` to `at`, width `1.4 × 2 = 2.8`, at opacity 0.5. It shows the direction of travel and never extends past the start point.
- `AccessLink({ from, to, fromRadius, strength })`: a dashed line along `trimSegment(from, to, fromRadius, 0)` in `palette.harness`, width 1.1, with dash 0.16 and gap 0.12, at opacity `0.55 × strength`.

### Packet.tsx

`TravelProps = { position, from?, opacity = 1 }`. If `from` is given, a `Trail` is drawn first, in the packet's colour.
- **BriefPacket.** A Billboard document. The `Shape` is a 0.3 × 0.4 rectangle centred on the origin with the top-right corner clipped by 0.1: points `(-w,-h) → (w,-h) → (w, h−0.1) → (w−0.1, h) → (-w, h)` with w = 0.15 and h = 0.2. Material: `meshBasicMaterial(palette.brief, transparent = opacity < 1)`. Three text rows `[-1, 0, 1]`, each a `planeGeometry(0.3 − 2×0.05 = 0.2, 0.4 × 0.07 = 0.028)` at `y = row × 0.4 × 0.2 − 0.4 × 0.05`, which gives y = -0.1, -0.02 and 0.06, at z = 0.002, in `palette.memory` (dark navy). The trail is in `brief` colour.
- **ResultPacket.** Props are `{ radius = 0.17, ghost = false }`. It is a `boxGeometry` cube with side `radius × 1.5`, rotated by the fixed tilt `[0.5, 0.7, 0]` rad, with `Glow(palette.result, strength 1.3, opacity = ghost ? 0.35 : opacity)`. The trail is in `result` colour. A bigger cube means more tokens returned.
- **PeerPacket.** A `sphereGeometry(0.16, 24, 24)` with `Glow(palette.peer, 1.3, opacity)`. Its trail is in `peer` colour, with length `0.9 × 0.5 = 0.45`.
- **SkillCard.** Props are `{ scale = 1 }`. It is a Billboard scaled by `scale`, with a `planeGeometry(0.42, 0.56)` in `palette.skill` (transparent, opacity). The ribbon is a `planeGeometry(0.12, 0.28)` at `(-0.105, 0.14, 0.002)` in `palette.background`: a dark vertical strip down the upper half, left of centre. The ribbon is what tells a skill from a brief. The trail is in `skill` colour.

### Baton.tsx

`Baton({ position, agentRadius })`. With `radius = agentRadius × 2.5` (1.05 for a subagent, 1.7 for the orchestrator), inside a group at the position:
- a torus `torusGeometry(radius, 0.05, 12, 72)` rotated `[π/2, 0, 0]` so it lies flat (horizontal), with `Glow(palette.baton, 1.3)`;
- 8 rays. Ray i is at angle `i/8 × 2π`, at distance `r = radius + 0.05 + 0.22 × 0.9`. It is a `boxGeometry(0.22, 0.06, 0.06)` at `(r cos, 0, r sin)` with rotation `[0, −angle, 0]`, so its long axis points radially. Each ray uses `Glow(baton, 1.3)`.

It lies flat so it cannot be mistaken for the upright, billboarded context ring. During a handoff it travels along a 1.5-high arc from the old holder to the new one (see SceneView). In reduced motion its progress is forced to 1, so it is simply at the holder.

### Tool.tsx

- `Tool({ position, from, fromRadius })`: the free-floating tool call used when the tool is not on a harness shelf. With `[a, b] = trimSegment(from, position, fromRadius, 0.2)`, it draws a beam `Line([a, b])` in `toolBeam`, width 0.9, at opacity 0.5, and an `octahedronGeometry(0.2, 0)` at the position with `Glow(palette.tool, 0.25)`. It has no animation; it shows for as long as the call exists.
- `ToolOrbit({ centre, radius })`: a circle of 129 points on `onRing(centre, radius, i/128 × 360)` in `palette.tool`, width 0.5, at opacity 0.12. It is used on the tile only.
- `ToolRound({ position, from, fromRadius, progress, calm = false, machine? })`. With `k = {up 0.38, run 0.24}`, `[a, b] = trimSegment(from, position, fromRadius, 0.2)`, `running = progress ∈ [0.38, 0.62)` and `coming = progress ≥ 0.62`:
  - the beam a–b is always present (toolBeam, 0.9, opacity 0.5);
  - if `running || calm`, it draws an octahedron (0.2) at the tool position scaled by 1.6, with `Glow(tool, 1.15)`. This is the tool swelling and glowing on top of the resting shelf octahedron drawn by Harness;
  - if `(running || calm) && machine`, it draws a beam Line from the tool down to `machine` (toolBeam, 0.9, 0.5) and a `sphereGeometry(0.2, 12, 8)` at `machine` scaled by 0.8, with `Glow(toolBeam, 1.15)`;
  - if `!calm && progress < 0.38`, the call travels up: an octahedron of 0.2 scaled by 0.75 at `along(a, b, progress/0.38)`, with `Glow(toolBeam, 1.3)`;
  - if `!calm && coming`, the result travels down: `ResultPacket` at `along(b, a, (progress − 0.62)/0.38)` with `from = b` and radius `0.17 × 0.7 = 0.119`.
  - In reduced motion only the beam, the running tool and the machine spot are shown.

### Loop.tsx (the agent loop lap)

`Loop({ centre, radius, progress, calm = false })`. With `r = radius × 1.7` and `at(turn) = [cx + r cos a, cy, cz + r sin a]` where `a = π/2 − turn × 2π`: turn 0 is at the front (+z, nearest the viewer), and increasing turn goes clockwise as seen from above.
- **Track.** 97 points (`segments 96`, memoised on centre and r). It is a dashed `Line` in `palette.harness`, width 1.1, with dash 0.18 and gap 0.14. Its opacity is 0.45 normally. In calm mode it is `0.12 + (0.45 − 0.12) × envelope`, with `envelope = min(1, 4p, 4(1 − p))`, so it brightens in over the first quarter and fades over the last quarter.
- **Marker.** Shown only if not calm. It is a `sphereGeometry(0.16, 16, 16)` at `at(progress)`, with an opaque white `meshBasicMaterial`. It goes round once per turn (one lap = think, act, see what happened).

### MemoryDisc.tsx

- `MemoryDisc({ position })`: a `cylinderGeometry(2.3, 2.3, 0.12, 96)` with `Glow(palette.memory, 0.25, opacity 0.9)`. On top there are `grooves + 1 = 4` flat rings at `y = 0.06 + 0.002`, rotated `-π/2` about x. Ring i (0 to 3) has outer radius `2.3 × (i+1)/4` (0.575, 1.15, 1.725, 2.3) and inner radius `outer − 0.03`. Its material is `meshBasicMaterial(memoryRim)`, opaque (opacity 1) for the outermost rim (i = 3) and 0.35 for the inner grooves.
- `MemoryItem({ position, direction: 'write'|'read', from?, opacity = 1 })`: a memory piece in flight. It has an optional `Trail` in `memoryRim`; a coin `cylinderGeometry(0.2, 0.2, 0.08, 24)` with `Glow(memoryRim, 1.15, opacity)`; and an arrow cone `coneGeometry(0.1, 0.24, 12)` at `raise(position, sign × 0.3)`, where `sign = −1` for a write (the cone sits below the coin and is rotated π about x to point down) and `+1` for a read (it sits above and points up). The cone uses `Glow(memoryRim, 1.15, opacity)`.
- `MemoryEntry({ disc, slot, conflicted })`: a stored coin resting on the disc. With `r = 2.3 × 0.3 = 0.69`, the position is `[disc.x + r cos(slot × 2.4), disc.y + 0.06 + 0.04, disc.z + r sin(slot × 2.4)]` (2.4 rad steps spread entries round the inner part). It is the same coin geometry with `Glow(memoryRim, 1.15)`. If `conflicted`, it also draws a `Burst` at `raise(at, 0.35)` with radius `0.34 × 0.5 = 0.17`, 8 points, inner 0.45, in `error` colour.

### Conflict.tsx

`Conflict({ position, fromA, fromB, progress = 0.85 })`. With `side = 0.34 + 0.2 = 0.54`, A goes to the left if `fromA.x <= fromB.x`. `stopA = position ± side` along x on A's side, and `stopB` likewise on B's side. With `approach = clamp01(progress/0.6)` and `burst = clamp01((progress − 0.55)/0.2)`:
- it draws two `MemoryItem`s (direction write) at `along(fromA, stopA, approach)` and `along(fromB, stopB, approach)`, with `from` set to their agents (so trails are drawn);
- if `burst > 0`, it draws a `Burst` at `position` with radius `0.34 × burst`, 8 points, inner 0.45, in the error colour.

In reduced motion SceneView passes progress 1, giving the final picture.

### FailureShatter.tsx

`FailureShatter({ position, packetColour, spread = 1, opacity = 1 })` draws 7 shards in a deterministic pattern (no randomness), with `GOLDEN_ANGLE = π(3 − √5)`. Shard i (0 to 6):
- `angle = i × GOLDEN_ANGLE`;
- radial distance `spread × 0.42 × (0.45 + 0.55 × (i+1)/7)`;
- height `spread × ((i mod 3) − 1) × 0.42 × 0.45`;
- position `(d cos angle, height, d sin angle)` and rotation `[angle, angle × 2, 0]`;
- geometry `tetrahedronGeometry(0.11 × (1 + (i mod 2) × 0.5), 0)`;
- material `Glow(i even ? palette.error : packetColour, 1.3, opacity)`.

Half the shards are red and half keep the packet's own colour (the result green), so the viewer can tell what broke. With spread 0 all the shards sit at the break point.

### Summarising.tsx (style tile only)

`Summarising({ from, to })` draws 4 `ResultPacket`s at `t = i/3`, positioned at `along(from, to, t)` with radius `0.36 + (0.17 − 0.36) t`. The middle two are `ghost` (opacity 0.35). Together they show a large result shrinking to a small one. In lessons, summarising is instead a single result packet whose `tokens` are interpolated by the timeline from `rawTokens` to `tokens` as it travels (`sceneAt`: `tokens = raw + (e.tokens − raw) × p`, `summarising = raw > e.tokens`). The cube therefore shrinks in flight through `resultRadius`.

### Harness.tsx and harnessFrame.ts

#### harnessFrame.ts (pure)

`Frame = { min: [x, z], max: [x, z], y }`.
- `frameAround(placed: Vec3[])` returns null when nothing is placed. Otherwise it is the bounding box of the agents' x and z padded by 1.6, with `y = min(agent y) − 1.1`.
- `harnessFrame(layout, {around, extent?})` computes `round = frameAround(positions of agents in around)`. If `round` is null, or there is no extent, it returns `round`. Otherwise it returns `{min: extent.min, max: extent.max, y: round.y}`. The frame never changes size during a lesson.
- `frameOf(layout, id)` finds the harness by id and returns its frame.
- `frameOutline(frame)` gives the rounded-rectangle outline points with corner radius 0.6 and 8 segments per corner. The quarter-circle centres and start angles are `(x1−r, z0+r, −π/2)`, `(x1−r, z1−r, 0)`, `(x0+r, z1−r, π/2)` and `(x0+r, z0+r, π)`, each sweeping +π/2. The loop is closed by repeating the first point. It is not drawn in the current code.
- `ringOf(frame)` returns the centre (the middle of the rectangle) and `radius = min(halfW, halfD) × 0.78`.
- `onRing(frame, angleRad, radius, y)` returns `[cx + r cos a, y, cz + r sin a]`. Angle 0 is right and −π/2 is the back (−z). Note that this `onRing` takes radians, unlike `geometry.onRing`.
- `ringLabelAt(frame, y)` returns `onRing(frame, 40°, ringRadius + 0.6, y)`, at the front right.
- `frameLabelAnchor(frame)` is `ringLabelAt(frame, 5.0)`. `toolLayerLabelAnchor(frame)` is `ringLabelAt(frame, 2.6)`.
- `machineRadius(frame) = ringRadius + 0.9`. `machineUnder(p) = [p.x, −1.1, p.z]`. `machineLabelAnchor(frame) = onRing(frame, 40°, machineRadius + 0.6, −1.1)`.
- `screenArea(frame)` returns `{min: [cx − 1.7, cz − 1.2], max: [cx + 1.7, cz + 1.2], y: 5.0 + 0.01}`. `screenCentre(frame)` is its middle.
- `callerAt(frame) = [screen.x, 5.0 + 2.0, screen.z − 0.6]`, which is 7.0 high, slightly behind the screen. `inPortAt` and `outPortAt` both return `callerAt`.
- `shelfAngles(count)`: for one item it returns `[−π/2]` (straight behind). For more, with `span = 220° in rad`, it returns `−π/2 + (i/(count−1) − 0.5) × span`: evenly spread round the back, symmetric about −π/2. For count 0 the result is an empty array (`Array.from({length: 0})`).
- `shelfSpots(frame, count)`: `onRing(frame, angle_i, ringRadius + 0.9, 2.6)`.
- `shelfItemAt(layout, harnessId, itemName)` returns the spot of the item by its index in the shelf, or null.
- `stationAt(layout, id)` parses `@shelf:h:item`, `@in:h` or `@out:h` (via `timeline/stations.parseStation`). A shelf id gives `shelfItemAt`; an in or out id gives `callerAt(frame)`. A non-station id gives null.
- `shelfToolFor(layout, agent, tool)` finds the harness that has the agent in `around` and returns the tool's spot there.

The heights are absolute y values: the slab (harness ring) is at 5.0, the tool ring at 2.6, the agents at about y 0, the frame level at `agentY − 1.1`, and the machine at −1.1. Every agent in the only harness lesson (the Introduction) stands at y 0, so absolute y and "above the agents' centres" give the same result. A rebuild may use absolute y.

#### harnessFrame tests (harnessFrame.test.ts)

- `frameAround([[-7,0,-0.5],[-3,0,2.5]])` returns min `[-8.6, -2.1]`, max `[-1.4, 4.1]` and y `−1.1`.
- A layout extent is used when given.
- `frameOutline` is closed (first point equals last) and stays inside the rectangle at the frame's y.
- The slab is above the tools. The frame label is at y = slab, at distance `radius + labelOut` from the centre on the floor plan, and in front of the centre (z greater than cz).
- `screenCentre.x ≈ ring centre x`, `callerAt.x ≈ screen x`, the caller is higher than the screen, and the in and out ports equal `callerAt`.
- The shelf spots are at y = tools and distance `radius + spoke`. The middle of 3 is straight behind (x ≈ cx, z < cz). Angle steps are equal.
- Every agent of a harness gets the same place for the same tool, and it equals `stationAt('@shelf:assistant:read file')`. Another harness's shelf is in a different place. Unknown tools give null.
- `stationAt('main')` and `stationAt('@in:nowhere')` are both null.

#### Harness component

`Harness({ frame, show (0..1), shelf = [], caller?, screen = [], lit?: {items, strength}, machine = false })`. It is static: it never moves, and only fades via `show`.
- `Circle` is a closed `Line` of 129 points (128 segments) at `ringOf(frame).radius` and height y, in `palette.harness`, width 2.2, at opacity `0.6 × show`. One is drawn at y = 5.0 (the harness ring). A second is drawn at y = 2.6 (the tool ring) only when the shelf is non-empty.
- `MachineRing`, when `machine` is set: a dashed circle at `machineRadius` and y = −1.1, width 2.2, dash 0.3, gap 0.22, at opacity `0.4 × show`.
- For each shelf item i:
  - a spoke `Line` from `onRing(frame, angle_i, ringRadius, 2.6)` to `spots[i]`, in harness colour, width 1.3, at opacity `0.6 × show`;
  - if `machine` is set and the item is a tool, a dashed drop line from the spot to `machineUnder(spot)`, width 1.3, dash 0.3, gap 0.22, at opacity `0.14 × show`. Skills do not drop, because a skill is only instructions;
  - a skill is drawn as `SkillCard(position = spot, opacity = level.opacity × show, scale = level.scale)`;
  - a tool is drawn as `octahedronGeometry(0.2, 0)` at the spot, scaled by `level.scale`, with `Glow(palette.tool, strength = lit includes name ? 1.15 : 0.25, opacity = level.opacity × show)`.
  - The `level(name)` rule: if there is no `lit` or `lit.strength === 0`, scale 1 and opacity 1. If the item is in `lit.items`, scale `1 + 0.5 × strength` and opacity 1. Otherwise scale 1 and opacity `1 − 0.7 × strength`, which dims to 0.3 at full strength.
- `Screen` is drawn if `screen.length > 0`.
- `Caller` is drawn at `callerAt(frame)` with opacity `show`, if a caller is given.

#### Screen.tsx and screenBars.ts

`Screen({ frame, lines: ScreenLine[], show })`, where `ScreenLine = { who: 'caller'|'agent', text, shown }` and `shown` is the number of characters revealed. The screen area is 3.4 × 2.4 at y 5.01. The backing is a horizontal `planeGeometry(3.4, 2.4)` rotated `-π/2` about x, in `palette.background`, at opacity `0.6 × show`, with depthWrite false. With `char = 3.4/22` and `row = 2.4/6`, each bar is a horizontal plane of `(length × char) × 0.13` at `x = x0 + (from + length/2) × char`, `y = 5.01 + 0.01` and `z = z0 + (row + 0.5) × rowDepth`. Its colour is `palette.caller` for caller words and `palette.agent` for agent words, at opacity `show`. Row 0 is at the back (smallest z) and later rows come towards the front.

`screenBars(lines, perRow, rows): ScreenBar[]`, where `ScreenBar = {row, from, length, who}`, works as follows. For each line, start with `col = 0` and `budget = line.shown`. For each word (split on whitespace, empties dropped), stop if `budget <= 0`. If `col > 0` and `col + word.length > perRow`, wrap to `row + 1` with `col = 0`. Push the bar `{row, from: col, length: min(budget, word.length), who}`, record `last = row`, then subtract `word.length + 1` from the budget and add it to `col`. After each line, `row += 2`, which leaves a blank row between messages. Finally `scroll = max(0, last + 1 − rows)`: keep the bars with `row >= scroll` and shift them by `−scroll`, so the newest rows stay. A word longer than `perRow` at column 0 is not split.

The typing and streaming rates (22 and 45 characters per second) determine `shown` in the timeline. In reduced motion `calmScene` sets `shown = text.length`.

Tests (screenBars.test.ts):
- `'aaa bb cccc'` at perRow 7 gives `[{0,0,3},{0,4,2},{1,0,4}]`.
- With `shown = 5` for `'aaa bbb'`, the second bar has length 1. `shown 0` gives no bars.
- Two messages land on rows 0 and 2.
- 12 words with perRow 2 and rows 4 give exactly 4 bars on rows 0 to 3.

#### Caller.tsx

`Caller({ kind: 'person'|'schedule', position, opacity = 1 })` uses one shared material, `meshBasicMaterial(palette.caller, transparent, opacity)`.
- **person.** A head `sphereGeometry(0.26, 24, 24)` at y `0.75/2 + 0.26 = 0.635`, and a body `capsuleGeometry(radius 0.3, length 0.75 − 0.6 = 0.15, capSegments 4, radialSegments 24)` at the origin. This reads as head and shoulders.
- **schedule.** A clock face on a Billboard: a rim `ringGeometry(0.42 × 0.82, 0.42, 24)`, a long hand `planeGeometry(0.05, 0.21)` at `(0, 0.105)` pointing up, and a short hand `planeGeometry(0.168, 0.05)` at `(0.084, 0)` pointing right.

### sceneLayout.ts (pure)

- `centreOf(layout)` returns the orchestrator's position if there is one. Otherwise it is the mean of the agent positions, or `[0,0,0]` if there are none.
- `memoryCentre(layout) = centreOf − (layout.memoryDrop ?? 2.7)` in y.
- `memoryPoint(layout, agentPos)`: on the disc top (`cy + 0.06`), in the agent's horizontal direction from the centre, at distance `2.3 × 0.6 = 1.38`. The centre agent lands in the middle of the disc.
- `toolPosition(layout, agentPos, slot)` is the off-shelf tool placement. The base angle is `atan2(dz, dx)` from the centre to the agent, or 250° if the agent is at the centre. With `side = slot odd ? +1 : −1`, `fan = ceil(slot/2) × side × 22°`, giving 0, +22°, −22°, +44° and so on for slots 0, 1, 2, 3. The radius is `agentDistanceFromCentre + 1.9`, measured from the centre (not from the agent). The y is the agent's y.
- `resultRadius(tokens) = 0.17 + (0.36 − 0.17) × sqrt(clamp(tokens/400, 0, 1))`. The square root makes the face area grow with the tokens.

Tests (sceneLayout.test.ts):
- `centreOf` is the orchestrator, else the mean (`[3,0,2]` for peers at [5,0,0] and [1,0,4]), else the origin.
- `memoryCentre = [1, −2.7, 0]`.
- `memoryPoint` for an agent at [5,0,0] has x in (1, 3.3], z ≈ 0 and y > −2.7. The centre agent maps to the middle.
- `toolPosition` slot 0 for [5,0,0] is at distance 4 + 1.9 from the centre with x > 5. Slots 0 to 3 are all distinct. The centre agent's tool is at distance 1.9.
- `resultRadius(0) = 0.17`, `resultRadius(400) = resultRadius(4000) = 0.36`, and `resultRadius(200) > resultRadius(50)`.

### sceneLabels.ts (pure): routes, packet positions, labels

`ringReach(orch) = agentRadius × 1.75`.
- `packetEnds(packet, scene, layout): [Vec3, Vec3] | null`:
  1. If either end is a station (`stationAt` is not null), the agent is the other end; it returns null if that agent is not on screen. The agent's end is its surface point towards the station, `trimSegment(agent, station, r, 0)[0]`. The result is ordered by direction.
  2. Else, if either end is `MEMORY` (the constant from `timeline/sceneAt`), the disc point is `memoryPoint(layout, agent.position)` and the agent's end is its surface towards it.
  3. Else both ends are agents, and it returns `trimSegment(from, to, rFrom, rTo)`.
- `packetRoute(packet, scene, layout)`: if one end is an `@in` or `@out` port of a harness with a frame, the route bends through the screen. From the caller it is `[caller, screenCentre, agentSurfaceTowardScreen]`; to the caller it is `[agentSurface, screen, caller]`. Shelf stations and everything else go straight (`ends`).
- `alongRoute(route, share)`: arc-length parameterisation. `share` is clamped to [0, 1], legs are walked, and the point is interpolated within the leg. A zero-length leg returns its end, and the last leg absorbs any rounding.
- `packetPosition(packet, scene, layout)`: `[0,0,0]` if there is no route. Messages use `arcPoint(route[0], route[last], 1.5, progress)`; everything else uses `alongRoute(route, progress)`.
- `harnessFocus(scene, around, emphasis)` is 1 if none of the harness's agents are present. Otherwise it is the maximum emphasis of its agents, so a harness dims along with its agents.
- `sceneLabels(scene, layout, emphasis = () => 1): SceneLabel[]`, in this order:
  - For each harness with a frame and `show >= 0.5`, with `dim = show × harnessFocus`:
    - `harness-<id>`, kind `frame`, at `frameLabelAnchor`, text `"Harness: <label>"`;
    - if the shelf is non-empty, `layer-<id>`, kind frame, at `toolLayerLabelAnchor`, text `"Tools and skills"`;
    - if `machine` is set, `machine-<id>`, kind frame, at `machineLabelAnchor`, text `"Machine: <machine>"`;
    - if there is a caller, `caller-<id>`, kind `name`, at `raise(callerAt, −(0.375 + 0.16))`, text set to the caller's name;
    - for each shelf item, `shelf-<id>-<name>`, kind `shelf`, at its spot, with `offset [0, −34]`.
  - For each agent with `appear >= 0.5`: `name-<id>`, kind `name`, at `raise(pos, −(ringReach + 0.16))` (just below the context ring), with `dim = emphasis × present`.
  - For each agent with `retries > 0`: `retry-<id>`, kind `badge`, with the retry count as text. If a packet with `retry > 0` and `to === agent` is in flight, the anchor is `raise(packetPosition(packet), 0.45)`, so it rides on the replayed brief. Otherwise, with `corner = ringReach × 1.15`, the anchor is `[x − corner, y + corner, z]` (upper left of the agent). Badges carry no dim.
- `sceneObstacles(scene)` gives one obstacle per agent, `{id, centre: position, radius: ringReach + 0.075}`.
- `stepTags(scene, tags)` gives, for each `{agent, text}` whose agent is on screen with `appear >= 0.5`, a `tag-<agent>` label of kind `note` at `raise(pos, ringReach)`, with `offset [0, −70]` and `dim = present`.

Tests (sceneLabels.test.ts), using the `everyEvent` lesson:
- At t = 2 the names are `['orchestrator', 'worker-1', 'worker-2']`.
- There is no badge at t = 11.5.
- At t = 13.3 there is exactly one badge, text `'1'`, whose anchor x and z equal the first packet's position (to 6 decimals).
- At t = 20 the badge `'1'` is within 1.5 in x of agent w2.
- A brief gets closer to w1 between t = 2.2 and t = 3.4.
- A message at t = 21.7 has y above 0.5 (on the arc).
- A memory write at t = 15.5 has y below −1.

### Labels: scene/labels/

#### types.ts

```ts
interface LabelObstacle { id: string; centre: Vec3; radius: number }
interface SceneLabel {
  id: string;
  kind: 'name' | 'badge' | 'note' | 'frame' | 'shelf';
  anchor: Vec3;
  text: string;
  dim?: number;                       // 1 = full strength
  hint?: string;                      // note only: a second, quieter line
  offset?: readonly [number, number]; // note and shelf: pixels at reference height
}
```

The kinds are:
- `name`: an agent's name tag; it never moves.
- `badge`: a counter, such as the retry count.
- `frame`: a harness or ring name; it never moves.
- `shelf`: a tool or skill name; it moves aside like a note, with a leader line.
- `note`: an explanation with a leader line; it moves aside to avoid overlaps.

#### LabelOverlay.tsx

`LabelOverlay({ labels, ref })` is plain HTML over the canvas, so text is crisp in every mode. It renders `<div class="label-layer" ref>` containing:
- an `<svg class="leader-layer" aria-hidden>` with one `<g data-leader={id}><line/><circle r={2.5}/></g>` per note or shelf label;
- for each label, `<div class="label label-<kind>" data-label={id} style={dim !== undefined ? {opacity: dim} : undefined}>`. A badge gets a `RetryIcon` first: an SVG with viewBox `0 0 24 24`, 13 × 13 px, an arc path `M12 5a7 7 0 1 1-6.6 4.7` (stroke `currentColor`, width 2.6, round caps, no fill) and an arrowhead path `M12 1.2 7.4 5l4.6 3.8z` (filled `currentColor`). Then come `<span class="label-text">` and, if there is a hint, `<span class="label-hint">`.

The overlay only creates the elements; `LabelProjector` positions them.

Relevant CSS from `styles.css`, given so the look can be rebuilt:
- `.label-layer`: absolute, `inset 0`, `pointer-events none`, `overflow hidden`.
- `.leader-layer`: absolute, full size.
- Leader lines: stroke `--c-textMuted`, width `--line`, opacity 0.6. Leader dots: fill `--c-text`.
- `.label`: absolute at top 0 and left 0, `white-space nowrap`, `will-change transform`.
- `.label-name`: a pill (`--radius-pill`) with `--c-panel` background, `--c-text` colour, `--text-s`, letter-spacing 0.02em, padding `1px var(--space-s)`.
- `.label-frame` and `.label-shelf`: a 1px `--c-panelBorder` border, `--radius`, `--c-panel` background, colour `--c-harness`, `--text-s`, letter-spacing 0.08em and uppercase, so they are never confused with agent names.
- `.label-note`: a flex column with padding `var(--space-xs) var(--space-s)`, the same border, radius and background. Its `.label-text` has weight 650 at `--text-m`. `.label-hint` is `--c-textMuted` at `--text-s`.
- `.label-badge`: a flex pill with gap `--space-xs`, `--c-brief` background, `--c-background` text, weight 700, `--text-s`.
- At `max-width 1300px` or `max-height 800px`, hints are hidden and notes shrink to `--text-s` with padding `1px var(--space-s)`.

#### LabelProjector.tsx

`LabelProjector({ labels, obstacles = [], overlay: RefObject<HTMLDivElement> })` lives inside the Canvas and returns null. It reuses two `Vector3`s. On every frame:
1. It computes `zoom = tan(34°/2) / tan(camera.fov/2)` and `scale = (size.height / 1000) × zoom`. Pixel offsets were authored for a 1000 px tall window at fov 34.
2. For each label with a DOM element (`[data-label=id]`), it projects the anchor. `inView = −1 < ndc.z < 1`. The element and its leader group get `visibility` hidden or visible; labels out of view are skipped. The screen anchor is `ax = (x+1)/2 × width` and `ay = (1−y)/2 × height`, and `w` and `h` come from `offsetWidth` and `offsetHeight`. The box depends on the kind:
   - `name` and `frame`: `{x: ax − w/2, y: ay + 4, fixed: true}`. They hang just below the anchor.
   - `badge`: centred on the anchor, fixed.
   - `note` and `shelf`: `{x: ax + dx × scale − w/2, y: ay + dy × scale − h/2}`, movable. The offset defaults to [0, 0].
3. Each obstacle is projected. If it is in view, its screen radius is measured by projecting the point one world radius along the camera's right vector (the column 0 of `matrixWorld`, added to the unprojected centre). It is added as a fixed square box `obstacle-<id>` of side 2r.
4. Every `.panel` element inside the overlay's parent is added as a fixed box, in coordinates relative to the overlay.
5. It runs `separateLabels(boxes, size)`. For each output box that is a label, it sets `transform: translate(x px, y px)` (1 decimal place, written only when changed). If the box intersects any panel box it is hidden, and so is its leader. For notes and shelves, the leader line runs from the anchor to the nearest point on the box edge (`clamp(anchor, box)`) and the dot sits at the anchor. Attributes are written to 1 decimal place, only when changed.

#### separateLabels.ts

`LabelBox {id, x, y, w, h, fixed?}` and `Bounds {width, height}`.

`separateLabels(boxes, bounds, {gap = 6, margin = 10, maxPasses = 60} = {})` is pure and deterministic:
1. Copy the boxes. Clamp each into the bounds: `x ∈ [margin, max(margin, W − w − margin)]`, and the same for y.
2. Repeat up to 60 passes. For each pair `i < j`, compute the overlap with the gap: `dx = min(right) − max(left) + gap` and `dy = min(bottom) − max(top) + gap`. It is a hit if both are above 0. Skip the pair if there is no hit or both boxes are fixed.
   - Share of the move: `shareA = a.fixed ? 0 : b.fixed ? 1 : 0.5`, and `shareB = 1 − shareA`.
   - If `dy <= dx`, separate vertically. `sign = (a centre y <= b centre y) ? 1 : −1`; then `a.y −= sign × dy × shareA` and `b.y += sign × dy × shareB`. Ties move the earlier box up.
   - Otherwise do the same horizontally with dx.
   - Re-clamp both boxes.
3. Stop early once a pass moves nothing.

Fixed boxes are also clamped onto the screen. `anyOverlap(boxes)` reports whether any pair overlaps with gap 0.

Tests (separateLabels.test.ts, bounds 800 × 600, boxes 100 × 30):
- Two overlapping boxes are separated.
- Three identical boxes are separated.
- Non-overlapping input is returned equal to itself.
- Boxes near or past the edges all end within [0, W] × [0, H] with no overlap.
- A fixed box is unchanged and the other box moves.
- The result is deterministic and the input is not mutated.

### Style tile: scene/tile/

`tileLayout.ts` is one static, authored arrangement that shows every form, using the lesson meanings.
- Constants: `CENTRE = [-2.4, 0, 0]`, `SUBAGENT_RING = 4.9`, `TOOL_ORBIT = 6.6`, `MEMORY_DROP = 2.7`.
- Agents. Positions on the subagent ring use `geometry.onRing(CENTRE, 4.9, deg)`, where 90 degrees points towards the viewer.

| id | name | position | state | fill |
|---|---|---|---|---|
| orchestrator (orchestrator) | orchestrator | CENTRE | working | 0.87 |
| w1 | worker-1 | ring 208° | idle | 0 |
| w2 | worker-2 | ring 150° | working | 0.4 |
| w3 | worker-3 | ring 262° | waiting | 0.55 |
| w4 | worker-4 | ring 322° | done | 0.3 |
| w5 | worker-5 | ring 22° | error | 0.5 |
| pa | peer-a | [5.0, 0, -2.6] | working | 0.35 |
| pb | peer-b | [6.8, 0, 1.6] | idle | 1.3 |

- Derived points:
  - `memoryCentre = CENTRE − 2.7 y` and `memoryTop = memoryCentre + 0.06 y`.
  - `onDisc(agent, share = 0.6)` is `along(CENTRE, agent, 2.3 × share / 4.9)` with y set to `memoryTop`.
  - The tool sits at `onRing(CENTRE, 6.6, 172)`.
  - The write runs from CENTRE to `along(CENTRE, memoryTop, 0.72)`.
  - The read runs from `onDisc(w2)` to `along(that, w2, 0.3)`.
  - The conflict is at `[memoryTop.x, memoryTop.y + 0.9, memoryTop.z + 2.3 × 0.5]`.
  - The failure is at `along(CENTRE, w5, 0.42)` and the retry at `along(CENTRE, w5, 0.72)`.
  - The peer packet is at `arcPoint(pa, pb, 1.5, 0.55)`, with its trail from the arc at 0.35.
  - The brief is at `along(CENTRE, w1, 0.55)`, from CENTRE.
  - The result is at `along(w2, CENTRE, 0.27)`, from w2.
  - Summarising runs from `along(w4, CENTRE, 0.2)` to `along(w4, CENTRE, 0.72)`.
  - The baton is at peer-a.
- Tethers run from the orchestrator to each of the 5 subagents.
- Tokens: orchestrator 4200, worker-1 0, worker-2 1900, worker-3 2600, worker-4 1450, worker-5 2330.
- `tileLabels`: a `name` label for every agent at `pos − (rRing + 0.16)`; a badge `retry-badge` with text `'2'` at `retryAt + 0.45 y`; and notes (`id`, anchor, text, hint, offset px):
  - orchestrator: top of the orchestrator, "Orchestrator" / "the larger agent", [140, −73]
  - ring-warn: the orchestrator ring's right edge, "Context ring: nearly full" / "amber, past the mark", [152, −21]
  - idle: top of w1, "Agent: idle" / "dim and still", [−150, −70]
  - ring-empty: the w1 ring's left edge, "Context ring: empty" / "a fresh start", [−123, −29]
  - working: top of w2, "Agent: working" / "slow inner swirl", [−35, −101]
  - ring-ok: the w2 ring's left edge, "Context ring" / "fills clockwise", [−131, 74]
  - waiting: top of w3, "Agent: waiting" / "thin outline pulse", [−40, −95]
  - done: top of w4, "Agent: done" / "check mark", [57, −100]
  - error: top of w5, "Agent: error" / "jagged flicker, warning icon", [162, −64]
  - tether: the midpoint of CENTRE to w2, "Delegation" / "a tether from parent to subagent", [−65, −25]
  - brief: "Brief" / "a document travelling down", [5, −78]
  - result: "Result" / "a block travelling back up", [5, 55]
  - summarising: the midpoint, "Summarising" / "a large result shrinks to a small one", [189, −131]
  - tool: "Tool call" / "a short beam to an angular solid", [−35, 53]
  - memory: `[mc.x − 2.3 × 0.5, memoryTop.y, mc.z + 2.3 × 0.7]`, "Shared memory" / "a flat disc below the agents", [−40, 110]
  - write: "Memory write" / "drops into the disc", [−108, 15]
  - read: "Memory read" / "rises from the disc", [−61, 76]
  - conflict: "Conflict" / "two writes collide", [130, 120]
  - failure: "Failure" / "the packet shatters", [41, 79]
  - retry: "Retry" / "same path again, with a counter", [−38, 113]
  - peer-message: "Message between peers" / "a round packet on an arc", [150, −90]
  - baton: at peer-a, "Baton" / "shows who is in charge now", [40, −150]
  - ring-overflow: the pb ring's right edge, "Context ring: overflow" / "red, spills outside the ring", [60, −120]

  "Top" means `pos + agentRadius` in y, and a ring edge is `pos ± agentRadius × 1.75` in x.
- `tileObstacles` gives one obstacle per agent, with radius `rAgent × 1.75 + 0.075`.

`StyleTile.tsx` draws the following, in order:
1. Each agent as `Agent` plus a `ContextRing`, with no dim and appear 1.
2. The tethers, with `fromRadius` set to the orchestrator radius and `toRadius` to the subagent radius.
3. A brief, a result, and Summarising.
4. A `ToolOrbit` at CENTRE with radius 6.6, and a `Tool` from w2.
5. A `MemoryDisc`, a write `MemoryItem`, a read `MemoryItem`, and a `Conflict` at the default progress 0.85.
6. A `FailureShatter` (result colour, spread 1), and a `BriefPacket` at the retry point (from CENTRE).
7. The `PeerArc`, the `PeerPacket`, and a `Baton` at peer-a with the subagent radius.

The harness stack is not on the tile because it needs a taller view. The tile page (`ui/StyleTilePage.tsx`) uses `<Stage>` with the default pose, the SceneClock rule described above, the projector and overlay with `tileLabels` and `tileObstacles`, and a `TokenMeter` with the tile's tokens (open if `?meter=open`).

### How the page wires the scene (from ui/PlayerFrame.tsx)

`scene = calm ? calmScene(sceneAt(script, time)) : sceneAt(script, time)`, and `emphasis(agent) = emphasisAt(steps, time, agent)`. The labels are `sceneLabels(scene, layout, emphasis)` followed by `stepTags(scene, currentStep.tags)`; the obstacles are `sceneObstacles(scene)`. The pose is `calm ? calmPose(layout) : cameraAt(steps, time, DEFAULT_POSE)`. The scene clock ref is `calm ? 0.6 : time`. The JSX is `<Stage pose covered still={!playing}>`, containing `<SceneClock.Provider value={clock}><SceneView/></SceneClock.Provider>` and `<LabelProjector/>`. `<LabelOverlay/>` is a sibling after the Stage. The wrapper div has class `stage calm` in reduced motion.

`calmScene` (in timeline/reducedMotion.ts, summarised here for its visual effect):
- every agent has `appear` set to 1;
- each packet gets `progress = p < 0.5 ? 0 : 1` and `fade = |1 − 2p|`, so it fades out at its start and fades in at its end with no streak;
- the baton's progress is 1;
- effects, turns and tool calls get `calm: true`;
- the screen text is shown whole.

### Visual encoding catalogue

| Concept | Shape / geometry | Colour token | Size tokens | Motion (full) | Reduced motion |
|---|---|---|---|---|---|
| Agent (subagent) | Glowing core sphere (r × 0.6) inside an additive shell sphere (r) and a halo (r × 1.28) | `agent` #78C6FF | `agent.radius` 0.42, `coreFactor`, `haloScale`, `segments` 48 | Grows from scale 0.002 to 1 over `timings.spawn` 0.5 s (appear) | Appears at full size |
| Orchestrator | The same form, larger | `agent` | `orchestratorRadius` 0.68 | Same | Same |
| Idle | Core glow 0.12, core opacity 0.45, shell 0.1, halo 0.03 | `agent` | — | Still | Still |
| Working | Two white open torus arcs (1.1π) inside the sphere, tilted | `white` | `swirlRadiusFactor` 0.62, `swirlTube` 0.035 | Rotates about y once per `swirlPeriod` 4.5 s | Frozen at t = 0.6 s |
| Waiting | A thin billboard outline ring | `agent` | `outlineWidth` 0.025, scale 1.04 → 1.42 | Expands and fades (opacity 0.9 → 0) every 2.4 s | Frozen at phase 0.25 |
| Done | Check mark on a dark disc with a green rim, upper right of the agent | `result`, `background` | `iconSize` 0.34, `iconAcross` 0.85, `iconUp` 0.5 | None | Same |
| Error | Red wireframe icosahedron (r × 1.22) plus a red warning triangle with "!" | `error` | `errorSpikeDepth` 0.22, `warningScale` 1.2 | Jumps rotation every 0.9 s; opacity 1 for 0.54 s, then 0.35 | Frozen (see the Agent section) |
| Dimmed (off-focus step) | Opacities multiplied by `dim = emphasis × present` | — | — | Fades over `dimFade` 0.6 s (timeline) | Same |
| Context ring | Billboard track ring plus a fill arc clockwise from 12 o'clock, plus a tick at 80 % | Track `ringTrack`, tick `memoryRim`, fill `agent` | radius = agentR × 1.75, `width` 0.075, `trackWidth` 0.03, tick 0.16 × 0.035 | Fill rises over `contextFill` 0.6 s (timeline) | Same |
| Context nearly full (≥ 0.8) | Same, past the tick | `warn` #E69F00 | — | — | — |
| Context overflow (> 1) | Fill arc full, plus a dashed outer arc (dashes cover 55 % of each step), up to 0.5 turn | `error` | `overflowGap` 0.1, `overflowDash` 12, `maxOverflow` 0.5 | — | — |
| Tether / delegation | Solid straight line between the sphere surfaces | `agent`, opacity 0.55 | width 1.4 px | Grows from the parent as the child appears | Present at once |
| Brief | Flat billboard document with a clipped corner and 3 dark text rows | `brief` #E8EEF7, rows `memory` | 0.3 × 0.4, fold 0.1 | Travels parent → child (1.6 s) with a 0.9 trail | Fades out at start, then in at end; no trail |
| Result | Tilted cube, side = radius × 1.5 | `result` #12A678, glow 1.3 | radius 0.17 → 0.36 by sqrt(tokens/400) | Travels child → parent (1.6 s) with a trail | Fades as above |
| Summarising | Result cube shrinking in flight (lessons); 4 cubes large → small, middle two ghosted (tile) | `result` | `resultLargeRadius` 0.36 → `resultRadius` 0.17; `summarising.steps` 4 | Tokens interpolate raw → final along the path | Fades as above |
| Peer message | Sphere on a dashed parabolic arc (lift 1.5) | `peer` #D98BB9 | `peerRadius` 0.16, arc width 1.2, dash 0.18 / gap 0.12 | Rides the arc (1.4 s), trail 0.45 | Fades; the arc is still drawn |
| Handoff / baton | Flat horizontal torus with 8 radial rays | `baton` #F0E442, glow 1.3 | radius = agentR × 2.5, tube 0.05, rays 0.22 × 0.06 | Arcs from the old holder to the new one (1.2 s) | Shown at the holder |
| Tool call (no harness) | Beam line to a small octahedron, placed outside the agent and fanned per slot | Beam `toolBeam`, solid `tool`, glow 0.25 | `tool.size` 0.2, `reach` 1.9, `fanStep` 22°, beam 0.9 px, opacity 0.5 | Static while the call lasts | Same |
| Tool round trip (harness shelf) | Beam to the shelf tool; a small call octahedron up, the tool swells ×1.6 and glows, a small result cube (×0.7) down | `toolBeam`, `tool`, `result` | `toolRound` up 0.38 / run 0.24 | Call 1.0 s by default | Only the beam and the glowing tool (plus the machine spot) |
| Machine work | Beam from the running tool down to a glowing sphere on the machine ring | `toolBeam` | sphere 0.2 × 0.8 | While running | While calm |
| Skill card | Billboard plane with a dark ribbon strip | `skill` #B8C4D9, ribbon `background` | 0.42 × 0.56, ribbon 0.12 | Sits on the shelf; as a packet it travels shelf → agent (1.6 s) | Fades |
| Agent loop lap | Dashed horizontal circle round the agent plus a white marker sphere | `harness`, `white` | radius = agentR × 1.75 × 1.7, marker 0.16, dash 0.18 / gap 0.14 | Marker goes clockwise from the front once per lap (`agent_turn` 4 s) | No marker; the track brightens and fades (0.12 ↔ 0.45) |
| Allowed-tools access links | Dashed lines from the agent to each allowed shelf item | `harness`, opacity 0.55 × strength | width 1.1, dash 0.16 / gap 0.12 | Strength rises from 0.3 to the grant strength during `tools_granted` (3.5 s); granted items grow ×1.5 and others dim to 0.3 | Same (it is a strength, not a motion) |
| Harness rings | Horizontal circle at y 5.0 (harness) and y 2.6 (tools, if the shelf is non-empty); spokes out to the items | `harness`, opacity 0.6 × show | ringShare 0.78, ringWidth 2.2 px, spoke 0.9, arc 220° | Fade in or out over `harnessFade` 1.2 s; static otherwise | Same |
| Screen | Dark horizontal panel on the harness ring with word bars | `background` 0.6; bars `caller` and `agent` | 3.4 × 2.4, 22 characters × 6 rows, bar depth 0.13 | Words grow at 22 (typing) or 45 (streaming) characters per second; rows scroll | Text whole |
| Caller: person | Sphere head plus a capsule body, at y 7.0 above the screen | `caller` #D7DEEA | head 0.26, body 0.3, bodyHeight 0.75 | Static; linked by a tether to the screen and down to the orchestrator | Same |
| Caller: schedule | Billboard clock ring with two hands | `caller` | clock 0.42, rim 0.82, hand 0.05 | Static | Same |
| Request / answer | A brief or result packet routed caller → screen → agent (or back) | As brief or result | — | 1.8 s, along a cornered route; the trail follows the route | Fades |
| Machine ring | Dashed circle at y −1.1 under the tools; dashed drops from each tool | `harness`, 0.4 (ring), 0.14 (drops) | radius = ringR + 0.9, dash 0.3 / gap 0.22 | Static | Same |
| Shared memory disc | Cylinder disc with 3 faint grooves and a bright rim | `memory` #1B2A44 at 0.9, grooves and rim `memoryRim` | radius 2.3, height 0.12, drop 2.7 (4.1 in lab runs) | Static | Same |
| Memory write / read | Coin with a cone arrow below (write, pointing down) or above (read, pointing up) | `memoryRim`, glow 1.15 | coin 0.2 × 0.08, arrow 0.1 × 0.24, gap 0.3 | Agent → disc point (write) or back (read), 1.2 s | Fades |
| Memory entry | Coin resting on the disc | `memoryRim` | ring 0.69, 2.4 rad per slot | Static | Same |
| Conflict | Two write coins converge above the front of the disc, then a red 8-point star grows; the entry gets a small star | `error` | burst 0.34 (entry mark 0.17), inner 0.45, gap 0.2 | Approach until 0.6, burst grows 0.55 → 0.75 (1.4 s) | Final picture |
| Failure | Result cube flies 40 % of the way, then 7 tetra shards (alternating red and result green) scatter and fade | `error` + `result` | shards 0.11 / 0.165, spread 0.42 | 1.2 s; breaks at 0.4 | Shards at spread 0.6, fading with progress |
| Retry badge | HTML pill with a circular arrow icon and the count; it rides 0.45 above the replayed brief, then rests at the agent's upper left | `brief` background, `background` text | icon 13 px; corner = ringReach × 1.15 | Follows the packet | Follows the faded packet's position |
| Cost | HTML token meter panel (total plus per-agent bars), appears with the first tokens; not a 3D form | Bars `agent` on a `ringTrack` track | `--meter-width` 230px, `--meter-bar` 6px | Counts up with events | Same |
| Name tags | HTML pill below the context ring; harness, ring and machine names in small caps with a border | `panel`, `text`, `harness` | nameDrop 0.16, nameGap 4 px | Appear once appear ≥ 0.5 or show ≥ 0.5 | Same |

### Known gaps (UNVERIFIED)

- UNVERIFIED: whether the error shell in reduced motion was meant to be shown at full opacity. By the formula at `stillAt` 0.6, it is at errorDim 0.35 with no rotation.
- RESOLVED: harness heights are used as absolute y; all harness agents stand at y 0, so this matches the comment.

## 3. Timeline engine and data model

This section specifies the pure, framework-free core of the visualizer: the lesson data model (`visualizer/src/lessons/types.ts`), the camera helper (`visualizer/src/lessons/views.ts`), and every file in `visualizer/src/timeline/`. With the exception of `playback.ts` (a zustand vanilla store) and `usePlaybackClock.ts` (a React hook), everything here is a pure function of its inputs. The central design rule is:

> The scene is never stored. It is always recomputed as `sceneAt(script, time)`. Playback holds only a clock. Play, seek and scrub therefore always agree exactly.

All 111 tests in `visualizer/src/timeline/*.test.ts` pass against the current source (checked with `npx vitest run src/timeline`). Their guaranteed behaviours are listed per file below and make up the acceptance criteria for a rebuild.

### File map

| File | Role |
|---|---|
| `lessons/types.ts` | The data model for lessons and lab runs (layout + timed events + steps). |
| `lessons/views.ts` | `view()` camera helper and `STACK_LIFT`. |
| `timeline/easing.ts` | `clamp01`, `easeInOut`, `progressAt`. |
| `timeline/sceneState.ts` | Output types: `SceneState` and every `*View`. |
| `timeline/sceneAt.ts` | `sceneAt`, `durationOf`, `agentsIn`, `MEMORY`. Builds the scene for one instant. |
| `timeline/laps.ts` | `withActionLaps`, `playedEvents`. Derives agent-loop laps before actions. |
| `timeline/stations.ts` | Harness station ids (`@in:`, `@out:`, `@shelf:`) and helpers `harnessOf`, `allowedFor`, `parseStation`. |
| `timeline/forms.ts` | `FORMS` list for the legend, `formsSeen`. |
| `timeline/validate.ts` | `validateScript`: author-facing problem messages. |
| `timeline/reducedMotion.ts` | `wantsReducedMotion`, `calmScene`, `calmPose`. |
| `timeline/camera.ts` | `CameraPose`, `cameraAt` (step camera with gliding). |
| `timeline/steps.ts` | `stepIndexAt`. |
| `timeline/emphasis.ts` | `emphasisAt` (dimming agents not highlighted by the current step). |
| `timeline/playback.ts` | `Playback` store type and `createPlayback`. |
| `timeline/usePlaybackClock.ts` | React hook that ticks the store once per animation frame. |

### Constants used by this section (from `visualizer/src/theme`)

The timeline reads these values from `timings` (`theme/timings.ts`), `look` (`theme/effects.ts`) and `sizes` (`theme/sizes.ts`). They are reproduced here because the behaviour depends on them exactly. All times are in seconds.

```ts
timings = {
  lap: { lead: 2.4, shortest: 0.8, afterSpawn: 0.4 },
  swirlPeriod: 4.5,
  waitPulsePeriod: 2.4,
  stillAt: 0.6,
  errorFlickerPeriod: 0.9,
  errorFlickerOn: 0.6,
  travel: {
    brief_sent: 1.6,
    result_returned: 1.6,
    message_sent: 1.4,
    handoff: 1.2,
    tool_call: 1.0,
    memory_write: 1.2,
    memory_read: 1.2,
    conflict: 1.4,
    failure: 1.2,
    retry: 1.6,
    request_received: 1.8,
    answer_sent: 1.8,
    skill_loaded: 1.6,
    agent_turn: 4,
    tools_granted: 3.5,
  },
  spawn: 0.5,                         // agent grow-in time
  screen: { typing: 22, streaming: 45 }, // characters per second
  harnessFade: 1.2,                   // harness frame fade in/out
  contextFill: 0.6,                   // context ring easing after tokens arrive
  maxFrame: 0.25,                     // longest real-time frame counted by the clock
  cameraMove: 1.4,                    // camera glide between step views
  dimFade: 0.6,                       // emphasis fade between steps
  lowFps: { below: 20, forSeconds: 3, settle: 2, ignoreAbove: 1 },
  live: { stagger: 1.2, maxGap: 3, leadIn: 0.5, batch: 0.05 },
  scrubStep: 0.02,
  speeds: [0.5, 1, 1.5, 2],
  defaultSpeed: 1,
} as const;

look.dim = 0.3;                        // strength of an agent the current step is not about
look.camera = { position: [-0.6, 12.2, 17.6], target: [-0.6, -0.55, 0], ... }; // DEFAULT_POSE in scene/Stage.tsx

sizes.live.camera = { min: 9, base: 6.5, perWidth: 0.8, perDepth: 1.1 }; // used by frameAgents (calmPose)
sizes.harness.pad = 1.6;   // frame padding round agents (harnessFrame)
sizes.harness.drop = 1.1;  // frame level below the lowest agent (harnessFrame)
```

Only `lap`, `travel`, `spawn`, `screen`, `harnessFade`, `contextFill`, `maxFrame`, `cameraMove`, `dimFade`, `speeds`, `defaultSpeed` and `look.dim` are read by the timeline files. The rest are listed for context and belong to other sections.

---

### Data model: `lessons/types.ts`

Everything is plain JSON-serialisable data. A lesson script and a lab run have the same shape: a layout plus a list of timed events (and steps).

```ts
export type Vec3 = readonly [number, number, number];

export type AgentStatus = 'idle' | 'working' | 'waiting' | 'done' | 'error';

export interface AgentLayout {
  id: string;
  name: string;
  position: Vec3;
  orchestrator?: boolean;
  /** How many tokens fit in this agent's context window. */
  contextBudget: number;
  /** The shelf items of its harness this agent may use. Missing means all of them. */
  tools?: readonly string[];
}

/** Something on a harness's shelf: a tool the agent can run, or a skill whose instructions it can load. */
export interface ShelfItem {
  name: string;
  kind: 'tool' | 'skill';
}

/** A harness: the program that runs some agents. Drawn as a frame round them. */
export interface HarnessLayout {
  id: string;
  /** What the program is, in a few words, such as "a coding assistant". */
  label: string;
  /** The agents it runs. The frame is drawn round where they stand, unless `extent` says otherwise. */
  around: readonly string[];
  /** Tools and skills every agent it runs can reach, standing along the back of the frame. */
  shelf?: readonly ShelfItem[];
  /** Show the ports where requests come in and answers go out, at the caller's end of the harness. */
  ports?: boolean;
  /** Who sends this harness its requests and gets its answers: a person, or a schedule that starts it. Stands beside the ports. */
  caller?: { kind: 'person' | 'schedule'; name: string };
  /**
   * The machine the harness runs on, in a few words, such as "this computer: files and shell".
   * Drawn as a dashed ring under the agents, which the tools reach down to when the harness runs them.
   */
  machine?: string;
  /** The frame's corners on the floor, [x, z], when it should be larger than its agents need (to make room for a shelf). */
  extent?: { min: readonly [number, number]; max: readonly [number, number] };
}

export interface Layout {
  agents: readonly AgentLayout[];
  /** Programs that run the agents. Each appears when a harness_started event says so. Lessons only. */
  harnesses?: readonly HarnessLayout[];
  /** How far below the centre shared memory sits, if not the usual distance. Lab runs use this to keep the disc clear of the ring of subagents. */
  memoryDrop?: number;
  /** Draw one lap of the agent loop before each thing an agent does, without the script writing turns. */
  actionLaps?: boolean;
  /** Show the shared memory disc from the start. Otherwise it appears on first use. */
  memory?: boolean;
}

interface At {
  /** When the event starts, in seconds from the start of the script. */
  t: number;
}

interface Travels {
  /** How long the event takes, in seconds. Defaults per event type. */
  duration?: number;
}

export type TimelineEvent = At &
  (
    | { type: 'agent_spawned'; agent: string; parent?: string }
    | { type: 'agent_status_changed'; agent: string; status: 'idle' | 'working' | 'waiting' }
    | ({ type: 'brief_sent'; from: string; to: string; tokens: number } & Travels)
    | ({ type: 'result_returned'; from: string; to: string; tokens: number; /** Size before summarising. */ rawTokens?: number } & Travels)
    | ({ type: 'message_sent'; from: string; to: string; tokens: number } & Travels)
    | ({ type: 'handoff'; /** Omit for the first baton, which simply appears. */ from?: string; to: string } & Travels)
    | ({ type: 'tool_call'; agent: string; tool: string; /** Tokens the tool's answer adds to the agent's context. */ tokens?: number } & Travels)
    | { type: 'context_changed'; agent: string; /** Tokens added (or removed, if negative) by the agent's own work. */ delta: number }
    | ({ type: 'memory_write'; agent: string; key: string } & Travels)
    | ({ type: 'memory_read'; agent: string; key: string; tokens?: number } & Travels)
    | ({ type: 'conflict'; agents: readonly [string, string]; key: string } & Travels)
    | ({ type: 'failure'; agent: string } & Travels)
    | ({ type: 'retry'; agent: string; attempt: number; tokens?: number } & Travels)
    | { type: 'agent_finished'; agent: string; ok?: boolean }
    | { type: 'harness_started'; harness: string }
    | { type: 'harness_stopped'; harness: string }
    /** The harness is drawn folded from now on: the frame and its stations fade, and the agents stay. */
    | { type: 'harness_folded'; harness: string }
    /** A request arrives at the harness's "requests in" port and travels to the agent. */
    | ({ type: 'request_received'; harness: string; agent: string; tokens: number; /** What the caller asks, typed out on the harness's screen. */ text?: string } & Travels)
    /** The agent's answer leaves through the harness's "answers out" port. */
    | ({ type: 'answer_sent'; harness: string; agent: string; tokens: number; /** The answer, streamed onto the harness's screen as it arrives. */ text?: string } & Travels)
    /** A skill's instructions travel from the shelf into the agent's context window. */
    | ({ type: 'skill_loaded'; agent: string; skill: string; tokens: number } & Travels)
    /** One lap of the agent loop: think, act, see what happened. */
    | ({ type: 'agent_turn'; agent: string } & Travels)
    /** The shelf items this agent may use light up, and the others stay dim, for the duration. */
    | ({ type: 'tools_granted'; agent: string } & Travels)
  );

export type EventType = TimelineEvent['type'];

export interface Step {
  id: string;
  /** When this step begins, in seconds. */
  at: number;
  /** One or two plain sentences describing what is on screen now. */
  caption: string;
  /** Where the camera sits and looks during this step. */
  camera?: { position: Vec3; target: Vec3 };
  /** Agent ids this step is about. Everything else is dimmed. Empty or missing means nothing is dimmed. */
  highlight?: readonly string[];
  /** Agent ids that fade out of sight during this step, with any harness that runs only them. */
  hide?: readonly string[];
  /** Optional "what to notice" callout. */
  notice?: string;
  /** Short tags pinned to agents while this step shows, naming the part an agent plays, such as "searcher's caller". */
  tags?: readonly { agent: string; text: string }[];
}

export interface LessonScript {
  id: string;
  title: string;
  /** The one principle, in one sentence. */
  principle: string;
  layout: Layout;
  events: readonly TimelineEvent[];
  steps: readonly Step[];
  /** Total length in seconds. */
  duration: number;
  takeaway: string;
  /** Lab folder this lesson points to, if any. */
  lab?: string;
}
```

Notes on the model:

- `At` and `Travels` are not exported. Every event has `t`. Travelling events (those with a `duration?` field) are exactly the 15 keys of `timings.travel`: `brief_sent`, `result_returned`, `message_sent`, `handoff`, `tool_call`, `memory_write`, `memory_read`, `conflict`, `failure`, `retry`, `request_received`, `answer_sent`, `skill_loaded`, `agent_turn`, `tools_granted`. The instant (non-travelling) events are `agent_spawned`, `agent_status_changed`, `context_changed`, `agent_finished`, `harness_started`, `harness_stopped`, `harness_folded`.
- `agent_status_changed.status` can only be `idle | working | waiting`; `done` and `error` come from `agent_finished` (and `failure`).
- Agent position `y` is normally `0`; `x` is left-right, `z` grows towards the viewer (front).
- `memoryDrop` is not read by any timeline file (it is used by the renderer).

#### Example fixture `everyEvent` (`lessons/everyEvent.ts`)

Many tests below are written against this fixture, so a rebuild must contain it exactly (it is a test script, not a lesson shown to learners):

```ts
export const everyEvent: LessonScript = {
  id: 'every-event',
  title: 'Every event type',
  principle: 'A test script: every kind of event, one after another.',
  takeaway: 'Every event type has played.',
  duration: 28,
  layout: {
    agents: [
      { id: 'orchestrator', name: 'orchestrator', position: [-2.4, 0, 0], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'worker-1', position: [-6.7, 0, 1.6], contextBudget: 500 },
      { id: 'w2', name: 'worker-2', position: [1.9, 0, 1.6], contextBudget: 500 },
      { id: 'pa', name: 'peer-a', position: [5, 0, -2.6], contextBudget: 500 },
      { id: 'pb', name: 'peer-b', position: [6.8, 0, 1.6], contextBudget: 500 },
    ],
    harnesses: [{ id: 'peers', label: 'a test program', around: ['pa', 'pb'] }],
  },
  events: [
    { t: 0, type: 'agent_spawned', agent: 'orchestrator' },
    { t: 1, type: 'agent_spawned', agent: 'w1', parent: 'orchestrator' },
    { t: 1, type: 'agent_spawned', agent: 'w2', parent: 'orchestrator' },
    { t: 2, type: 'brief_sent', from: 'orchestrator', to: 'w1', tokens: 100 },
    { t: 4, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 4.5, type: 'context_changed', agent: 'w1', delta: 300 },
    { t: 5, type: 'tool_call', agent: 'w1', tool: 'search', tokens: 50 },
    { t: 6.5, type: 'result_returned', from: 'w1', to: 'orchestrator', tokens: 40, rawTokens: 400 },
    { t: 8.5, type: 'agent_finished', agent: 'w1' },
    { t: 9, type: 'brief_sent', from: 'orchestrator', to: 'w2', tokens: 60 },
    { t: 11, type: 'failure', agent: 'w2' },
    { t: 12.5, type: 'retry', agent: 'w2', attempt: 1, tokens: 60 },
    { t: 14.5, type: 'memory_write', agent: 'w2', key: 'notes' },
    { t: 16, type: 'memory_read', agent: 'orchestrator', key: 'notes', tokens: 20 },
    { t: 17.5, type: 'conflict', agents: ['w1', 'w2'], key: 'notes' },
    { t: 19, type: 'agent_spawned', agent: 'pa' },
    { t: 19, type: 'agent_spawned', agent: 'pb' },
    { t: 19.5, type: 'handoff', to: 'pa' },
    { t: 21, type: 'message_sent', from: 'pa', to: 'pb', tokens: 30 },
    { t: 23, type: 'handoff', from: 'pa', to: 'pb' },
    { t: 25, type: 'agent_status_changed', agent: 'orchestrator', status: 'waiting' },
    { t: 26, type: 'agent_finished', agent: 'w2', ok: false },
    { t: 26.2, type: 'harness_started', harness: 'peers' },
    { t: 26.8, type: 'harness_stopped', harness: 'peers' },
  ],
  steps: [
    { id: 'delegate', at: 0, caption: 'The orchestrator starts two workers and sends the first a brief.', highlight: ['orchestrator', 'w1'] },
    { id: 'fail', at: 9, caption: 'The second worker fails, then tries again.', highlight: ['orchestrator', 'w2'] },
    { id: 'memory', at: 14.5, caption: 'Agents write to and read from shared memory. Two writes collide.' },
    { id: 'peers', at: 19, caption: 'Two peers pass a message and hand over the baton.', highlight: ['pa', 'pb'] },
  ],
};
```

Some tests also use the `intro` lesson (`lessons/intro.ts`, harness `assistant` with agents `main`, `searcher`, `tester`, and shelf items including `read file`, `run tests`, `start subagent`, skill `code review`) and the `lessons` array (`[lesson0, intro, lesson1, ..., lesson9]`). Those scripts are specified in the lessons section of this document, not here. The intro-dependent test expectations are listed below so a rebuild can check them once the lessons are rebuilt.

---

### `lessons/views.ts`: the `view()` camera helper

```ts
const SLOPE = 0.52;       // camera height gained per unit of distance; one slope for every lesson, so the angle never changes
const LOOK_HEIGHT = 0.5;  // agents are looked at slightly above their centres, leaving room for name tags below

export function view(x: number, z: number, distance: number, lift = 0): { position: Vec3; target: Vec3 } {
  const y = LOOK_HEIGHT + lift;
  return { position: [x, y + SLOPE * distance, z + distance], target: [x, y, z] };
}

/** How much higher the introductions look, so a harness's stacked layers stay in view. The angle is unchanged. */
export const STACK_LIFT = 2.6;
```

So the camera always sits `distance` in front (+z) of the target and `0.52 * distance` above it; `lift` raises both position and target equally (angle unchanged). Lessons author `Step.camera` values with this helper.

---

### `timeline/easing.ts`

```ts
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Slow start, slow finish. Takes and returns 0 to 1. (smoothstep) */
export const easeInOut = (p: number) => p * p * (3 - 2 * p);

/** How far through a span we are at time `t`: 0 before it starts, 1 once it has ended. */
export function progressAt(t: number, start: number, duration: number): number {
  if (duration <= 0) return t >= start ? 1 : 0;
  return clamp01((t - start) / duration);
}
```

Note `easeInOut(0) === 0`, `easeInOut(1) === 1` exactly, `easeInOut(0.5) === 0.5`. Zero-length spans step from 0 to 1 at `start` (inclusive).

---

### `timeline/stations.ts`

Harness "stations" are fixed places on a harness frame that packets travel to and from. Packet endpoints (`PacketView.from` / `.to`) are agent ids, `MEMORY` (`'@memory'`), or station ids:

```ts
export const inPort    = (harness: string) => `@in:${harness}`;          // "requests in" port
export const outPort   = (harness: string) => `@out:${harness}`;         // "answers out" port
export const shelfSpot = (harness: string, item: string) => `@shelf:${harness}:${item}`;

export type Station = { kind: 'in' | 'out'; harness: string } | { kind: 'shelf'; harness: string; item: string };

/** What a packet end names, if it is a station rather than an agent. */
export function parseStation(id: string): Station | null {
  const shelf = /^@shelf:([^:]+):(.+)$/.exec(id);
  if (shelf) return { kind: 'shelf', harness: shelf[1], item: shelf[2] };
  const port = /^@(in|out):(.+)$/.exec(id);
  return port ? { kind: port[1] as 'in' | 'out', harness: port[2] } : null;
}

/** The harness that runs this agent, if any: the FIRST layout harness whose `around` includes it. */
export function harnessOf(layout: Layout, agent: string): HarnessLayout | undefined {
  return layout.harnesses?.find((h) => h.around.includes(agent));
}

/** The shelf items an agent may use: the ones its layout lists, or else everything on its harness's shelf. */
export function allowedFor(layout: Layout, agent: string): string[] {
  const shelf = harnessOf(layout, agent)?.shelf ?? [];
  const listed = layout.agents.find((a) => a.id === agent)?.tools;
  return shelf.map((item) => item.name).filter((name) => listed === undefined || listed.includes(name));
}
```

Details: harness ids may not contain `:` for shelf parsing (the harness group is `[^:]+`); shelf item names may contain `:`. `allowedFor` returns names in shelf order (not in the agent's `tools` order), including both tools and skills; a listed name not on the shelf is dropped; an agent with no harness gets `[]`. `MEMORY` (`'@memory'`) is not a station: `parseStation('@memory')` returns `null`.

---

### Output types: `timeline/sceneState.ts`

```ts
import type { AgentStatus, ShelfItem, Vec3 } from '../lessons/types';

/** Everything the renderer needs to draw one instant. Plain data, no behaviour. */
export interface SceneState {
  t: number;
  /** Agents that have been spawned, in layout order. */
  agents: AgentView[];
  tethers: TetherView[];
  /** Packets in flight right now. */
  packets: PacketView[];
  /** Who holds the baton. Null until the first handoff. */
  baton: BatonView | null;
  /** Tool names used so far, in order of first use. */
  tools: string[];
  toolCalls: ToolCallView[];
  memory: MemoryView;
  /** Short-lived happenings: a failure or a conflict, while it plays. */
  effects: EffectView[];
  tokens: TokenView;
  /** Programs running agents right now, or fading out after stopping. */
  harnesses: HarnessView[];
  /** Laps of the agent loop in progress. */
  turns: TurnView[];
  /** Agents whose allowed tools are lit on the shelf right now. */
  grants: GrantView[];
}

export interface TurnView {
  id: string;
  agent: string;
  /** 0 at the start of the lap, 1 at the end. Already eased. */
  progress: number;
  /** Only in reduced motion: the lap is shown by the track brightening and fading, with nothing moving round it. */
  calm?: boolean;
}

export interface GrantView {
  id: string;
  agent: string;
  harness: string;
  /** The shelf items this agent may use. */
  allowed: readonly string[];
  /** 0 to 1 and back: how strongly the allowed items are lit. */
  strength: number;
}

export interface ScreenLine {
  /** Who wrote it: the caller, or the agent answering. */
  who: 'caller' | 'agent';
  /** The whole text. */
  text: string;
  /** How many characters have appeared so far. Equal to the text's length once it is all there. */
  shown: number;
}

export interface HarnessView {
  id: string;
  label: string;
  shelf: readonly ShelfItem[];
  ports: boolean;
  caller?: { kind: 'person' | 'schedule'; name: string };
  /** The machine it runs on, if the lesson draws one. */
  machine?: string;
  /** The agents it runs, by id. */
  around: readonly string[];
  /** What the caller sees on the harness's screen: the requests and answers so far, each as much as has appeared. */
  screen: ScreenLine[];
  /** How solid the frame is, 0 to 1: it fades in as the program starts and out as it stops. Already eased. */
  show: number;
}

export interface AgentView {
  id: string;
  name: string;
  position: Vec3;
  orchestrator: boolean;
  parent: string | null;
  status: AgentStatus;
  /** Tokens in the context window now. Eases up after tokens arrive. */
  contextUsed: number;
  contextBudget: number;
  /** contextUsed / contextBudget. Above 1 means overflow. */
  fill: number;
  /** 0 at the moment of spawning, rising to 1 as the agent grows in. Already eased. */
  appear: number;
  /** How many times this agent has been retried. Shown as a counter badge. */
  retries: number;
  /** 1 while it exists. When the harness running it stops, it fades towards 0 with the frame, and is then gone. Already eased. */
  present: number;
}

export interface TetherView {
  parent: string;
  child: string;
}

export type PacketKind = 'brief' | 'result' | 'message' | 'memory_write' | 'memory_read' | 'skill';

export interface PacketView {
  /** Stable for the life of the packet, so the renderer can track it between frames. */
  id: string;
  kind: PacketKind;
  /** An agent id, MEMORY, or a harness station (see stations.ts). */
  from: string;
  to: string;
  /** 0 at the sender, 1 at the receiver. Already eased. */
  progress: number;
  /** How much it carries right now. A summarised result shrinks in flight. */
  tokens: number;
  /** True for a result that is coming back smaller than it started. */
  summarising: boolean;
  /** 0 for a first attempt, otherwise the retry number. */
  retry: number;
  /** Only in reduced motion: how solid the packet is drawn, 0 to 1, as it fades out of one place and into the next. */
  fade?: number;
}

export interface BatonView {
  holder: string;
  /** Who it came from, or null if it simply appeared. */
  from: string | null;
  /** 1 once it has landed on the holder. Already eased. */
  progress: number;
}

export interface ToolCallView {
  id: string;
  agent: string;
  tool: string;
  progress: number;
  /** Only in reduced motion: the call is shown as the beam alone, with nothing travelling along it. */
  calm?: boolean;
}

export interface MemoryView {
  visible: boolean;
  entries: { key: string; writer: string; conflicted: boolean }[];
}

/** `calm` is set in reduced motion: the effect is drawn still, fading away, with nothing flying. */
export type EffectView =
  | { id: string; kind: 'failure'; calm?: boolean; agent: string; /** The parent the lost packet was heading for, if any. */ toward: string | null; progress: number }
  | { id: string; kind: 'conflict'; calm?: boolean; agents: readonly [string, string]; key: string; progress: number };

export interface TokenView {
  total: number;
  byAgent: Record<string, number>;
}
```

---

### `timeline/sceneAt.ts`: the scene at an instant

Exports:

```ts
export const MEMORY = '@memory';
export function durationOf(event: TimelineEvent): number;
export function agentsIn(e: TimelineEvent): string[];
export function sceneAt(script: { layout: Layout; events: readonly TimelineEvent[] }, t: number): SceneState;
```

Imports: `playedEvents` from `./laps`, `timings` from theme, `easeInOut`/`progressAt` from `./easing`, `allowedFor`/`harnessOf`/`inPort`/`outPort`/`shelfSpot` from `./stations`.

#### `durationOf(event)`

```ts
export function durationOf(event: TimelineEvent): number {
  if (!(event.type in timings.travel)) return 0;          // instant events
  // The first baton has nowhere to travel from: it simply appears.
  if (event.type === 'handoff' && event.from === undefined) return 0;
  return Math.max(0, event.duration ?? timings.travel[event.type]);
}
```

Rules:
1. Instant event types (not keys of `timings.travel`) have duration 0.
2. A `handoff` without `from` (the first baton) has duration 0, regardless of any `duration` given.
3. Otherwise use the event's own `duration` if present, else the per-type default from `timings.travel`; negative values clamp to 0.

#### `agentsIn(e)`

Which agent ids an event names; used to drop events naming unknown agents (and by `validate.ts`).

| Event type | Agents |
|---|---|
| `agent_spawned` | `[agent]`, or `[agent, parent]` if `parent` is defined |
| `brief_sent`, `result_returned`, `message_sent` | `[from, to]` |
| `handoff` | `[to]` if `from` undefined, else `[from, to]` |
| `conflict` | `[...agents]` (both) |
| `harness_started`, `harness_stopped`, `harness_folded` | `[]` |
| every other type (`agent_status_changed`, `tool_call`, `context_changed`, `memory_write`, `memory_read`, `failure`, `retry`, `agent_finished`, `request_received`, `answer_sent`, `skill_loaded`, `agent_turn`, `tools_granted`) | `[agent]` |

#### Compile step and caching

`sceneAt` first obtains the events to play: `playedEvents(script)` (see `laps.ts`; returns `script.events` unchanged unless `layout.actionLaps` is true, in which case derived agent-turn laps are appended). It then compiles them:

```ts
interface Compiled {
  layout: Layout;
  events: { id: string; event: TimelineEvent }[];  // usable events in time order, each with a stable id
  moments: Moment[];
}
const compiledFor = new WeakMap<readonly TimelineEvent[], Compiled>();
```

`compile(layout, events)`:
1. Cache lookup: if `compiledFor.get(events)` exists AND its `layout` is the same object (`===`) as the given layout, return it. The cache key is the events array identity. It is only a cache; results never depend on earlier calls.
2. `known` = set of layout agent ids.
3. `usable` = events paired with their original index, **filtered** to those where every id in `agentsIn(event)` is known (events naming any unknown agent are silently dropped; harness events always pass), **sorted** by `t` ascending, ties broken by original index (written order), then **mapped** to `{ id: 'e' + sortedPosition, event }`. Ids are `e0`, `e1`, ... by position in this sorted, filtered list, so they do not depend on how the input list was ordered (a reversed input gives identical ids).
4. `moments` = for each usable event (at sorted position `order`), every moment from `momentsFor(event)` tagged with `order`; then sorted by `time` ascending, ties broken by `order`.
5. Store in the WeakMap and return.

#### Moments and the Draft

A Moment is a point in time at which the scene changes for good: an event starting, or a travelling event landing. Applying every moment with `time <= t`, in order, yields the lasting state at `t`.

```ts
interface Moment {
  time: number;
  apply: (draft: Draft, t: number) => void;   // t is the query time (used for easing the context fill)
}

interface Draft {
  agents: Map<string, AgentView & { spawnedAt: number | null }>;
  baton: { holder: string; from: string | null; start: number; duration: number } | null;
  tools: string[];
  memoryUsed: boolean;
  entries: Map<string, { writer: string; conflicted: boolean }>;
  total: number;
  byAgent: Record<string, number>;
  harnesses: Map<string, { started: number; stopped: number | null; folded: number | null }>;
}
```

Initial draft (built fresh on every `sceneAt` call):
- `agents`: one entry per layout agent, in layout order: `{ id, name, position, orchestrator: a.orchestrator ?? false, parent: null, status: 'idle', contextUsed: 0, contextBudget, fill: 0, appear: 0, retries: 0, present: 1, spawnedAt: null }`.
- `baton: null`, `tools: []`, `memoryUsed: layout.memory ?? false`, `entries: new Map()`, `total: 0`, `byAgent: {}`, `harnesses: new Map()`.

Then: `for (const moment of moments) { if (moment.time > t) break; moment.apply(draft, t); }`. So a moment exactly at `t` is applied.

#### Helper `receive` (token accounting and context fill)

```ts
function receive(draft, agent, tokens, arrivedAt, t) {
  const a = draft.agents.get(agent);
  if (!a || tokens === 0) return;
  a.contextUsed += tokens * easeInOut(progressAt(t, arrivedAt, timings.contextFill));
  if (tokens > 0) {
    draft.total += tokens;
    draft.byAgent[agent] = (draft.byAgent[agent] ?? 0) + tokens;
  }
}
```

- The token meter (`total`, `byAgent`) ticks the full amount at once, at the moment of arrival.
- The context ring (`contextUsed`) eases up over `timings.contextFill` (0.6 s) with `easeInOut`, starting at `arrivedAt`. At `t === arrivedAt` the added amount is 0; at `arrivedAt + 0.6` and after it is exactly `tokens`.
- Negative token amounts (only possible via `context_changed.delta < 0`) reduce `contextUsed` (eased the same way) but never change `total` or `byAgent`.
- `receive` acts on the draft agent whether or not it has been spawned yet (status and tokens may change on an agent that is not yet visible). It is a no-op for zero tokens.

`setStatus(draft, agent, status)` sets `status` if the agent exists in the draft.

#### `momentsFor(e)`: what each event changes, and when

`start = e.t`, `end = e.t + durationOf(e)`.

| Event | Moment at `start` | Moment at `end` (arrival) |
|---|---|---|
| `agent_spawned` | `spawnedAt = start`; `parent = e.parent ?? null` (a re-spawn overwrites both) | — |
| `agent_status_changed` | `status = e.status` | — |
| `agent_finished` | `status = (e.ok === false ? 'error' : 'done')` | — |
| `context_changed` | `receive(agent, e.delta, arrivedAt = start)` | — |
| `brief_sent`, `result_returned`, `message_sent` | — | `receive(e.to, e.tokens, arrivedAt = end)` (for `result_returned`, only the summarised `tokens`, never `rawTokens`) |
| `tool_call` | if `e.tool` not already in `tools`, push it (order of first use) | `receive(e.agent, e.tokens ?? 0, end)` |
| `handoff` | `baton = { holder: e.to, from: e.from ?? null, start, duration: end - start }` | — |
| `memory_write` | `memoryUsed = true` | `entries.set(e.key, { writer: e.agent, conflicted: false })` (overwrites; Map keeps the key's original insertion position) |
| `memory_read` | `memoryUsed = true` | `receive(e.agent, e.tokens ?? 0, end)` |
| `conflict` | `memoryUsed = true` | if entry for `e.key` exists, set `conflicted = true`; else create `{ writer: e.agents[1], conflicted: true }` |
| `failure` | `status = 'error'` | — |
| `retry` | `status = 'idle'`; `retries = e.attempt` | `status = 'working'`; `receive(e.agent, e.tokens ?? 0, end)` |
| `harness_started` | `harnesses.set(id, { started: start, stopped: null, folded: null })` (a second start resets stop/fold) | — |
| `harness_stopped` | if the harness has started, `stopped = start` | — |
| `harness_folded` | if the harness has started, `folded = start` | — |
| `request_received`, `skill_loaded` | — | `receive(e.agent, e.tokens, end)` |
| `answer_sent`, `agent_turn`, `tools_granted` | none (no lasting change) | none |

Consequences: the last memory write to *land* wins, not the last sent. An `answer_sent` never adds tokens to anyone. Harness events for ids not in `layout.harnesses` still create draft entries but are never output.

#### Transient items (packets, turns, grants, tool calls, effects)

After applying moments, `sceneAt` walks the compiled `events` in time order (break when `e.t > t`). For each event: `duration = durationOf(e)`; skip if `duration === 0` or `t >= e.t + duration` (i.e. an event is "in flight" for `e.t <= t < e.t + duration`). Then `p = easeInOut(progressAt(t, e.t, duration))`, and:

1. If `packetFor(...)` returns a packet, push it to `packets`.
2. Else if `agent_turn`: push `{ id, agent, progress: p }` to `turns`.
3. Else if `tools_granted`: `harness = harnessOf(layout, e.agent)`; `strength = Math.min(1, 4 * p, 4 * (1 - p))` (lit quickly, held, let go; uses the eased `p`); if a harness exists push `{ id, agent, harness: harness.id, allowed: allowedFor(layout, e.agent), strength }` to `grants` (no harness: nothing).
4. Else if `tool_call`: push `{ id, agent, tool, progress: p }` to `toolCalls`.
5. Else if `failure`: push `{ id, kind: 'failure', agent, toward: parentOf(agent), progress: p }` to `effects`.
6. Else if `conflict`: push `{ id, kind: 'conflict', agents: e.agents, key: e.key, progress: p }` to `effects`.

`parentOf(agent)` reads the agent's `parent` from the draft (as of time `t`), or `null`. The `id` of every transient item is the compiled event id (`eN`). A `handoff` produces no packet (the baton is handled separately). A `retry` whose agent has no parent, or a `skill_loaded` whose agent has no harness, produces nothing at all.

#### `packetFor`: packet kind mapping

```ts
const PACKET_KIND = {
  brief_sent: 'brief',
  retry: 'brief',
  result_returned: 'result',
  message_sent: 'message',
  memory_write: 'memory_write',
  memory_read: 'memory_read',
  request_received: 'brief',
  answer_sent: 'result',
  skill_loaded: 'skill',
};
```

Base: `{ id, kind, progress: p, retry: 0, summarising: false }` plus:

| Event | from | to | tokens | other |
|---|---|---|---|---|
| `brief_sent`, `message_sent` | `e.from` | `e.to` | `e.tokens` | |
| `result_returned` | `e.from` | `e.to` | `raw + (e.tokens - raw) * p`, where `raw = max(e.rawTokens ?? e.tokens, e.tokens)` | `summarising: raw > e.tokens` |
| `retry` | parent of agent (from draft) | `e.agent` | `e.tokens ?? 0` | `retry: e.attempt`; null if no parent |
| `memory_write` | `e.agent` | `MEMORY` | `0` | |
| `memory_read` | `MEMORY` | `e.agent` | `e.tokens ?? 0` | |
| `request_received` | `inPort(e.harness)` | `e.agent` | `e.tokens` | |
| `answer_sent` | `e.agent` | `outPort(e.harness)` | `e.tokens` | |
| `skill_loaded` | `shelfSpot(harnessOf(agent).id, e.skill)` | `e.agent` | `e.tokens` | null if agent has no harness |

So a summarised result shrinks linearly in the (eased) progress from `rawTokens` to `tokens`.

#### Harness screen text: `screenAt(events, harness, t)`

Iterates the compiled events in time order (break at `e.t > t`). Considers only `request_received` and `answer_sent` events for this harness id that have a non-empty `text`:
- A request (`who: 'caller'`) is **typed** from `from = e.t` at `timings.screen.typing` = 22 chars/s.
- An answer (`who: 'agent'`) **streams** from `from = e.t + durationOf(e)` (when it reaches the "answers out" port) at `timings.screen.streaming` = 45 chars/s.
- `shown = Math.min(text.length, Math.max(0, Math.floor((t - from) * rate)))`.
- A request line is pushed as soon as `e.t <= t` (even if `shown === 0`); an answer line is pushed only once `shown > 0`.
- Lines are in event time order. Subagent work never reaches a screen (only these two event types do).

#### Agents: `appear`, `present`, `fill`

- Only agents with `spawnedAt !== null` are output, in layout order.
- `fill = contextBudget > 0 ? contextUsed / contextBudget : 0` (may exceed 1: overflow).
- `appear = easeInOut(progressAt(t, spawnedAt, timings.spawn))` (0 at the spawn instant, 1 after 0.5 s).
- `present`: starts at 1; for every layout harness whose draft run has `stopped != null` and whose `around` includes the agent, `present = min(present, 1 - easeInOut(progressAt(t, stopped, timings.harnessFade)))`. Agents with `present <= 0` are removed from the output (they are gone once the stopping harness has faded out). A **folded** harness does not affect `present` (agents stay). Tokens already counted remain counted after the agents vanish.
- `tethers` = for each output agent with `parent !== null`: `{ parent, child: id }` (the parent need not itself be in the output).

#### Baton

`baton = draft.baton && { holder, from, progress: easeInOut(progressAt(t, start, duration)) }`. For the first baton (no `from`), duration is 0 so progress is 1 from the start time. `null` before the first handoff. Only one holder exists at any time (the latest handoff that has started).

#### Harness show/fold/stop fades

For each layout harness (layout order) that has a draft run:

```ts
const coming = easeInOut(progressAt(t, run.started, timings.harnessFade));
const going = (at) => (at === null ? 0 : easeInOut(progressAt(t, at, timings.harnessFade)));
const show = Math.min(coming, 1 - going(run.stopped), 1 - going(run.folded));
```

Output only if `show > 0` (so at the exact start instant it is not yet output). Output: `{ id, label, around, shelf: h.shelf ?? [], ports: h.ports ?? false, caller: h.caller, machine: h.machine, screen: screenAt(events, h.id, t), show }`. Only opacity changes; a harness never moves.

#### Final assembly

```ts
return {
  t,
  agents, tethers, packets, baton,
  tools: draft.tools,
  toolCalls,
  memory: { visible: draft.memoryUsed, entries: [...draft.entries].map(([key, e]) => ({ key, ...e })) },
  effects,
  tokens: { total: draft.total, byAgent: draft.byAgent },
  harnesses, turns, grants,
};
```

Purity: the answer depends only on the script and `t`. Queries before 0 or after the end are allowed (before the first spawn, `agents` is empty; after the end the scene is constant apart from `t`).

#### Tests that pin `sceneAt` (`sceneAt.test.ts`, with `everyEvent` unless noted; `FILL` = 0.6)

Agents:
- Not shown before spawned (`w1` absent at 0.5; `orchestrator` present).
- Start idle, tethered: at 1, `w1` is `{status:'idle', parent:'orchestrator', contextUsed:0}`; tethers contain `{parent:'orchestrator', child:'w1'}`.
- Grow in: `appear` is 0 at 1, strictly between 0 and 1 at 1.25, exactly 1 at 1.5.
- Status changes only on events: `w1` idle at 3.9, working at 4; orchestrator waiting at 25.
- `w1` done at 8.5; `w2` error at 26 (`ok: false`).

Briefs and context:
- At 2.8 exactly one packet: `{kind:'brief', from:'orchestrator', to:'w1', tokens:100, retry:0}` with progress in (0,1).
- No tokens before arrival: at 3.5, `w1.contextUsed` 0 and tokens `{total:0, byAgent:{}}`.
- On arrival (3.6) the packet is gone and tokens are `{total:100, byAgent:{w1:100}}`.
- Ring fills smoothly: at 3.9 `contextUsed` in (0,100); at 4.2 `{contextUsed:100, fill:0.2}`.
- Own work: `context_changed` +300 at 4.5 → `contextUsed` 400 at 5.1; `byAgent.w1` is 400 at 4.5 immediately.

Tool calls:
- At 5.5, `tools` is `['search']`, one tool call `{agent:'w1', tool:'search'}`; at 4.9 `tools` is `[]`.
- At 6 no tool calls; `w1.contextUsed` is 450 at 6.6.

Results:
- At 6.5 packet `{kind:'result', from:'w1', to:'orchestrator', tokens:400}`; at 8.0 tokens smaller but >= 40.
- Orchestrator gets only 40: `contextUsed` 40 at 8.7; `byAgent.orchestrator` 40 at 8.1.

Failure and retry:
- At 11.5 `w2` error, one effect `{kind:'failure', agent:'w2', toward:'orchestrator'}`; at 12.2 no effects and `w2` still error.
- At 13 `w2` `{status:'idle', retries:1}` and packet `{kind:'brief', from:'orchestrator', to:'w2', retry:1}`; at 14.7 `{status:'working', contextUsed:120}`.

Shared memory:
- `memory.visible` false at 14.4, true at 14.5.
- At 15 packet `{kind:'memory_write', from:'w2', to:'@memory'}`, entries `[]`; at 15.7 entries `[{key:'notes', writer:'w2', conflicted:false}]`.
- At 16.5 packet `{kind:'memory_read', from:'@memory', to:'orchestrator'}`; orchestrator `contextUsed` 60 at 17.8.
- At 18 effect `{kind:'conflict', agents:['w1','w2'], key:'notes'}`; at 18.9 no effects and entry conflicted.
- Last write to land wins: writes by w1 (t 1, duration 5) and w2 (t 2, duration 1) to key `k`: writer `w2` at 4, `w1` at 7.

Peers:
- Baton null at 19.4; at 19.5 exactly `{holder:'pa', from:null, progress:1}`.
- At 23.5 `{holder:'pb', from:'pa'}` with progress in (0,1); at 24.2 exactly `{holder:'pb', from:'pa', progress:1}`.
- At 21.5 packet `{kind:'message', from:'pa', to:'pb', tokens:30}`; at 22.4 `byAgent.pb` is 30.

Robustness:
- Events naming agents not in the layout (spawn `ghost`, brief from `ghost`, failure of `ghost`) are ignored: at 10, no agents, packets, effects.
- Event order in the input does not matter: reversed events give deep-equal scenes at 0, 3, 7.3, 13, 18, 23.5, 28.
- `at(-5).agents` is `[]`; `at(999)` deep-equals `{...at(28), t: 999}`.
- Over-full ring: budget 500, delta 650 → `fill` 1.3.

Harnesses (`everyEvent`, harness `peers` started 26.2, stopped 26.8; FADE 1.2):
- Not shown at 26.
- At 26.5: `{label:'a test program', around:['pa','pb']}` with show in (0,1).
- With start 1 and stop 10: `show` 1 at 10, in (0,1) at 10.6, gone (0) at 11.2.
- Without the stop event: show is 1 at 27.4 and at 100.
- A `harness_started` for an unknown harness id gives `harnesses: []`.
- Agents leave with their harness: harness started 0, pa and orchestrator spawned 1, pa +100 at 2, stop at 5: pa `present` 1 at 4, in (0,1) at 5.6, absent at 6.2; at 6.2 agent ids are `['orchestrator']` and `tokens.total` is still 100.

Inside a harness (using `intro`; these depend on the intro lesson's data):
- At 4.5 packet `{kind:'brief', from:'@in:assistant', to:'main', tokens:60}`; main's context 0 at 3, 60 at 7.
- At 61.5 packet `{kind:'result', from:'main', to:'@out:assistant'}`; total tokens at 64 equal those at 60.4.
- At 58 packet `{kind:'skill', from:'@shelf:assistant:code review', to:'main', tokens:120}`; main's context grows by exactly 120 between 56.9 and 60.4.
- Turns: none at 9.4; progress at 10 > 0 and progress at 15 > progress at 10; none at 17.
- At 39.5, turns for `searcher` and `tester` together, and tool calls `searcher:read file`, `tester:run tests`.
- Main's tool call progress at 11.5 < at 13.5; main's context 60 at 13.9, about 180 at 17; `calmScene(at(12)).toolCalls[0].calm` is true.
- At 97 harness ids `['assistant']`; at 110 no harnesses but agents `['main','searcher','tester']` (folded harness keeps agents).
- At 36 searcher grant `{harness:'assistant', allowed:['read file']}` with strength exactly 1; at 36.5 tester grant allowed `['read file','run tests']`; at 34 searcher grant strength 0 or absent; at 39 no grants.
- `calmScene(at(10)).turns[0].calm` is true.
- Screen: empty at 3; at 4 first line `who:'caller'` partially shown; fully shown at 10; at 62 one line only; at 63.2 second line `who:'agent'` partially shown; fully shown at 70; at 45 only `['caller']`.
- At 4 the assistant harness's `machine` is `'this computer: files and shell'`.
- `calmScene(at(4)).harnesses[0].screen[0].shown === text.length`.

---

### `timeline/laps.ts`: derived agent-loop laps

Exports:

```ts
export function withActionLaps(events: readonly TimelineEvent[]): TimelineEvent[];
export function playedEvents(script: { layout: { actionLaps?: boolean }; events: readonly TimelineEvent[] }): readonly TimelineEvent[];
```

#### Which events end a lap (`lapEnd`)

| Event | Agent whose lap it ends |
|---|---|
| `tool_call` | `e.agent` |
| `brief_sent`, `result_returned`, `message_sent` | `e.from` |
| `handoff` | `e.from` (the first baton, with no `from`, ends no lap) |
| `context_changed` | `e.agent` only if `e.delta > 0` |
| anything else | none |

#### `withActionLaps(events)` algorithm

Constants: `lead = 2.4`, `shortest = 0.8`, `afterSpawn = 0.4`.

1. `written` = set of agents that already have at least one `agent_turn` in the script. Such agents keep their own turns and get **no** derived laps.
2. `ordered` = a copy of events stably sorted by `t` (ties keep written order).
3. Walk `ordered`, maintaining `born` (first `agent_spawned` time per agent) and `lastEnd` (end of that agent's previous derived lap):
   - If the event is `agent_spawned` and the agent is not in `born`, record `born[agent] = e.t` (this happens before the lap check for the same event).
   - `agent = lapEnd(e)`; skip if null, if `agent` is in `written`, or if `agent` is not yet in `born` (no lap before the agent exists; an action by a never-spawned agent gets no lap).
   - `start = max(e.t - lead, born[agent] + afterSpawn, lastEnd[agent] ?? -Infinity)`.
   - If `e.t - start < shortest`, skip (no lap; `lastEnd` unchanged). This is how actions close together share one lap.
   - Otherwise push `{ t: start, type: 'agent_turn', agent, duration: e.t - start }` and set `lastEnd[agent] = e.t`.
4. Return `[...events, ...laps]` (original events in their original order, then the laps in generation order).

#### `playedEvents(script)` and memoisation

If `!script.layout.actionLaps`, return `script.events` itself (same array identity). Otherwise look up a module-level `WeakMap<readonly TimelineEvent[], TimelineEvent[]>` keyed by `script.events`; compute `withActionLaps(script.events)` on a miss and store it. Repeated calls with the same events array return the same derived array, which keeps `sceneAt`'s compile cache (keyed by array identity) effective between frames. The UI also calls `formsSeen(playedEvents(script), time)`, so derived laps make the `loop` legend form appear.

#### Tests that pin laps (`laps.test.ts`)

- Spawn `a` at 0; tool call at 10; result from `a` at 20 → exactly two laps: `{t: 7.6, agent:'a', duration ≈ 2.4}` and `{t: 17.6, agent:'a', duration ≈ 2.4}` (objects `{t, type:'agent_turn', agent, duration}`).
- Two briefs from `a` at 5 and a `context_changed` for unspawned `b` at 30 → exactly one lap, `{agent:'a', t: 2.6}` (the second brief at the same time is too close to share, and `b` was never born).
- Spawn at 4, context +50 at 6 → lap starts at 4.4 (≈ `born + afterSpawn`).
- A script with its own `agent_turn` for `a` keeps only that turn (no derived lap for the later tool call).
- `playedEvents({layout:{}, events})` returns the identical `events` array; with `actionLaps: true` two calls return the identical derived array, which contains an `agent_turn`.

---

### `timeline/forms.ts`: legend forms

```ts
export const FORMS = [
  'harness', 'agent', 'working', 'waiting', 'done', 'error', 'context', 'delegation', 'brief', 'result', 'summarising',
  'message', 'handoff', 'tool', 'skill', 'loop', 'access', 'memory', 'conflict', 'failure', 'retry', 'cost',
] as const;
export type FormId = (typeof FORMS)[number];

/** The forms that have appeared by time `t`, in legend order. The legend shows only these. */
export function formsSeen(events: readonly TimelineEvent[], t: number): FormId[];
```

`FORMS` is the legend's fixed display order (22 entries). Which forms each event introduces (`formsOf`):

| Event | Forms |
|---|---|
| `agent_spawned` | `agent`, `context`; plus `delegation` if it has a `parent` |
| `agent_status_changed` | `[]` for `idle`, else `[status]` (`working` or `waiting`) |
| `agent_finished` | `error` if `ok === false`, else `done` |
| `context_changed` | `context`, `cost` |
| `brief_sent` | `brief`, `cost` |
| `result_returned` | `result`, `summarising`, `cost` if `(rawTokens ?? 0) > tokens`; else `result`, `cost` |
| `message_sent` | `message`, `cost` |
| `handoff` | `handoff` |
| `tool_call` | `tool` |
| `memory_write`, `memory_read` | `memory` |
| `conflict` | `memory`, `conflict` |
| `failure` | `failure`, `error` |
| `retry` | `retry`, `brief` |
| `harness_started` | `harness` |
| `harness_stopped`, `harness_folded` | none |
| `request_received` | `brief`, `cost` |
| `answer_sent` | `result` |
| `skill_loaded` | `skill`, `cost` |
| `agent_turn` | `loop` |
| `tools_granted` | `access` |

`formsSeen`: collect the forms of every event with `e.t <= t` (start time, inclusive; no filtering of unknown agents) into a set, then return `FORMS.filter(f => seen.has(f))`. A form never disappears once seen.

Tests (`forms.test.ts`, with `everyEvent`):
- Empty at -1; exactly `['agent','context']` at 0.5.
- `delegation` at 1; no `brief` at 1.9, `brief` at 2; `working` at 4; `tool` at 5; `result` and `summarising` at 6.5; `done` at 8.5; `failure` and `error` at 11; `retry` at 12.5; `memory` at 14.5; `conflict` at 17.5; `handoff` at 19.5; `message` at 21; `waiting` at 25; everything seen at 12 is still seen at 28.
- `cost` absent at 1.9, present at 2.
- Fixed order (`agent` before `brief` before `memory`), no duplicates.
- A result with no `rawTokens` does not add `summarising`.

---

### `timeline/validate.ts`: script checks

```ts
export function validateScript(script: LessonScript): string[];
```

Returns plain-English problems; an empty list means none found. Times in messages are formatted by `seconds(t) = \`${Number(t.toFixed(3))}s\`` (e.g. `3.6s`, `2s`). Events are numbered from 1 in **written** order but checked in **time** order (stable sort by `t`, ties by written index). Each event's label is:

```
Event ${index + 1} (${event.type} at ${seconds(event.t)})
```

Checks, in the order their messages are produced:

**Layout checks**
1. Duplicate agent ids (reported once per duplicated id, iterating the set of ids in first-seen order):
   `The layout has more than one agent with the id "${id}". Give each agent its own id.`
2. For each harness (in layout order):
   - each `around` id not in the layout: `The harness "${h.id}" is drawn round an agent called "${id}", but the layout has no agent with that id.`
   - empty `around`: `The harness "${h.id}" is drawn round no agents. List the agents it runs.`
   - duplicate shelf names (once per name): `The harness "${h.id}" has more than one shelf item called "${name}". Give each its own name.`
3. For each agent with a `tools` list (layout order), with `shelf = harnessOf(layout, agent.id)?.shelf`:
   - no shelf: `The agent "${agent.id}" lists the tools it may use, but no harness with a shelf runs it.`
   - each listed tool not on the shelf (only checked when a shelf exists): `The agent "${agent.id}" may use "${tool}", but its harness's shelf has nothing called that.`

**Per-event checks** (time order). State: `running` set of harness ids, `spawned` set, `parentOf` map, `batonHolder`.
4. `event.t < 0`: `${label} starts before 0. Event times count up from 0.`
5. `end = t + durationOf(event) > script.duration`: `${label} finishes at ${seconds(end)}, after the script's duration of ${seconds(script.duration)}. Move the event earlier or make the duration longer.`
6. For each id in `agentsIn(event)` unknown to the layout: `${label} names an agent called "${id}", but the layout has no agent with that id. Add it to the layout or fix the name.` If any were unknown, skip all further checks for this event.
7. Harness lifecycle events (`harness_started`/`harness_stopped`/`harness_folded`), then skip further checks for the event:
   - unknown harness: `${label} names a harness called "${event.harness}", but the layout has no harness with that id. Add it to layout.harnesses or fix the name.`
   - `harness_started` when already running: `${label}: the harness "${event.harness}" is already running.` (then marked running)
   - `harness_stopped` or `harness_folded` when not running: `${label}: the harness "${event.harness}" stops before it has started.` (then removed from running; note a fold also counts as stopping for this check)
8. `request_received` / `answer_sent` (first matching only):
   - unknown harness: `${label} names a harness called "${event.harness}", but the layout has no harness with that id.`
   - harness without ports: `${label}: the harness "${event.harness}" has no ports. Add ports: true to it in the layout.`
   - harness does not run the agent: `${label}: the harness "${event.harness}" does not run the agent "${event.agent}".`
9. For events with an `agent` field: `allowed = allowedFor(layout, agent)`, `shelf = harnessOf(layout, agent)?.shelf`.
   - `skill_loaded`: if no shelf item with that name of kind `skill`: `${label}: there is no skill called "${event.skill}" on the shelf of the harness that runs "${event.agent}".`; else if not allowed: `${label}: "${event.agent}" is not allowed to use the skill "${event.skill}".`
   - `tool_call` (only when the agent's harness has a shelf; tool calls by agents without a shelf are not checked): if no shelf item with that name of kind `tool`: `${label}: there is no tool called "${event.tool}" on the shelf of the harness that runs "${event.agent}".`; else if not allowed: `${label}: "${event.agent}" is not allowed to use the tool "${event.tool}".`
   - `tools_granted` with no shelf: `${label}: "${event.agent}" has no harness with a shelf, so there are no tools to light up.`
10. `agent_spawned`: if it has a parent not yet spawned: `notYet(label, parent)`; then mark the agent spawned and record `parentOf[agent] = event.parent`; skip the remaining checks.
11. Every other event: for each id in `agentsIn(event)` not yet spawned: `notYet(label, id)` where
    `notYet = ${label} uses the agent "${id}" before it is spawned. Add an agent_spawned event for "${id}" at or before this time.`
12. Rules (`checkRules`), at most one message:
    - `handoff` with a `from` that is not the current `batonHolder`: `${label}: "${event.from}" does not hold the baton (${holder}). Only the agent holding the baton can hand it over.` where `holder` is `nobody holds it yet` or `"${batonHolder}" holds it`.
    - `retry` for an agent with no recorded parent: `${label}: the agent "${event.agent}" has no parent to send its brief again. Give it a parent when it is spawned.`
    Then if the event is a `handoff`, `batonHolder = event.to` (even if the handoff was invalid).

**Step checks** (`checkSteps`, appended last)
13. No steps: returns only `The script has no steps. Add at least one step, starting at 0, with a caption.`
14. `steps[0].at !== 0`: `The first step must start at 0, but it starts at ${seconds(steps[0].at)}.`
15. For each step `i` with label `Step ${i + 1} ("${step.id}")`:
    - `i > 0 && step.at <= previous.at`: `${label} starts before the step in front of it. List steps in the order they play.`
    - `step.at > duration`: `${label} starts at ${seconds(step.at)}, after the script ends at ${seconds(duration)}.`
    - blank caption (`trim() === ''`): `${label} has no caption. Every step needs one or two plain sentences.`
    - sentence count: `caption.split(/[.!?]+(?=\s+[A-Z]|\s*$)/).filter(part => part.trim() !== '').length`; if > 2: `${label}: the caption has ${n} sentences. Keep each caption to one or two, or split the step.` (a sentence end is a run of `.!?` followed by whitespace and a capital letter, or by end of text, so "e.g. this" does not split)
    - each tag naming an unknown agent: `${label} tags an agent called "${tag.agent}", but the layout has no agent with that id.`
    - each `hide` naming an unknown agent: `${label} hides an agent called "${id}", but the layout has no agent with that id.`
    - each highlight naming an unknown agent: `${label} highlights an agent called "${id}", but the layout has no agent with that id.`

`validateScript` validates the script's own events only (derived action laps are not validated). Note `durationOf` makes the default durations count towards the "finishes after" check, including `agent_turn` (4 s) and `tools_granted` (3.5 s).

Tests (`validate.test.ts`):
- `everyEvent` and `intro` validate with `[]` (also every shipped lesson does, per `lessons/lessons.test.ts`).
- Unknown agent message contains `Event 1 (agent_spawned at 2s)`, `"ghost"`, `layout`.
- Use before spawn: contains `Event 2 (brief_sent at 1s)`, `"w1"`, `before it is spawned`.
- `t: -1` → contains `starts before 0`; a brief at 2 in a 3 s script → contains `finishes at 3.6s` and `duration`.
- Baton: contains `Event 4 (handoff at 3s)` and `"pb" does not hold the baton`.
- Retry with no parent → contains `no parent`.
- Duplicate id → contains `more than one agent with the id "w1"`.
- Steps: `no steps`; `first step must start at 0`; `starts before the step in front of it`; `after the script ends`; `no caption`.
- `'One thing happens. Then another. Then a third.'` → `caption has 3 sentences`; `'One thing happens, e.g. this. Then another!'` → no `sentences` message.
- Highlighting unknown → contains `Step 1 ("delegate")` and `"nobody"`.
- Unknown harness → `no harness with that id`; harness around `nobody` → `"nobody"`.
- Stop before start → `stops before it has started`; start twice → `already running`.
- With `intro`: tag unknown → `tags an agent called "ghost"`; tool `make coffee` → `no tool called "make coffee"`; searcher using `start subagent` → `not allowed to use the tool "start subagent"`; searcher loading `code review` → `not allowed to use the skill`; ports false → `has no ports`; agent `w1` given `tools: ['run tests']` → `may use "run tests"` (in `intro`, `w1` is run by the second harness `program`, whose shelf holds only `read file` and `start subagent`, so the "its harness's shelf has nothing called that" message fires).

---

### `timeline/reducedMotion.ts`

```ts
export function wantsReducedMotion(query: string, systemPrefers: boolean): boolean;
export function calmScene(scene: SceneState): SceneState;
export function calmPose(layout: Layout): CameraPose;
```

#### `wantsReducedMotion(query, systemPrefers)`

`new URLSearchParams(query).get('motion')`: `'reduce'` → true; `'full'` → false; otherwise `systemPrefers`. (Used by `ui/useReducedMotion.ts` with `window.location.search` and the system `prefers-reduced-motion` setting.)

#### `calmScene(scene)` exactly

Returns a new scene with every move removed and nothing of meaning changed:

```ts
{
  ...scene,
  agents: scene.agents.map((a) => (a.appear === 1 ? a : { ...a, appear: 1 })),
  packets: scene.packets.map((p) => ({ ...p, progress: p.progress < 0.5 ? 0 : 1, fade: Math.abs(1 - 2 * p.progress) })),
  baton: scene.baton && { ...scene.baton, progress: 1 },
  effects: scene.effects.map((e) => ({ ...e, calm: true })),
  turns: scene.turns.map((turn) => ({ ...turn, calm: true })),
  toolCalls: scene.toolCalls.map((call) => ({ ...call, calm: true })),
  // Text appears whole rather than being typed or streamed.
  harnesses: scene.harnesses.map((h) => ({ ...h, screen: h.screen.map((line) => ({ ...line, shown: line.text.length })) })),
}
```

So a packet sits at its start, fading out, for the first half of its journey (`progress < 0.5`) and at its end, fading in, for the second half. Tokens, memory, grants, tethers, harness `show`, agent `present`, `fill` etc. are unchanged. The UI computes `calm ? calmScene(sceneAt(script, time)) : sceneAt(script, time)`.

#### `calmPose(layout)` exactly

One still camera view framing every agent and every harness frame:

```ts
const corners = (layout.harnesses ?? []).flatMap((h) => {
  const frame = harnessFrame(layout, h);   // scene/harnessFrame.ts
  if (!frame) return [];
  return [frame.min, frame.max].map(([x, z], i) =>
    ({ id: `${h.id}-${i}`, name: '', position: [x, 0, z], contextBudget: 0 }));
});
const lift = corners.length > 0 ? STACK_LIFT : 0;   // 2.6
return frameAgents([...layout.agents, ...corners], (x, z, distance) => view(x, z, distance, lift));
```

Helpers from other modules that this depends on:

- `harnessFrame(layout, harness)` (`scene/harnessFrame.ts`): `placed` = positions of layout agents in `harness.around`; if none, `null`. Otherwise the frame round them is `{ min: [minX - pad, minZ - pad], max: [maxX + pad, maxZ + pad], y: minY - drop }` with `pad = 1.6`, `drop = 1.1`. If the harness has `extent`, `min`/`max` are replaced by `extent.min`/`extent.max` (y kept).
- `frameAgents(agents, view)` (`live/layout.ts`), with `round = v => Math.round(v * 1000) / 1000` and `{min: 9, base: 6.5, perWidth: 0.8, perDepth: 1.1}`:
  - no agents: `view(0, 0, 9)`;
  - else `width = maxX - minX`, `depth = maxZ - minZ`, `distance = max(9, 6.5 + 0.8 * width, 6.5 + 1.1 * depth)`, return `view(round((maxX + minX) / 2), round((maxZ + minZ) / 2), round(distance))`.

In reduced motion, the UI uses `calmPose(layout)` (memoised per layout) instead of `cameraAt(...)`, so the camera never moves.

#### Tests (`reducedMotion.test.ts`)

- `wantsReducedMotion('', false)` false; `('', true)` true; `('?motion=reduce', false)` true; `('?lesson=2&motion=full', true)` false.
- For every lesson in `lessons`, sampled every 0.25 s from 0 to duration: calm packets have progress in {0, 1} and fade in [0, 1]; calm baton progress 1; every agent `appear` 1; every effect `calm: true`.
- A packet at progress 0 → `{progress:0, fade:1}`; 0.25 → `{0, 0.5}`; 0.75 → `{1, 0.5}`; 1 → `{1, 1}`.
- For `lessons[3]` at 0, half, and end: tokens, memory, agents (ignoring `appear`), and packets' `[id, kind, from, to, tokens]` are unchanged.
- `calmPose`: deterministic (equal on repeat); for lessons with harnesses, `target[0]` is within `[min agent x - 3.2, max agent x]` and `target[1]` is greater than the target y of `calmPose({ agents })` (the lift); for lessons without harnesses, `target[0]` ≈ midpoint of agent xs (2 decimals); for every lesson, `position[2]` > every agent's z.

---

### `timeline/camera.ts`

```ts
export interface CameraPose { position: Vec3; target: Vec3; }
export function cameraAt(steps: readonly Step[], t: number, fallback: CameraPose): CameraPose;
```

`mix(a, b, p)` = componentwise linear interpolation `a + (b - a) * p`.

Algorithm (pure function of time):

```ts
let previous = fallback, current = fallback, startedAt = 0, first = true;
for (const step of steps) {
  if (step.at > t) break;
  previous = first ? (step.camera ?? fallback) : current;
  current = step.camera ?? current;
  startedAt = step.at;
  first = false;
}
const p = easeInOut(progressAt(t, startedAt, timings.cameraMove));   // 1.4 s
if (p === 1 || previous === current) return current;
return { position: mix(previous.position, current.position, p), target: mix(previous.target, current.target, p) };
```

- Steps are assumed in time order; iteration stops at the first step not yet started.
- The first started step has no glide: `previous` is its own camera (or the fallback), so `previous === current` (object identity) and it is returned directly.
- A later step with a camera glides from the previous step's view to its own over 1.4 s, eased, then holds.
- A step without a camera keeps the current view (identity unchanged, so no glide).
- If no step has set a view, or there are no steps, returns `fallback`. The UI passes `DEFAULT_POSE = { position: [-0.6, 12.2, 17.6], target: [-0.6, -0.55, 0] }`.

Tests (`camera.test.ts`), with fallback `{[0,10,20],[0,0,0]}`, near `{[0,5,10],[0,0,0]}`, left `{[-4,5,10],[-4,0,0]}`, steps a@0 near, b@10 left, c@20 none:
- `cameraAt(steps, 0)` equals near; at 9.99 equals near.
- At 10.7 position x and target x ≈ -2 (6 decimals); at 11.4 equals left; at 19 equals left.
- At 25 equals left (c keeps it).
- One step without camera → fallback at 3; no steps → fallback.
- The same answer regardless of earlier calls.

### `timeline/steps.ts`

```ts
/** Which step is showing at time `t`: the last one that has started. */
export function stepIndexAt(steps: readonly Step[], t: number): number {
  let index = 0;
  steps.forEach((step, i) => { if (step.at <= t) index = i; });
  return index;
}
```

Scans all steps (does not break early); returns the last index whose `at <= t`; 0 if none or if there are no steps.

Tests (`steps.test.ts`, everyEvent steps at 0, 9, 14.5, 19): 0 → 0; 8.99 → 0; 9 → 1; 27 → 3; -1 → 0; `[]` → 0.

### `timeline/emphasis.ts`: dimming

```ts
export function emphasisAt(steps: readonly Step[], t: number, agent: string): number;
export function withoutHidden(scene: SceneState, emphasis: (agent: string) => number): SceneState;
```

- `strengthIn(step, agent)`: 0 if `step.hide` includes the agent; otherwise `highlight = step?.highlight ?? []`; return 1 if `highlight` is empty or includes the agent, else `look.dim` (0.3).
- No steps → 1.
- `index = stepIndexAt(steps, t)`; `now = strengthIn(steps[index])`; `before = index === 0 ? now : strengthIn(steps[index - 1])`.
- `p = easeInOut(progressAt(t, steps[index].at, timings.dimFade))` (0.6 s).
- Return `p === 1 ? now : before + (now - before) * p` (exact value once the fade has finished).

Used per agent by the UI (`emphasisAt(steps, time, agentId)`) to scale agent strength.

`withoutHidden` removes every agent at exactly 0, with its tethers, packets, baton, tool calls, laps and grants, and any harness whose agents are all hidden. Token totals stay. It returns the same object when nothing is hidden. `PlayerFrame` applies it to `sceneAt` before `calmScene`, so nothing of a hidden agent is drawn, tagged or hoverable.

Tests (`emphasis.test.ts`; steps all@0 no highlight, one@10 `['w1']`, none@20 `[]`):
- At 5 both w1 and w2 are 1; at 25 w2 is 1.
- At 15 w1 is 1 and w2 is exactly `look.dim`.
- At 10.3 w2 is strictly between `look.dim` and 1; at 10.6 exactly `look.dim`.
- No steps → 1.

---

### `timeline/playback.ts`: the playback store

Uses `createStore` from `zustand/vanilla` (not the React hook form). Components read it with `useStore(playback, selector)`.

```ts
export interface Playback {
  /** Seconds into the script. The scene is always sceneAt(script, time). */
  time: number;
  playing: boolean;
  speed: number;
  stepIndex: number;
  duration: number;

  play: () => void;
  pause: () => void;
  toggle: () => void;
  /** Jump to a time. Kept within the script. */
  seek: (time: number) => void;
  /** Move forward by one frame of `seconds` real time, if playing. */
  tick: (seconds: number) => void;
  setSpeed: (speed: number) => void;
  restart: () => void;
  nextStep: () => void;
  previousStep: () => void;
  /** Swap in a longer version of the same script, keeping the place. Used while a lab run is still growing. */
  extend: (script: Pick<LessonScript, 'duration' | 'steps'>) => void;
}

export function createPlayback(script: Pick<LessonScript, 'duration' | 'steps'>): StoreApi<Playback>;
```

`duration` and `steps` are held in closure variables (mutable via `extend`). `speeds = timings.speeds` = `[0.5, 1, 1.5, 2]`.

Internal `goTo(time)`: `clamped = min(duration, max(0, time))`; `set({ time: clamped, stepIndex: stepIndexAt(steps, clamped) })`.

Initial state: `{ time: 0, playing: false, speed: 1 (timings.defaultSpeed), stepIndex: 0, duration }`.

Actions:
- `play()`: if `time >= duration`, `goTo(0)` first (pressing play at the end starts again); then `playing = true`.
- `pause()`: `playing = false`.
- `toggle()`: `playing ? pause() : play()`.
- `seek(time)`: `goTo(time)` (clamped to `[0, duration]`, updates `stepIndex`). Does not change `playing`.
- `tick(seconds)`: if not playing, or `!(seconds > 0)` (rejects 0, negatives and NaN), do nothing. Else `goTo(time + seconds * speed)`; if now `time >= duration`, set `playing = false`.
- `setSpeed(speed)`: only accepted if `speeds.includes(speed)`; otherwise ignored.
- `restart()`: `goTo(0)`; `playing` unchanged.
- `nextStep()`: `next = steps[stepIndex + 1]`; if it exists `goTo(next.at)`; otherwise nothing (stays on the last step at the current time).
- `previousStep()`: `current = steps[stepIndex]`; if none (e.g. no steps) `goTo(0)`; else if `time > current.at` go to `current.at` (back to the start of this step); else go to `steps[max(0, stepIndex - 1)].at`.
- `extend(longer)`: replace closure `duration` and `steps`; `set({ duration })`; `goTo(current time)` (re-clamps into the new duration and recomputes `stepIndex`). `playing` is unchanged.

Tests (`playback.test.ts`; TARGET = 13.25; frames of 1/64 s):
- Scene at 13.25 is deep-equal whether reached by playing from 0 in 1/64 s frames (and `time` is exactly 13.25), by seeking, by playing to the end and seeking backwards in 0.25 s steps from 28, at speed 2 (frames for 6.625 s), in uneven frames (1/8 s for 5 s then 1/32 s), or after jumping around (27, 3, 18.2, 0, 11.5, 24, 13.25).
- `sceneAt` at every quarter second from 0 to 28 is the same computed forwards or backwards.
- Fresh store: `{time:0, playing:false, speed:1, stepIndex:0}`.
- Ticking while paused does not move time.
- Playing past the end: `{time: 28, playing: false}`.
- Seek to end then play → `{time: 0, playing: true}`.
- Seek -4 → 0; seek 1000 → 28.
- Seek 10 → `stepIndex` 1.
- `nextStep` from 0 → `{time: 9, stepIndex: 1}`; at 20 `nextStep` → `{time: 20, stepIndex: 3}`.
- `previousStep` from 12 → 9, again → 0, again → 0.
- `restart` from 12 (paused) → `{time:0, playing:false, stepIndex:0}`.
- `toggle` twice → true then false.
- `setSpeed(7)` ignored (speed 1); `setSpeed(0.5)` accepted.
- `tick(-1)` and `tick(NaN)` while playing at 5 leave time at 5.
- Growing run: store `{duration: 4, steps a@0, b@2}` played 10 s → time 4, paused; `extend({duration: 9, steps a@0,b@2,c@3.5,d@6})` → time 4, duration 9, stepIndex 2; play 2 s → time 6; `nextStep` at 6 (last step d) → stays 6; `previousStep` → 3.5 (at the start of d already, so go to c).
- Shrinking run: duration 8, seek 7, `extend({duration: 0, steps: []})` → time 0.

### `timeline/usePlaybackClock.ts`

```ts
export function usePlaybackClock(playback: StoreApi<Playback>): void
```

A React `useEffect` (dependency `[playback]`) that runs a `requestAnimationFrame` loop. On each frame with timestamp `now` (ms): if a previous timestamp exists, call `playback.getState().tick(Math.min((now - last) / 1000, timings.maxFrame))` (frame time capped at 0.25 s so a paused or hidden tab does not leap ahead when it returns); then `last = now` and request the next frame. The first frame only records the timestamp. Cleanup cancels the pending frame. It ticks every frame regardless of `playing`; `tick` itself ignores frames while paused. Used by `ui/LessonPlayer.tsx` (store created with `createPlayback(script)`) and `live/RunPlayer.tsx` (store created with `createPlayback({ duration: 0, steps: [] })` and grown with `extend`).

No test file exists for `usePlaybackClock.ts`.

---

### How the UI composes these pieces (for orientation)

From `ui/PlayerFrame.tsx` (specified in the UI section): per render, with `time` from the store,
- `scene = calm ? calmScene(sceneAt(script, time)) : sceneAt(script, time)` (memoised on script, time, calm);
- `emphasis(agent) = emphasisAt(steps, time, agent)`;
- current step tags from `steps[stepIndexAt(steps, time)]?.tags`;
- `forms = formsSeen(playedEvents(script), time)`;
- `pose = calm ? calmPose(layout) : cameraAt(steps, time, DEFAULT_POSE)`;
- the token meter lists layout agents that are on screen or have an entry in `scene.tokens.byAgent`;
- looping state animations (swirl, pulse, flicker) run on a clock equal to `time`, or fixed at `timings.stillAt` (0.6) in reduced motion.

### Edge-case behaviours a rebuild must preserve (derived from the code, not separately tested)

- Status, retries and token changes apply to an agent's draft even before it is spawned; they become visible once it is.
- A second `agent_spawned` for the same agent moves its `spawnedAt` (grow-in restarts) and overwrites its parent.
- Moments at equal times apply in sorted-event order, regardless of whether they are starts or arrivals.
- An event is in flight on the half-open interval `[t, t + duration)`; at exactly `t + duration` its packet is gone and its arrival moment has been applied.
- `memory.entries` lists keys in order of first insertion (a later write to an existing key keeps the key's position).
- Harness `show` at exactly the start instant is 0, so the harness is absent from the output at that instant.
- Folding fades the frame (`show`) but never removes agents; stopping fades both.
- If an agent belongs to several layout harnesses, `harnessOf` (and thus grants, skills, allowed tools) uses the first; `present` takes the minimum over all stopped harnesses that include it.

## 4. Application shell and user interface

This section specifies the browser shell (HTML entry, build configuration, routing), the global style sheet and design tokens, and every component and helper under `visualizer/src/ui/`. It also records how `PlayerFrame` composes the 3D scene, the label layer, the legend, the camera, the caption and the transport for both lessons and lab runs. Everything here was read from the source. Where something depends on modules owned by other sections (scene, timeline, lessons, live), the dependency is named, and only the parts that affect the UI are described.

Wording conventions: text in `code` quotes inside "Fixed strings" lists is the exact user-visible text, including punctuation and the typographic characters used (for example `×` and `✓`). British spelling is used throughout the UI ("Recentre", "colour", "summarised").

### 1. Project files and build configuration

#### 1.1 `visualizer/index.html`

The whole file is:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Subagents and swarms</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- Document title (browser tab): `Subagents and swarms`. It is static. No component changes `document.title`.
- No favicon, no external fonts, no other assets.

#### 1.2 `visualizer/vite.config.ts`

- Imports `defineConfig` from `vitest/config` (so one file configures both Vite and Vitest) and the React plugin `@vitejs/plugin-react`.
- `base: './'`: a relative base, with the comment "Relative base so the built site works from any folder `swarm serve` uses." The built site must work when served from an arbitrary sub-folder. All in-app links are therefore relative query strings (`?lesson=…`, `?run=…`, `?`), and the runs list fetches the relative URL `api/runs`.
- `plugins: [react()]`.
- `test: { environment: 'node', include: ['src/**/*.test.ts'] }`: tests run in a Node environment (no DOM). Only `.test.ts` files are tests. There are no `.test.tsx` files. Component rendering is therefore not unit-tested. Tests cover only pure functions and the zustand stores.

#### 1.3 `visualizer/tsconfig.json`

There is a single `tsconfig.json` (no `tsconfig.app.json` / `tsconfig.node.json`). Compiler options:

| Option | Value |
|---|---|
| target | `ES2022` |
| lib | `ES2022`, `DOM`, `DOM.Iterable` |
| module | `ESNext` |
| moduleResolution | `bundler` |
| jsx | `react-jsx` |
| strict | `true` |
| noUnusedLocals | `true` |
| noUnusedParameters | `true` |
| noFallthroughCasesInSwitch | `true` |
| skipLibCheck | `true` |
| isolatedModules | `true` |
| noEmit | `true` |
| types | `["vite/client"]` |

`include`: `["src", "vite.config.ts"]`.

#### 1.4 `visualizer/package.json` (for context)

- Name `swarm-visualizer`, version `0.1.0`, `"type": "module"`, private.
- Scripts: `dev` = `vite`; `build` = `tsc --noEmit && vite build`; `preview` = `vite preview`; `typecheck` = `tsc --noEmit`; `test` = `vitest run`.
- Dependencies: `@react-three/drei` ^10.7.9, `@react-three/fiber` ^9.8.2, `@react-three/postprocessing` ^3.2.2, `react` ^19.3.1, `react-dom` ^19.3.1, `three` ^0.187.0, `zustand` ^5.1.0.
- Dev dependencies: `@types/react` ^19.3.4, `@types/react-dom` ^19.3.0, `@types/three` ^0.187.0, `@vitejs/plugin-react` ^6.3.1, `typescript` ^7.0.2, `vite` ^8.4.4, `vitest` ^5.1.2.

UNVERIFIED: whether these exact version numbers are all published and mutually compatible on the target system. They are recorded as they appear in the file.

#### 1.5 `visualizer/src/main.tsx`

In order:

1. Imports `App`, then `./styles.css`, then `palette` from `./theme`.
2. Palette injection. For every `[name, value]` in `Object.entries(palette)` it calls `document.documentElement.style.setProperty('--c-' + name, value)`. The comment reads: "Hand the palette to the style sheet, so it holds no colours of its own." This makes every palette entry available to CSS as a custom property on `<html>`, such as `--c-agent` and `--c-background`. The style sheet contains no colour literals. Every colour in CSS is `var(--c-…)`.
3. `createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)`.

The palette (from `theme/palette.ts`) is `{ ...hues, ...neutrals }`. The full set of injected variables is:

| CSS variable | Value | Meaning (from source comments) |
|---|---|---|
| `--c-agent` | `#78C6FF` | Agents, their tethers and their context rings |
| `--c-result` | `#12A678` | Results and summaries travelling back up, the done check mark |
| `--c-peer` | `#D98BB9` | Round messages between peers |
| `--c-baton` | `#F0E442` | The baton halo: who is in charge now |
| `--c-warn` | `#E69F00` | Context ring nearly full |
| `--c-error` | `#FF4B33` | Error, overflow, conflict and failure |
| `--c-background` | `#070B14` | Page and scene background |
| `--c-fog` | `#070B14` | Scene fog |
| `--c-brief` | `#E8EEF7` | Briefs (neutral) |
| `--c-tool` | `#7C8799` | Tools |
| `--c-toolBeam` | `#9AA6B8` | Tool beam |
| `--c-memory` | `#1B2A44` | Shared memory disc |
| `--c-memoryRim` | `#8FA3C4` | Memory rim |
| `--c-harness` | `#B8C4D9` | Harness frame |
| `--c-caller` | `#D7DEEA` | Caller (person or schedule) |
| `--c-skill` | `#B8C4D9` | Skill cards |
| `--c-ringTrack` | `#2A3550` | Empty track of a ring or bar |
| `--c-text` | `#F2F5FA` | Main text |
| `--c-textMuted` | `#9AA7BD` | Secondary text |
| `--c-panel` | `rgba(12, 18, 32, 0.82)` | Panel fill (translucent) |
| `--c-panelBorder` | `rgba(143, 163, 196, 0.28)` | Panel border |
| `--c-white` | `#FFFFFF` | White |

The names are camelCase exactly as in the palette object (`--c-textMuted`, not `--c-text-muted`).

#### 1.6 `visualizer/src/App.tsx`: routing

Routing is by query string only. There is no router library, no hash routing, and no client-side navigation: every link is a full page load. The following are computed once, at module load (not per render):

- `canDraw = webglAvailable()`, from `NoWebGL.tsx`.
- `params = new URLSearchParams(window.location.search)`.
- `view = params.get('view')`, `asked = params.get('lesson')`, `run = params.get('run')`.
- `lesson = findLesson(lessons, asked)` and `next = lessonAfter(lessons, lesson.id)`, from `lessons/find.ts`.

`App()` decides as follows. The first match wins.

1. If `view`, `lesson` and `run` are all absent (`null`), render `<LandingPage lessons={lessons} />`. This happens before the WebGL check, because "The landing page is plain text and pictures, so it works even where the 3D scene cannot." An empty query or `?` lands here. So does any other query that has none of those three keys, for example `?low=1` alone or `?motion=reduce` alone.
2. If WebGL 2 is unavailable, render `<NoWebGL />`.
3. If `run` is present (any value, including empty), render `<RunPlayer name={run} />` (the lab-run viewer, from `live/RunPlayer.tsx`).
4. If `view === 'tile'`, render `<StyleTilePage />`.
5. If `view === 'events'`, render `<LessonPlayer script={everyEvent} />`. This is the test script containing every event type, titled "Every event type". It has no picker and no `next`.
6. Otherwise render the lesson player:
   ```tsx
   <LessonPlayer
     script={lesson}
     picker={<LessonPicker lessons={lessons} current={lesson.id} />}
     next={next && { title: next.title, href: lessonAddress(next.id) }}
   />
   ```
   This also covers an unknown `view` value, such as `?view=foo`, which falls through to a lesson. With no `lesson` key, `findLesson` gives the first lesson.

**Lesson lookup (`findLesson`)**, owned by the lessons section but it drives the URL:
- `?lesson=<id>` matches a lesson by its `id`, for example `the-brief`.
- Otherwise, if the value is an integer, it matches the lesson whose title begins `Lesson <n>: `. The match is on the number in the title, not the position in the list, because the unnumbered introduction sits between Lesson 0 and Lesson 1.
- Anything else falls back to the first lesson in the list (`reading-the-picture`, "Lesson 0: Reading the picture"). That includes null, an empty string, whitespace, non-numbers, unknown numbers, negative numbers and decimals.
- `lessonAfter` gives the next lesson in list order. For the last lesson it gives `undefined`, and the takeaway card then shows "Back to all lessons".

The lesson order (`lessons/index.ts`) is: lesson0, intro, lesson1, lesson2, lesson3, lesson4, lesson5, lesson6, lesson7, lesson8, lesson9. Their titles are: "Lesson 0: Reading the picture", "Introduction: Harness, orchestrator and subagent", "Lesson 1: Why subagents", "Lesson 2: The brief", "Lesson 3: Context isolation", "Lesson 4: Fan-out and fan-in", "Lesson 5: Pipeline or orchestrator", "Lesson 6: Peer swarms and handoffs", "Lesson 7: Shared memory", "Lesson 8: Failure and verification", "Lesson 9: Cost, and when not to".

**Acceptance criteria from `lessons/find.test.ts`:**
- `findLesson('the-brief')` gives `the-brief`. `'3'` gives `context-isolation`. `'0'` gives `reading-the-picture`.
- `'1'` gives `why-subagents` (not the intro). `'9'` gives `cost`. `'orchestrators-and-subagents'` gives that id.
- `null`, `''`, `' '`, `'nope'`, `'99'`, `'-1'` and `'1.5'` all give `reading-the-picture`.
- `lessonAfter('reading-the-picture')` gives `orchestrators-and-subagents`. `lessonAfter('orchestrators-and-subagents')` gives `why-subagents`. After the last lesson it gives `undefined`, and for an unknown id it gives `undefined`.

#### 1.7 All query parameters

| Parameter | Read by | Effect |
|---|---|---|
| `lesson=<id or number>` | App | Opens that lesson (see `findLesson`). |
| `run=<name>` | App to RunPlayer | Opens the lab-run viewer for the run `<name>`. `run=current` (`CURRENT_RUN`) is titled "Your current run". Links are built by `runAddress(name)` = `?run=${name}` (no URL encoding is applied). |
| `view=tile` | App | Style tile page. |
| `view=events` | App | The every-event test script in the lesson player. |
| `t=<seconds>` | LessonPlayer | Starts at that time. Applied only if it is a finite number greater than 0, through `playback.seek(t)`, which clamps it to the duration. |
| `play=1` | LessonPlayer | Starts playing immediately. Without it, a lesson opens paused at the start or at `t`. |
| `low=1` | settingsStore | Starts in low-effects mode, recorded as the learner's own choice. |
| `motion=reduce` / `motion=full` | useReducedMotion (through `wantsReducedMotion`) | Forces reduced motion on or off, overriding the OS setting. |
| `meter=open` | StyleTilePage | Keeps the token meter's per-agent breakdown permanently open (for screenshots). |

`t` and `play` are read only by `LessonPlayer`, not by `RunPlayer`. They therefore work for `?lesson=` and `?view=events` but not for `?run=`.

#### 1.8 Landing-page address helpers (in `LessonPicker.tsx`)

- `lessonAddress(id)` returns `` `?lesson=${id}` ``.
- `HOME_ADDRESS` is `'?'`. All "home" links use it, which loads the landing page.

### 2. Style sheet and layout

#### 2.1 `visualizer/src/theme/tokens.css`: size tokens

The file comment reads: "Sizes for the HTML layer. Colours arrive as --c-* variables set from palette.ts in main.tsx." All tokens are defined on `:root`:

| Token | Value | Notes |
|---|---|---|
| `--font` | `system-ui, -apple-system, 'Segoe UI', Roboto, 'Liberation Sans', Arial, sans-serif` | |
| `--text-s` | `11px` | |
| `--text-m` | `12.5px` | body size |
| `--text-l` | `15px` | |
| `--text-xl` | `26px` | meter total |
| `--space-xs` | `3px` | |
| `--space-s` | `6px` | |
| `--space-m` | `12px` | |
| `--space-l` | `18px` | screen-edge margin |
| `--radius` | `7px` | |
| `--radius-pill` | `999px` | |
| `--line` | `1px` | |
| `--meter-width` | `230px` | |
| `--meter-bar` | `6px` | |
| `--transport-width` | `760px` | max width of headline/dock |
| `--title-width` | `280px` | left column |
| `--title-narrow` | `200px` | left column when narrow |
| `--caption-min` | `150px` | min height of caption/takeaway |
| `--text-headline` | `clamp(20px, 1.95vw, 30px)` | caption size, follows window width |
| `--headline-width` | `900px` | max width of the top caption band |
| `--scrim-strength` | `88%` | opacity of the scrim at its middle |
| `--scrim-solid` | `78%` | how far out the scrim stays solid |
| `--caption-in` | `520ms` | caption entrance duration |
| `--caption-rise` | `10px` | caption entrance rise |
| `--main-button` | `96px` | min width of the Play button |
| `--text-caption` | `18px` | |
| `--text-title` | `30px` | landing h1 |
| `--space-xl` | `32px` | |
| `--landing-width` | `1100px` | |
| `--measure` | `640px` | max text line width |
| `--card-min` | `230px` | landing card minimum column width |
| `--icon` | `22px` | legend icon size |
| `--dot` | `12px` | step dot |
| `--dot-now` | `16px` | current step dot |
| `--bar` | `2px` | thick borders and the notice bar |
| `--tooltip-width` | `260px` | |

#### 2.2 `visualizer/src/styles.css`: global rules

The file starts with `@import './theme/tokens.css';`.

**Base**
- `* { box-sizing: border-box; }`
- `html, body, #root { height: 100%; margin: 0; }`
- `body`: background `--c-background`, colour `--c-text`, font `--font`, size `--text-m`, `overflow: hidden`. The page never scrolls. The landing page scrolls inside its own container instead.

**Stage**
- `.stage { position: relative; width: 100%; height: 100%; }` is the root of every 3D page. `.stage canvas { display: block; }`.
- In reduced motion the stage also has class `calm` (`<div class="stage calm">`).

**Label layer** (HTML labels over the 3D scene; the scene/labels section describes them in detail)
- `.label-layer`: absolute, `inset: 0`, `pointer-events: none`, `overflow: hidden`.
- `.leader-layer`: absolute SVG filling the stage. Leader `line` uses stroke `--c-textMuted`, width `--line`, opacity 0.6. Leader `circle` uses fill `--c-text`.
- `.label`: absolute at top-left 0,0, `white-space: nowrap`, `will-change: transform`. Positioned each frame by transform.
- `.label-name` (agent names): pill, padding `1px var(--space-s)`, background `--c-panel`, text `--c-text`, size `--text-s`, letter-spacing 0.02em.
- `.label-frame`, `.label-shelf` (harness name, ports, shelf): border `--line` solid `--c-panelBorder`, radius `--radius`, background `--c-panel`, colour `--c-harness`, `--text-s`, letter-spacing 0.08em, `text-transform: uppercase`. The comment says these are quieter than agent names, in small capitals, "so the two are never confused".
- `.label-note`: a column flex box with padding `--space-xs --space-s`, a border and a panel background. Its `.label-text` is weight 650 at `--text-m`. `.label-hint` is muted at `--text-s`.
- `.label-badge` (retry badge): pill, flex with gap `--space-xs`, background `--c-brief`, text colour `--c-background`, weight 700, `--text-s`.

**Panels and buttons**
- `.panel`: padding `--space-m`, border `--line` solid `--c-panelBorder`, radius `--radius`, background `--c-panel`. Every floating box has this class. Important: the label projector queries all `.panel` elements inside the stage and treats their rectangles as fixed obstacles. Labels are pushed away from panels, or hidden while a panel covers them.
- `.title-panel`: column flex, gap `--space-s`, `max-width: --title-width`. `h1` has margin 0, `--text-l`, weight 650. `p` has margin 0 and is muted.
- `.toggle` (the generic pill button, also used for links styled as buttons): `align-self: flex-start`, inline flex centred with gap `--space-s`, padding `--space-s --space-m`, border `--line` `--c-panelBorder`, pill radius, transparent background, text colour, `font: inherit`, pointer cursor. On hover or `:focus-visible` the border becomes `--c-text` and the outline is removed. When `:disabled` it has opacity 0.45 and the default cursor, and hover does not change the border.
- `.toggle-box`: a square `--text-l` × `--text-l` inline-grid box with a muted border and radius `--space-xs`, holding a `✓` at `--text-s`, `line-height: 1`.
- `.toggle-main`: `min-width: --main-button`, centred content, border `--c-text`, weight 650.
- `.view-controls`: wrapping flex with gap `--space-s`.
- `.auto-note`: margin 0, text colour, `--text-s`, line-height 1.4.
- `.link-button`: looks like a link. No padding, border or background. Colour `--c-agent`, underlined, pointer cursor.
- `.quiet-link`: muted, `--text-s`. On hover or focus it changes to the text colour.
- `.title-alone`: absolute at top `--space-l`, left `--space-l` (the style tile page).

**Token meter**
- `.meter`: absolute at top `--space-l`, right `--space-l`, width `--meter-width`, `pointer-events: auto`.
- `.meter-title`: muted, `--text-s`, uppercase, letter-spacing 0.08em.
- `.meter-total`: `--text-xl`, weight 650, tabular numbers. `.meter-unit` has a left margin of `--space-s`, is muted, `--text-m`, weight 400.
- `.meter-hint`: muted, `--text-s`.
- `.meter-rows`: `display: none` by default, a list with no bullets and a top margin of `--space-m`. It is shown (`display: block`) on `.meter:hover`, `.meter:focus-within` or `.meter.open`. In the same three states `.meter-hint` is hidden.
- `.meter-row`: a grid with columns `1fr auto`, gap `--space-xs --space-m`, top margin `--space-s`, tabular numbers.
- `.meter-bar`: spans both columns, height `--meter-bar`, pill shape, background `--c-ringTrack`, overflow hidden. Its inner `span` is a full-height block filled with `--c-agent`, with an inline `width` percentage.

**Message (no WebGL)**
- `.message`: grid centred, full height, padding `--space-l`. The inner `div` has `max-width: 34em`, line-height 1.5, `--text-l`.

**Left column**
- `.side`: absolute at top, left and bottom `--space-l`, width `--title-width`, column flex with gap `--space-m`, `pointer-events: none`. Its direct children have `pointer-events: auto`, so the empty part of the column lets drags through to the 3D canvas.
- `.legend`: `min-height: 0; overflow-y: auto`, so it shrinks and scrolls inside the column. `h2` has margin `0 0 --space-s`, is muted, `--text-s`, weight 400, uppercase, letter-spacing 0.08em. `ul` is a column flex list with gap `--space-s` and no bullets. Each `li` is a row flex with items centred and gap `--space-m`. `li > span` is a column flex holding the name and cue. `.legend-icon` is `flex: none`, `--icon` square. `.legend-cue` is muted at `--text-s`.

**Headline (caption band at the top) and dock (controls at the bottom)**
- Shared rule for `.headline` and `.dock`: absolute, `left: calc(--title-width + 2 * --space-l)` (that is 316px), `right: calc(--meter-width + 2 * --space-l)` (266px), `max-width: --transport-width`, `margin: 0 auto` (centred in the free space between the title column and the meter column), column flex with gap `--space-s`.
- `.headline`: `top: --space-l` and `max-width: --headline-width` (900px, overriding 760px).
- `.dock`: `bottom: --space-l`.
- `.headline .panel`: the caption is styled like a title. The border is transparent, and the background is a scrim: `radial-gradient(ellipse closest-side, color-mix(in srgb, var(--c-background) var(--scrim-strength), transparent) var(--scrim-solid), transparent)`. That is an ellipse of the background colour at 88% opacity, solid out to 78% of the radius, fading to transparent at the edge. Text is centred. Source comments: it "keeps the panel class, so labels still keep clear of it, but drops the box", and the scrim is there "so the tall harness stack can pass behind the words without crossing them".
- `.headline .caption-text` and `.headline .takeaway-text`: top margin `--space-s`, font size `--text-headline`, weight 500, line-height 1.28, letter-spacing -0.01em, `text-wrap: balance`. `.headline .takeaway-text` is weight 650.
- `.headline .caption-notice`: inline-block, `max-width: --measure`, top margin `--space-m`, padding `--space-xs --space-m`, no left border (overriding the generic rule), radius `--radius`, background `--c-panel`, muted colour. Its `strong` is in `--c-baton` (yellow) at weight 650. So "What to notice:" and "Next, in your terminal:" show in yellow inside a small dark pill under the caption.
- `.headline .takeaway-actions { justify-content: center; }`.
- `.caption-body` is animated with `caption-in var(--caption-in) ease-out both`. The keyframes `caption-in` go from opacity 0 and `translateY(var(--caption-rise))` to opacity 1 and no transform.
- Under reduced motion (`.calm .caption-body`) the animation is `caption-fade`, which goes from opacity 0 to opacity 1 with no movement.
- `.caption, .takeaway { min-height: --caption-min; }` keeps the height steady so the scene's framing does not jump between captions.
- `.caption-step`: muted, `--text-s`, uppercase, letter-spacing 0.08em.
- Generic `.caption-text` and `.takeaway-text` (outside `.headline`): margin `--space-xs 0 0`, `--text-caption`, line-height 1.4. `.takeaway-text` is weight 650.
- Generic `.caption-notice`: margin `--space-s 0 0`, padding-left `--space-m`, left border `--bar` solid `--c-baton`, text colour.
- `.takeaway-actions`: flex with gap `--space-s` and top margin `--space-s`. Links inside are not underlined.

**Transport**
- `.transport`: column flex with gap `--space-s`. `.transport-row`: row flex with items centred, gap `--space-s`, wrapping.
- `.scrubber`: full width, margin 0, `accent-color: --c-agent`.
- `.transport-speed`: flex with gap `--space-s`, `margin-left: auto` (pushed right), muted. Its `select` has padding `--space-xs --space-s`, a border, radius `--radius`, background `--c-background`, text colour, `font: inherit`, `max-width: 100%`.
- Step dots: `.dots` is a flex list with gap `--space-s`, margin `0 --space-s` and no bullets. `.dot` is a `--dot` circle (12px) with border `--bar` solid muted, a transparent background and a pointer cursor. `.dot-past` is filled muted. `.dot-now` is `--dot-now` (16px) with border `--c-text`, background `--c-agent`, and a two-ring shadow, `0 0 0 var(--bar) var(--c-background), 0 0 0 calc(2*var(--bar)) var(--c-text)`, so it shows a ring separated by a gap. `.dot-ahead` is hollow (no extra rule). Hover or focus sets the border to `--c-text` and removes the outline. The comment says: "Shape as well as shade."
- `.dots-count`: muted, `--text-s`, `nowrap` (used in place of dots when there are many steps).

**Tooltip**
- `.tooltip`: `position: fixed`, `z-index: 10`, `transform: translate(--space-m, --space-m)` (offset 12px right and down from the pointer), `max-width: --tooltip-width`, column flex with gap `--space-xs`, padding `--space-s --space-m`, a border, radius, panel background, `pointer-events: none`. Inner `span` (the detail) is muted.

**Lesson picker**
- `.picker`: column flex with gap `--space-xs`, muted, `--text-s`. `.picker-row`: flex with `space-between` and baseline alignment. The `select` is styled like the speed select.

**Landing page**
- `.landing`: full height, scrolls vertically (`overflow-y: auto`), padding `--space-xl --space-l`. Every direct child has `max-width: --landing-width` and is centred with auto side margins.
- `.landing-head h1`: margin `0 0 --space-s`, `--text-title` (30px). `.landing-head p`: margin 0, max width `--measure`, muted, `--text-caption`, line-height 1.5.
- `.landing h2`: margin `--space-xl 0 --space-m`, muted, `--text-s`, weight 400, uppercase, letter-spacing 0.08em.
- `.cards`: a list with no bullets, laid out as a grid with `repeat(auto-fill, minmax(--card-min, 1fr))` and gap `--space-m`. `.cards li` is flex, so cards stretch to equal heights.
- `.card`: `flex: 1`, column flex with gap `--space-xs`, text colour, no underline. On hover or focus-visible the border becomes `--c-text` with no outline.
- `.card-label`: muted, `--text-s`, uppercase, letter-spacing 0.08em. `.card-name`: `--text-caption`, weight 650. `.card-principle`: muted, line-height 1.4.
- `.thumb`: width 100%, bottom margin `--space-s`, radius, background `--c-background`. `.thumb-dot` is filled `--c-agent`. `.thumb-line` has stroke `--c-agent`, width `--line`, opacity 0.6. `.thumb-memory` is filled `--c-memory` with a `--c-memoryRim` stroke of width `--line`.
- `.runs-empty`: margin 0, max width `--measure`, muted, line-height 1.5. Its `code` is in the text colour.

**Lab runs**
- `.run-status`: margin `--space-s 0 0`, muted, `--text-s`, line-height 1.4. Its links are `--c-agent`.
- `.runs-live`: wrapping flex, items centred, gap `--space-m`, margin `0 0 --space-m`, muted. Its links are not underlined.
- `.runs`: the same auto-fill grid as `.cards`. `.run`: column flex with gap `--space-xs`, inherited colour, no underline. On hover or focus its border becomes `--c-agent`.

#### 2.3 Responsive rules

1. `@media (max-width: 1300px), (max-height: 800px)` (smaller windows): `.label-hint` is hidden. `.label-note .label-text` drops to `--text-s`. `.label-note` padding becomes `1px var(--space-s)`. The comment says notes drop their second line so the picture stays readable.
2. `@media (max-width: 1100px)` (narrow windows):
   - `.legend-cue` is hidden, so the legend shows names only.
   - `.side` width becomes `--title-narrow` (200px).
   - `.headline` and `.dock` move their left edge to `calc(--title-narrow + 2 * --space-l)` (236px).
   - `.dock` right edge becomes `--space-l`. The comment says the meter sits at the top only, so on a narrow window the controls take the full width rather than wrap. The headline keeps its right offset that leaves room for the meter.

There are no other breakpoints and there is no mobile-specific layout.

#### 2.4 Page layout of the player (lesson or run), summarised

```
+------------------------------------------------------------------------------------+
| [side column, 280px]     [ headline: caption band, centred, max 900px ]   [meter]  |
|  .panel.title-panel       Step 3 of 7                                     230px    |
|   h1 title                Large centred caption text (20-30px)            top-right|
|   p principle             [What to notice: ...]  (yellow label pill)      appears  |
|   picker / run status                                                     once the |
|   [Low-effects mode: off] [Recentre view]                                 "cost"   |
|   notes (reduced motion / auto low)                                       form has |
|  .panel.legend (scrolls)               3D canvas fills whole window       appeared |
|   LEGEND                               (scene framed in the uncovered area)        |
|   icon Name / cue                                                                  |
|   ...                        [ dock: transport panel, max 760px ]                  |
|                              [=========== scrubber ===============]               |
|                              [Previous][ Play ][Next] o o (O) o o  Speed[1x][Restart]
+------------------------------------------------------------------------------------+
```

- The 3D canvas covers the whole window, under everything else.
- The HTML label layer sits over the canvas and under the panels (DOM order: canvas, label overlay, side, meter, headline, dock, tooltip).
- The camera is framed into the rectangle the panels leave free (see `useCovered`).

### 3. Components in `src/ui/`

#### 3.1 `PlayerFrame.tsx`: the shared player page

Purpose: "The page a lesson and a lab run share: the scene, the title column with the legend, the token meter, the caption at the top and the controls at the bottom. Everything on screen is worked out from the script and the current time, so the caption and the scene cannot fall out of step with each other."

Props:
- `script: { layout: Layout; events: readonly TimelineEvent[]; steps: readonly Step[] }`
- `playback: StoreApi<Playback>`: a vanilla zustand store from `timeline/playback.ts`.
- `heading: ReactNode`: "The title and whatever goes under it, above the view controls."
- `card: ReactNode`: "The caption, or whatever takes its place, above the transport." It is in fact rendered in the top headline band.
- `noun?: string`: what one step is called in the transport. It is passed straight through to `Transport`.

Per-render computation:
1. `time` and `playing` are subscribed from the playback store.
2. `calm = useReducedMotion()`.
3. `scene = useMemo(calm ? calmScene(sceneAt(script, time)) : sceneAt(script, time), [script, time, calm])`. The scene is a pure function of script and time. Reduced motion applies `calmScene`: packets jump between ends with fades, and nothing moves.
4. `emphasis = (agentId) => emphasisAt(steps, time, agentId)`: how strongly each agent shows for the current step.
5. `labels = [...sceneLabels(scene, layout, emphasis), ...stepTags(scene, steps[stepIndexAt(steps, time)]?.tags)]`: scene labels plus the current step's tags.
6. `obstacles = useMemo(sceneObstacles(scene))`.
7. `forms = formsSeen(playedEvents(script), time)`: the legend forms that have appeared by now, in legend order. `playedEvents` (in `timeline/laps`) includes generated agent-loop laps.
8. Camera pose: `calm ? calmPose(layout)` (one still view framing every agent and harness, memoised on `layout`) `: cameraAt(steps, time, DEFAULT_POSE)` (the authored per-step camera, gliding between poses).
9. Meter rows: the agents of `layout.agents`, in layout order, filtered to those either on screen now (`scene.agents` ids) or present in `scene.tokens.byAgent`, mapped to `{ name, tokens: scene.tokens.byAgent[id] ?? 0 }`. The comment says a team that has finished and gone still still counts what it cost.
10. Refs `side`, `head` and `dock` feed `covered = useCovered(side, head, dock)`. A ref `overlay` points at the label layer.
11. Scene clock: a ref `clock` with `clock.current = calm ? timings.stillAt (0.6) : time`. The scene's looping state animations (swirl, pulse, flicker) read this clock through the `SceneClock` context. In reduced motion they freeze at t = 0.6 s, a moment where the swirl reads as a swirl and the waiting outline is strong.

Render tree, in DOM order:

```tsx
<div className={calm ? 'stage calm' : 'stage'}>
  <Stage pose={pose} covered={covered} still={!playing}>
    <SceneClock.Provider value={clock}>
      <SceneView scene={scene} layout={layout} emphasis={emphasis} />
    </SceneClock.Provider>
    <LabelProjector labels={labels} obstacles={obstacles} overlay={overlay} />
  </Stage>
  <LabelOverlay labels={labels} ref={overlay} />

  <div className="side" ref={side}>
    <header className="panel title-panel">
      {heading}
      <ViewControls calm={calm} />
    </header>
    <Legend forms={forms} />
  </div>
  {forms.includes('cost') && <TokenMeter agents={meter} />}

  <div className="headline" ref={head}>{card}</div>
  <div className="dock" ref={dock}>
    <Transport playback={playback} steps={steps} noun={noun} />
  </div>
  <Tooltip />
</div>
```

Behaviours to preserve:
- The token meter appears only once the `cost` form has been seen, "like any other form". Before the first token-bearing event there is no meter.
- `Stage` gets `still={!playing}`. While paused the canvas uses `frameloop='demand'` (it draws only on change), and the frame-rate watch is not mounted.
- The `Stage` (owned by the scene section) also does the following, which matters to the UI:
  - It frames the camera inside the uncovered rectangle with `camera.setViewOffset`.
  - It holds the authored pose until the learner drags more than 4 px or scrolls the wheel on the canvas. That sets `cameraFree=true`. A click or tap without dragging does not.
  - It rebuilds the canvas (`key={effectsMode}`) when the effects mode changes.
  - Clicking empty space (`onPointerMissed`) hides the tooltip.
  - OrbitControls has panning off, distance limits 8 to 36, and `maxPolarAngle` π/2.05.
  - In full mode while playing, it mounts `FrameRateWatch` (see `frameRate.ts`).

How lessons use it (`LessonPlayer`): heading = title + principle + picker. The card is either the caption or, once finished, the takeaway card. `noun` is left at its default, so the transport says "step" and the caption says "Step".

How lab runs use it (`live/RunPlayer.tsx`, owned by the live section; summarised here for the wiring):
- Playback is created empty (`createPlayback({ duration: 0, steps: [] })`) and grown with `playback.extend(script)` whenever new events arrive.
- If the learner was following (playing, or at the end), playback continues. If the run restarted (the stream `generation` changed), it seeks to 0 and plays.
- `noun="Event"`, so the transport shows "Event 3 of 40" or uses "Go to Event n" dot labels. The `CaptionPanel` also gets `noun="Event"`.
- Heading: `<h1>` is `Your current run` when the name is `current`, otherwise `Run: <name>`. Under it:
  - `<p>`: `This is your own run, drawn from what your scripts recorded. In the labs, one token is one word.`
  - `<p className="run-status" role="status">` with one of:
    - `Connecting to the lab kit.`
    - `The connection to the lab kit was lost. Check that swarm serve is still running in your terminal.`
    - `Connected. Nothing has been recorded in this run yet.`
    - `Connected. <n> event(s) recorded so far. New ones appear here as they happen.` ("1 event", "2 events")
  - If any lines were unreadable: `<n> line(s) in the run file could not be drawn and were left out.`
  - A link `All lessons and runs` to `?`.
  - There is no picker. `ViewControls` is still appended by `PlayerFrame`.
- Card: while there are no steps, `<section class="panel caption" aria-live="polite">` with `.caption-step` `Waiting` and `.caption-text` `Waiting for the first event. Run your lab script in the terminal and it will appear here.`. After that, `CaptionPanel` with noun "Event". There is no takeaway card for runs.
- `useLessonKeys` and `usePlaybackClock` are used exactly as for lessons.

#### 3.2 `LessonPlayer.tsx`

Props:
- `script: LessonScript`.
- `picker?: ReactNode`: "A control for choosing another lesson, shown under the title."
- `next?: { title: string; href: string }`: where the takeaway card's "next" link goes.

Behaviour:
- `playback = useMemo(() => { const store = createPlayback(script); startFromAddress(store); return store; }, [script])`. `startFromAddress` reads `?t=` (seeks if it is finite and greater than 0) and `?play=1` (plays).
- `usePlaybackClock(playback)` advances time every animation frame by the real elapsed time, capped at `timings.maxFrame` = 0.25 s per frame, times the speed. `useLessonKeys(playback)` adds the keyboard shortcuts.
- `finished = time >= script.duration`, and `stepIndex` comes from the store.
- Renders a `PlayerFrame` whose heading is `<h1>{script.title}</h1><p>{script.principle}</p>{picker}`. The card is `TakeawayCard` (with `takeaway`, `lab`, `next`, and `onReplay = playback.play()`) when finished, otherwise `CaptionPanel` with `steps[stepIndex]`, `index`, and `count = steps.length`.
- Playing at the end restarts from 0 (in `playback.play`), so "Watch again" replays from the beginning. When the clock reaches the duration while playing, it stops (`playing=false`).

#### 3.3 `CaptionPanel.tsx`

Props: `step: Step | undefined`, `index: number`, `count: number`, `noun = 'Step'`. Renders nothing if there is no step.

```html
<section class="panel caption" aria-live="polite">
  <div class="caption-step">{noun} {index+1} of {count}</div>   <!-- e.g. "Step 3 of 7" -->
  <div class="caption-body" key={index}>                          <!-- re-mounted per step: replays entrance animation -->
    <p class="caption-text">{step.caption}</p>
    <p class="caption-notice"><strong>What to notice:</strong> {step.notice}</p>   <!-- only if step.notice -->
  </div>
</section>
```

- Accessibility: `aria-live="polite"`, so screen readers announce each new caption.
- The `key={index}` on the body re-mounts it for each step, so each caption gets its own entrance: fade and rise over 520 ms, or a fade only under reduced motion.
- Fixed string: `What to notice:`.

#### 3.4 `TakeawayCard.tsx`

Props: `takeaway: string`, `lab?: string`, `next?: { title; href }`, `onReplay: () => void`.

```html
<section class="panel takeaway" aria-live="polite">
  <div class="caption-step">Takeaway</div>
  <div class="caption-body">
    <p class="takeaway-text">{takeaway}</p>
    <!-- if lab: --><p class="caption-notice"><strong>Next, in your terminal:</strong> {lab}</p>
  </div>
  <div class="takeaway-actions">
    <button type="button" class="toggle" onClick={onReplay}>Watch again</button>
    <!-- if next -->  <a class="toggle toggle-main" href={next.href}>Next: {next.title}</a>
    <!-- else -->     <a class="toggle toggle-main" href="?">Back to all lessons</a>
  </div>
</section>
```

Fixed strings: `Takeaway`, `Next, in your terminal:`, `Watch again`, `Next: <title>` (for example "Next: Lesson 2: The brief"), `Back to all lessons`.

For the `?view=events` player, `next` is undefined, so it shows "Back to all lessons". The `everyEvent` script's takeaway is `Every event type has played.` and it defines no `lab`, so no terminal notice appears.

#### 3.5 `Transport.tsx`

Props: `playback: StoreApi<Playback>`, `steps: readonly Step[]`, `noun = 'step'` (lower case by default; RunPlayer passes `"Event"`). It subscribes to the whole store and uses `time`, `playing`, `speed`, `duration`, `stepIndex`, `toggle`, `seek`, `setSpeed`, `restart`, `nextStep` and `previousStep`.

Structure:

```html
<div class="panel transport" role="group" aria-label="Lesson controls">
  <input class="scrubber" type="range" min=0 max={duration} step=0.02 value={time}
         aria-label="Position in the lesson" onChange → seek(Number(value)) />
  <div class="transport-row">
    <button class="toggle" title="Left arrow key" onClick=previousStep>Previous</button>
    <button class="toggle toggle-main" title="Space bar" onClick=toggle>
       {playing ? 'Pause' : time >= duration ? 'Play again' : 'Play'}</button>
    <button class="toggle" title="Right arrow key" onClick=nextStep
            disabled={stepIndex >= steps.length - 1}>Next</button>
    <!-- if steps.length > 12 (sizes.live.maxDots): -->
    <span class="dots dots-count">{noun} {stepIndex+1} of {steps.length}</span>
    <!-- else: -->
    <ol class="dots" aria-label="{noun}s">                       <!-- "steps" / "Events" -->
      <li><button type="button" class="dot dot-past|dot-now|dot-ahead"
                  onClick → seek(step.at)
                  aria-label="Go to {noun} {i+1}"
                  aria-current="step" (only on the current one)
                  title="{noun} {i+1}" /></li> ...
    </ol>
    <label class="transport-speed">Speed
      <select value={speed} onChange → setSpeed(Number(value))>
        <option value=0.5>0.5×</option><option value=1>1×</option>
        <option value=1.5>1.5×</option><option value=2>2×</option>
      </select>
    </label>
    <button class="toggle" onClick=restart>Restart</button>
  </div>
</div>
```

Details:
- Speeds come from `timings.speeds = [0.5, 1, 1.5, 2]`, with a default of 1. Each option label is the number followed by `×` (the U+00D7 multiplication sign). `setSpeed` ignores values not in the list.
- The scrubber step is `timings.scrubStep = 0.02` s.
- Dot classes: a dot before the current index gets `dot-past` (filled), the current one gets `dot-now` (larger, ringed), and later ones get `dot-ahead` (hollow).
- With more than 12 steps (typical for lab runs), the dots are replaced by a text count.
- "Next" is disabled on the last step. "Previous" is never disabled.
- Previous-step semantics (playback store): if part-way into the current step, go to its start; if already at its start, go to the previous step's start; with no current step, go to 0.
- Next-step goes to the next step's `at`, if there is one.
- Restart seeks to 0 and leaves `playing` unchanged.
- Fixed strings: `Lesson controls` (aria), `Position in the lesson` (aria), `Previous`, `Play`, `Pause`, `Play again`, `Next`, `Speed`, `Restart`, and the titles `Left arrow key`, `Space bar`, `Right arrow key`. The aria label is "Lesson controls" even on lab-run pages.

#### 3.6 `useLessonKeys.ts`: keyboard shortcuts

`useLessonKeys(playback)` adds a `keydown` listener on `window` (removed on unmount).

| Key | Action |
|---|---|
| Space (`e.key === ' '`) | `toggle()` play/pause |
| ArrowRight | `nextStep()` |
| ArrowLeft | `previousStep()` |

Rules, in order:
1. Ignored if Alt, Ctrl or Meta is held.
2. Ignored when the event target's tag is `INPUT`, `SELECT` or `TEXTAREA` ("Controls where the arrow keys already mean something"). For example, arrows on the focused scrubber move the scrubber natively, and arrows on the speed select or lesson picker change those controls.
3. Ignored for Space when the target is a `BUTTON`, so Space presses the focused button instead.
4. For a handled key, `preventDefault()` is called (stopping page scroll). Other keys are untouched.

No other shortcuts exist. There is no key for restart, speed or recentre.

#### 3.7 `ViewControls.tsx`

Props: `calm?: boolean` (default false). It reads `cameraFree`, `setCameraFree`, `autoSwitched` and `dismissAutoNotice` from `useSettings`.

Renders a fragment:
1. `<div class="view-controls">` containing:
   - `<EffectsToggle />`
   - `<button type="button" class="toggle" title="Return to the lesson's own view" disabled={!cameraFree} onClick={() => setCameraFree(false)}>Recentre view</button>`. It is enabled only after the learner has moved the camera. Pressing it hands the camera back to the authored view.
2. If `calm`: `<p class="auto-note" role="status">Reduced motion is on, because your device asks for it. Things fade from place to place instead of moving, and the view stays still.</p>`. The text says "because your device asks for it" even when reduced motion was forced with `?motion=reduce`.
3. If `autoSwitched`: `<p class="auto-note" role="status">The picture was running slowly, so low-effects mode was switched on. Everything still works the same. You can switch it off above. <button type="button" class="link-button" onClick={dismiss}>OK</button></p>`. There is a single space (`{' '}`) before OK. Pressing OK sets `autoSwitched=false`, which hides the note.

#### 3.8 `EffectsToggle.tsx`

```html
<button type="button" class="toggle" role="switch" aria-checked={low}
        title="Use this if the picture is slow or jerky" onClick={toggleLowEffects}>
  <span class="toggle-box" aria-hidden="true">{low ? '✓' : ''}</span>
  Low-effects mode: {low ? 'on' : 'off'}
</button>
```

The state is shown by a tick box and text, not by colour alone. Fixed strings: `Low-effects mode: on` / `Low-effects mode: off`, title `Use this if the picture is slow or jerky`.

#### 3.9 `settingsStore.ts`: global settings (zustand `create`)

State:
- `effectsMode: 'full' | 'low'`.
- `userChoseEffects: boolean`: true once the learner has used the toggle (or the mode came from `?low=1` or a stored manual choice). After that, the mode is never changed automatically.
- `autoSwitched: boolean`: true if low-effects was switched on automatically. Starts false on every page.
- `cameraFree: boolean`: true once the learner has moved the camera. Starts false.

Actions:
- `toggleLowEffects()`: flips the mode, stores the new mode (`'low'` or `'full'`), and sets `userChoseEffects=true` and `autoSwitched=false`.
- `switchToLowAutomatically()`: does nothing if `userChoseEffects` is set or the mode is already low. Otherwise it stores `'auto-low'` and sets `effectsMode='low'` and `autoSwitched=true`.
- `dismissAutoNotice()`: sets `autoSwitched=false`.
- `setCameraFree(free)`.

Persistence: localStorage key `swarm-visualizer-effects`, with stored values `'low' | 'full' | 'auto-low'`. Reads and writes are wrapped in try/catch. If storage is refused, the mode simply lasts for one page.

`startingMode(query, stored)` returns `{ effectsMode, userChoseEffects }`:
1. If `?low=1`: `{ low, true }`.
2. Else if stored is `'low'` or `'full'`: `{ stored, true }`.
3. Else if stored is `'auto-low'`: `{ low, false }`. A slow machine stays in low on later pages, but auto-switching logic still considers the learner not to have chosen.
4. Else: `{ full, false }`. Unrecognised stored values are ignored.

At module load the store starts from `startingMode(window.location.search, readStored())`, or from `startingMode('', null)` if there is no `window` (tests).

`useEffectsSettings()` returns `effects[effectsMode]`:
- full: bloom, fog, shadows and lit materials all on, maxPixelRatio 2, antialias on.
- low: all off, maxPixelRatio 1, antialias off.

**Acceptance criteria (`settingsStore.test.ts`)**, each starting from `{ effectsMode: 'full', userChoseEffects: false, autoSwitched: false }`:
- `switchToLowAutomatically()` gives `effectsMode: 'low'` and `autoSwitched: true`.
- After the learner toggles twice (back to full), `switchToLowAutomatically()` leaves `effectsMode: 'full'` and `autoSwitched: false`.
- After an automatic switch, the learner's toggle gives `full` and `autoSwitched: false`. A further automatic switch then leaves it at `full`.
- `startingMode('', null)` gives `{ full, false }`.
- `startingMode('?low=1', 'full')` gives `{ low, true }`, so the address wins over storage.
- `startingMode('', 'low')` gives `{ low, true }`. `startingMode('?lesson=2', 'full')` gives `{ full, true }`.
- `startingMode('', 'auto-low')` gives `{ low, false }`.
- `startingMode('', 'banana')` gives `{ full, false }`.

#### 3.10 `frameRate.ts`: automatic low-effects switching

Pure functions:
- `startWatch()` returns `{ age: 0, slowFor: 0, slow: false }`.
- `watchFrame(state, seconds)` uses `timings.lowFps = { below: 20, forSeconds: 3, settle: 2, ignoreAbove: 1 }`:
  1. If `seconds` is not greater than 0 (including NaN), or `seconds > 1` (ignoreAbove), return the state unchanged. A single very long frame, such as returning to a hidden tab, is ignored.
  2. `age += seconds`. While `age <= 2` (settle), return with only the age updated, so slow frames during page start-up are ignored.
  3. If the frame is slower than 1/20 s (fewer than 20 fps), `slowFor += seconds`. Otherwise `slowFor` resets to 0. Only an unbroken slow stretch counts.
  4. `slow = previous slow || slowFor >= 3`. Once true it stays true.

Wiring (in `scene/Stage.tsx`): `FrameRateWatch` is mounted only when `effectsMode === 'full'` and the stage is not `still` (that is, while playing). Each R3F frame, unless `document.hidden`, it feeds `delta` into `watchFrame`. When `slow` becomes true it calls `switchToLowAutomatically()`, which shows the auto note in ViewControls. Because the canvas is keyed by the mode, the canvas is rebuilt in low mode.

**Acceptance criteria (`frameRate.test.ts`):**
- It is not slow at the start, or after 10 s of 60 fps frames.
- With frames at 15 fps (below − 5) for settle + forSeconds + 0.5 s, it is slow.
- With slow frames only for the settle period, it is not slow.
- A smooth stretch, then a slow half-period, then 1 s smooth, then a slow half-period: not slow, because a stutter does not accumulate across a break.
- After a smooth start, a single 30 s frame does not make it slow.

#### 3.11 `useReducedMotion.ts`

- `useReducedMotion()` keeps state from `window.matchMedia('(prefers-reduced-motion: reduce)').matches` and subscribes to its `change` event, so it follows the OS setting live.
- It returns `wantsReducedMotion(window.location.search, system)`: `?motion=reduce` gives true, `?motion=full` gives false, and anything else follows the system.
- Acceptance (`timeline/reducedMotion.test.ts`): `('', false)` gives false; `('', true)` gives true; `('?motion=reduce', false)` gives true; `('?lesson=2&motion=full', true)` gives false.

Effects of `calm` in the UI:
- The stage gets class `calm`, so captions fade without rising.
- The ViewControls note is shown.
- The scene uses `calmScene`, a still camera (`calmPose`), and a frozen state-loop clock (`timings.stillAt`).

#### 3.12 `useCovered.ts`

`useCovered(side, head, dock)` returns `Covered = { left, top, bottom }` in pixels:
- `left` = the right edge of the side column's bounding rectangle, or 0.
- `top` = the bottom edge of the headline band, or 0.
- `bottom` = `window.innerHeight - dock.top`. With no dock, it is 0.
- Values are rounded. The state is updated only when a value changes.
- It is measured in `useLayoutEffect`, then re-measured through a `ResizeObserver` on all three elements and on window `resize`. Both are cleaned up on unmount.

`Stage` uses it to give the camera a view offset, so that the authored view is centred in the uncovered rectangle (right of the side column, between the bottom of the caption band and the top of the dock). The right-hand meter is not counted.

#### 3.13 `Legend.tsx`, `LegendIcon.tsx`, `formText.ts`

`Legend({ forms })` renders nothing when `forms` is empty. Otherwise:

```html
<aside class="panel legend" aria-label="Legend">
  <h2>Legend</h2>
  <ul>
    <li><svg class="legend-icon" .../> <span><strong>{name}</strong><span class="legend-cue">{cue}</span></span></li>
    ...
  </ul>
</aside>
```

- When the full list is taller than the space under the title panel, the legend gets the class `legend-compact`: names only, `--space-xs` between rows, and each cue becomes the row's `title` hint. It measures the full list in a layout effect when the forms change and on window resize.
- The legend grows as the lesson introduces forms. It lists only forms that have appeared by the current time (it shrinks again when scrubbing back), in fixed legend order: harness, agent, working, waiting, done, error, context, delegation, brief, result, summarising, message, handoff, tool, skill, loop, access, memory, conflict, failure, retry, cost.
- Which events introduce which forms (`timeline/forms.ts`):
  - agent_spawned gives agent and context, plus delegation if it has a parent.
  - agent_status_changed gives its status (none for idle).
  - agent_finished gives done, or error if `ok === false`.
  - context_changed gives context and cost.
  - brief_sent gives brief and cost.
  - result_returned gives result and cost, plus summarising if `rawTokens > tokens`.
  - message_sent gives message and cost.
  - handoff gives handoff.
  - tool_call gives tool.
  - memory_write and memory_read give memory.
  - conflict gives memory and conflict.
  - failure gives failure and error.
  - retry gives retry and brief.
  - harness_started gives harness. harness_stopped and harness_folded give nothing.
  - request_received gives brief and cost.
  - answer_sent gives result.
  - skill_loaded gives skill and cost.
  - agent_turn gives loop.
  - tools_granted gives access.

**`FORM_TEXT`, the full table** (name in `<strong>`, cue in muted small text, cue hidden below 1100px width):

| Form id | Name | Cue |
|---|---|---|
| `harness` | Harness | rings over its agents, tools branching off the lower one; the dashed ring under them is the machine the tools act on |
| `agent` | Agent | a glowing sphere |
| `working` | Working | a slow swirl inside |
| `waiting` | Waiting | a thin outline that pulses |
| `done` | Done | a check mark |
| `error` | Error | a jagged flicker and a warning sign |
| `context` | Context window | a ring that fills clockwise |
| `delegation` | Delegation | a line from caller to agent, or parent to subagent |
| `brief` | Brief | a document of instructions |
| `result` | Result | a block sent back; bigger means more |
| `summarising` | Summarising | a big block shrinking |
| `message` | Message | a round packet on an arc |
| `handoff` | Baton | a halo on whoever is in charge |
| `tool` | Tool call | a short beam to an angular shape |
| `skill` | Skill | a card of instructions loaded from the shelf |
| `loop` | Agent loop | one lap: think, act, see what happened |
| `access` | Allowed tools | dashed links up to the tools one agent may use |
| `memory` | Shared memory | a disc below the agents |
| `conflict` | Conflict | two writes clash |
| `failure` | Failure | it breaks into red pieces |
| `retry` | Retry | the same path again, with a counter |
| `cost` | Cost | the token meter in the corner |

The cues have no capital letter at the start and no full stop at the end.

**`LegendIcon({ form })`** renders `<svg class="legend-icon" viewBox="0 0 24 24" aria-hidden="true">` with a flat drawing. All colours are CSS variables. The shared line style is `fill: none`, `strokeWidth: 2`, `strokeLinecap: round`. Abbreviations: AGENT = `var(--c-agent)`, RESULT = `var(--c-result)`, ERROR = `var(--c-error)`, QUIET = `var(--c-memoryRim)`. Exact geometry:

- **skill**: `rect x5 y4 w14 h16 rx2` fill `--c-harness`; path `M8 4v7l2-1.5L12 11V4` fill `--c-background` (a bookmark ribbon notch).
- **loop**: circle at (12,12) r 8.5, line style with stroke width 1.2, stroke `--c-harness`, dasharray `2 2.5`; circle (12,12) r 4 fill AGENT; circle (18,6) r 2.4 fill `--c-white`.
- **access**: circle (12,12) r 9 fill `--c-harness` with fillOpacity 0.25; path `M12 6l5 6-5 6-5-6z` (diamond) fill `--c-white`.
- **harness**: `rect x2.5 y5 w19 h14 rx3.5` with the line style but fill `--c-harness`, fillOpacity 0.12, strokeWidth 1.5, stroke `--c-harness`; circle (12,12) r 3.5 fill AGENT.
- **agent**: circle (12,12) r 7 fill AGENT.
- **working**: circle (12,12) r 8 fill AGENT at opacity 0.45; path `M7 12a5 5 0 0 1 8-4` line style, stroke `--c-white`.
- **waiting**: circle (12,12) r 5 fill AGENT; circle (12,12) r 9.5 line style, strokeWidth 1, stroke AGENT.
- **done**: path `M5 12.5l5 5 9-11` line style, strokeWidth 3, stroke RESULT.
- **error**: path `M12 3 2.5 20h19z` fill ERROR (triangle); path `M12 9v5.5M12 17v.5` line style, stroke `--c-background` (exclamation mark).
- **context**: circle (12,12) r 8.5 line style, strokeWidth 1.5, stroke `--c-ringTrack`; path `M12 3.5a8.5 8.5 0 0 1 0 17` line style, strokeWidth 3, stroke AGENT (half-filled ring on the right).
- **delegation**: path `M6 7l12 10` line style, strokeWidth 1.5, stroke AGENT; circle (6,7) r 4 fill AGENT; circle (18,17) r 2.8 fill AGENT.
- **brief**: path `M6 3h8l4 4v14H6z` fill `--c-brief` (dog-eared page); path `M9 11h6M9 14h6M9 17h6` line style, strokeWidth 1.5, stroke `--c-memory`.
- **result**: `rect x6 y6 w12 h12 rx1.5` fill RESULT, `transform="rotate(12 12 12)"`.
- **summarising**: `rect x2 y6 w11 h11 rx1.5` fill RESULT, opacity 0.5; `rect x16 y9.5 w5 h5 rx1` fill RESULT.
- **message**: path `M3 18Q12 2 21 18` line style, strokeWidth 1.5, dasharray `3 2.5`, stroke `--c-peer`; circle (12,10) r 3.5 fill `--c-peer`.
- **handoff**: ellipse (12,12) rx 9 ry 4.5 line style, stroke `--c-baton`; circle (12,12) r 3 fill AGENT.
- **tool**: path `M3 18l9-6` line style, strokeWidth 1.5, stroke `--c-toolBeam`; path `M17 5l4 5-4 5-4-5z` fill `--c-tool`.
- **memory**: ellipse (12,13) rx 10 ry 5 fill `--c-memory`, stroke QUIET, strokeWidth 1.5; ellipse (12,13) rx 5 ry 2.3 line style, strokeWidth 1, stroke QUIET.
- **conflict**: path `M12 2l2.4 5.6 5.9-1.9-2.6 5.6 4.3 4.4-6.1.5.2 6.1-4.1-4.6-4.1 4.6.2-6.1-6.1-.5 4.3-4.4-2.6-5.6 5.9 1.9z` fill ERROR (a starburst).
- **failure**: four shards: `M4 6l5 1-3 4z` ERROR, `M14 4l5 3-5 2z` RESULT, `M9 13l5 1-3 5z` ERROR, `M17 14l3 4-5 1z` RESULT.
- **retry**: path `M12 5a7 7 0 1 1-6.6 4.7` line style, strokeWidth 2.6, stroke `--c-brief`; path `M12 1.2 7.4 5l4.6 3.8z` fill `--c-brief` (arrowhead).
- **cost**: `rect x3 y5 w18 h14 rx2` line style, strokeWidth 1.5, stroke QUIET; path `M6.5 15.5h6` line style, strokeWidth 2.5, stroke AGENT; path `M6.5 10.5h3` line style, strokeWidth 2.5, stroke `--c-text`.

#### 3.14 `TokenMeter.tsx`

Props: `agents: ReadonlyArray<{ name: string; tokens: number }>`, and `open = false` ("Keep the per-agent breakdown open (used for screenshots)").

- `total` = the sum of tokens. `largest = Math.max(1, ...tokens)`.
- Numbers are formatted with `toLocaleString('en-GB')`, which gives comma thousands separators.

```html
<section class="panel meter[ open]" tabindex="0" aria-label="Token meter">
  <div class="meter-title">Cost: token meter</div>
  <div class="meter-total">{total}<span class="meter-unit">tokens</span></div>
  <div class="meter-hint">Hover to see each agent</div>
  <ul class="meter-rows">
    <li class="meter-row" key={name}>
      <span>{name}</span><span>{tokens}</span>
      <div class="meter-bar"><span style="width:{tokens/largest*100}%"></span></div>
    </li> ...
  </ul>
</section>
```

- The breakdown is hidden until hover or keyboard focus. The meter is focusable (`tabIndex=0`), so `:focus-within` shows the rows. While open, the hint is hidden.
- Bars are relative to the largest agent, not to the total.
- List keys are agent names. UNVERIFIED: the behaviour when two agents share a name (React would warn about duplicate keys). This is not handled in code.
- Fixed strings: `Cost: token meter`, `tokens`, `Hover to see each agent`, aria `Token meter`.

#### 3.15 `Tooltip.tsx` and `tooltipStore.ts`

- `useTooltip` (zustand `create`) holds `tip: (Description & { x, y }) | null`, plus `show(info, x, y)` and `hide()`. "The one tooltip on screen, if any."
- `Tooltip()` renders nothing when `tip` is null. Otherwise it renders `<div class="tooltip" role="status" style={{ left: x, top: y }}><strong>{title}</strong><span>{detail}</span></div>`. It is positioned fixed at the pointer's client coordinates, offset by 12 px through the CSS transform.
- Writers: `scene/Hover.tsx` wraps scene groups. `onPointerOver`, `onPointerMove` and `onClick` call `show` with the native `clientX/Y`, and `stopPropagation` so only the nearest element answers. `onPointerOut` calls `hide`. Tap (click) works on touch devices. `Stage`'s `onPointerMissed` also calls `hide`.

#### 3.16 `describe.ts`: tooltip wording (pure)

`Description = { title: string; detail: string }`.

- `describeAgent(a)`:
  - title: `"<name> (the orchestrator)"` if `a.orchestrator` and the name is not literally `orchestrator`, else `<name>`.
  - detail: `"<Status>. Context: <round(contextUsed)> of <round(contextBudget)> tokens<level>.<retried>"`, where:
    - Status is one of `Idle`, `Working`, `Waiting`, `Done`, `Error`.
    - level is `''`, ` (nearly full)` or ` (overflowed)`, from `ringLevel(a.fill)` (scene section; the nearly-full threshold is `sizes.ring.warnAt` = 0.8).
    - retried is ` Retried 1 time.` or ` Retried <n> times.` when `retries > 0`.
- `describePacket(p, nameOf)`:
  - Titles by kind:
    - brief: `Brief`, or `Brief (retry <n>)` when `retry > 0`
    - result: `Result`, or `Result, being summarised`
    - message: `Message between peers`
    - memory_write: `Memory write`
    - memory_read: `Memory read`
    - skill: `Skill`
  - detail: `"From <from> to <to>."`, followed by `" <n> tokens."` when `tokens > 0`. The memory endpoint id (`MEMORY`) is named `shared memory`. Other ids go through `nameOf`.
- `describeMemory(m)`: title `Shared memory`. The detail is `Nothing stored yet.` when empty. Otherwise it is `1 thing stored.` or `<n> things stored.`, followed by ` 1 was damaged by a conflict.` or ` <n> were damaged by a conflict.` when some entries are conflicted.
- `describeHarness(label)`: `{ title: 'Harness', detail: 'The program that runs these agents: <label>.' }`.
- `describeBaton(holder)`: `{ 'Baton', '<holder> is in charge now.' }`.
- `describeToolCall(agent, tool)`: `{ 'Tool call', '<agent> is using the tool "<tool>".' }` (straight double quotes).
- `describeTether(parent, child)`: `{ 'Delegation', '<parent> started <child> and can send it briefs.' }`.
- `describeEffect('failure')`: `{ 'Failure', 'The result broke before it arrived.' }`. `describeEffect('conflict')`: `{ 'Conflict', 'Two agents wrote to the same place at the same time.' }`.

**Acceptance criteria (`describe.test.ts`, against the `everyEvent` script):**
- Agent w1 at t=5.2 gives `{ title: 'worker-1', detail: 'Working. Context: 400 of 500 tokens (nearly full).' }`.
- w1 at t=1.6 gives detail `Idle. Context: 0 of 500 tokens.`. With contextUsed 650 and fill 1.3, the detail contains `650 of 500 tokens (overflowed)`.
- The orchestrator renamed to `lead` gives title `lead (the orchestrator)`. When it is named `orchestrator` the title is just `orchestrator`. w2 at t=15 has a detail containing `Retried 1 time.`.
- The first packet:
  - at 2.8 gives `{ 'Brief', 'From orchestrator to worker-1. 100 tokens.' }`
  - at 6.6 gives title `Result, being summarised`
  - at 13.3 gives `{ 'Brief (retry 1)', 'From orchestrator to worker-2. 60 tokens.' }`
  - at 15.2 gives `{ 'Memory write', 'From worker-2 to shared memory.' }` (no tokens)
  - at 16.6 gives `{ 'Memory read', 'From shared memory to orchestrator. 20 tokens.' }`
  - at 21.7 gives `{ 'Message between peers', 'From peer-a to peer-b. 30 tokens.' }`
- Memory at t=15 gives `Nothing stored yet.`. At t=19 it gives `1 thing stored. 1 was damaged by a conflict.`. `describeBaton('peer-a')` gives `{ 'Baton', 'peer-a is in charge now.' }`. `describeToolCall('worker-1','search')` gives `{ 'Tool call', 'worker-1 is using the tool "search".' }`.

#### 3.17 `LandingPage.tsx`

Props: `lessons: readonly LessonScript[]`. It needs no WebGL.

```html
<main class="landing">
  <header class="landing-head">
    <h1>Subagents and agent swarms</h1>
    <p>Short animated lessons about how AI agents hand work to each other. Each lesson teaches one idea and takes a minute or two. Start with lesson 0, which explains how to read the pictures.</p>
  </header>
  <section aria-labelledby="lessons-heading">
    <h2 id="lessons-heading">Lessons</h2>
    <ol class="cards">
      <li><a class="panel card" href="?lesson={id}">
            <LessonThumbnail script={lesson}/>
            <span class="card-label">{label} · {Math.round(duration)} seconds</span>
            <span class="card-name">{name}</span>
            <span class="card-principle">{principle}</span>
      </a></li> ...
    </ol>
  </section>
  <section aria-labelledby="runs-heading">
    <h2 id="runs-heading">My runs</h2>
    <RunsList/>
  </section>
</main>
```

- `splitTitle(title)` splits on the first `': '`. "Lesson 3: Context isolation" gives label `Lesson 3` and name `Context isolation`. The rest is rejoined with `': '`. A title with no `': '` gives an empty label and the whole title as the name. In that case the card label reads ` · 95 seconds` with a leading space and separator. The introduction, "Introduction: Harness, orchestrator and subagent", gives label `Introduction`.
- The separator is a middle dot ` · `. The headings render uppercase through CSS but are written "Lessons" and "My runs".
- `RunsList` (live section) fetches `api/runs` (relative URL). It has three states:
  - If the fetch fails or the response is not an array (no lab kit), the text is: `Nothing here yet. When you do the labs in your terminal, each run you make will appear here, drawn with the same pictures as the lessons.`
  - If the lab kit is present, it shows a `.toggle` link `Watch your current run live` to `?run=current`, then the text `This always shows the run you started last, so you can leave it open while you work.` After that:
    - with no runs: `No runs yet. In your terminal, start one with <code>swarm new my-run</code>, or try the sample that came with the lab kit.`
    - otherwise an `<ol class="runs">` of `<a class="panel run" href="?run=<name>">` cards, newest first, each showing `.card-name` (the run name) and `.card-label` `<n> event(s) · <date, medium date + short time, browser locale>`, with ` · current` added for the current run.

#### 3.18 `LessonThumbnail.tsx` and `thumbnail.ts`

`LessonThumbnail({ script })` draws a decorative `<svg class="thumb" viewBox="0 0 160 100" aria-hidden="true">` using `sizes.thumbnail = { width: 160, height: 100, agent: 6, orchestrator: 10, pad: 6, maxScale: 13, memoryHeight: 10 }`. In drawing order:
1. If the lesson uses memory: `<ellipse class="thumb-memory" cx=80 cy=90 rx=53.33 ry=5>`. That is cx = width/2, cy = height − memoryHeight, rx = width/3, ry = memoryHeight/2.
2. One `<line class="thumb-line">` per parent-to-child spawn.
3. One `<circle class="thumb-dot">` per agent.

`thumbnailOf(script, box)` returns `{ dots, lines, memory }`:
- It uses each layout agent's position x and z (y is ignored).
- `mid` = the centre of the min/max range on each axis. `span` = max − min on each axis.
- `room = pad + orchestrator` (16 px).
- For each axis, `fit(span, size)` is `Infinity` if the span is 0, else `(size − 2·room) / span`. The scale is `min(fitX(width), fitZ(height), maxScale = 13)`.
- A dot sits at `x = w/2 + (x − midX)·scale` and `y = h/2 + (z − midZ)·scale`, so further back (negative z) is higher. Its radius is 10 for the orchestrator and 6 otherwise. Each dot also records `orchestrator: boolean`.
- Lines: for each `agent_spawned` event with a `parent`, a line from the parent's dot to the child's dot, if both exist.
- `memory` is true if `layout.memory === true` or any event is a `memory_write`, `memory_read` or `conflict`.

**Acceptance criteria (`thumbnail.test.ts`, box 160×100):**
- For every lesson: one dot per layout agent, one line per `agent_spawned` with a parent, and every dot (including its radius) inside the box.
- In `why-subagents`: `solo.x < lead.x` and `lead.y < r2.y`. Layout is preserved: left stays left, back stays above front.
- In `fan-out-fan-in`: the `lead` radius is larger than the `w1` radius. In `peer-swarms` (no orchestrator) all radii are equal.
- `shared-memory` has `memory = true`. `the-brief` has `memory = false`.
- In `peer-swarms` (a single row) every dot's y ≈ 50, the vertical centre.

#### 3.19 `LessonPicker.tsx`

Props: `lessons`, `current: string` (id).

```html
<label class="picker">
  <span class="picker-row">Lesson <a class="quiet-link" href="?">All lessons</a></span>
  <select value={current} onChange → window.location.assign('?lesson=' + value)>
    <option value={id}>{title}</option> ...
  </select>
</label>
```

Choosing an option navigates with a full page load. The visible text "Lesson" acts as the label of the select, because it is wrapped in a `<label>`. Fixed strings: `Lesson`, `All lessons`.

#### 3.20 `NoWebGL.tsx`

- `webglAvailable()` returns true if `document.createElement('canvas').getContext('webgl2') !== null`. Any exception counts as false. Only WebGL 2 counts. WebGL 1 is treated as unavailable.
- `NoWebGL()` renders:

```html
<div class="message" role="alert">
  <div>
    <strong>This browser cannot show the 3D picture.</strong>
    <p>The picture needs a browser feature called WebGL 2, which is switched off or missing here. Try a recent version of Firefox, Chrome or Edge. If you are in a remote desktop session, try opening this page in the browser on your own computer instead.</p>
  </div>
</div>
```

It is shown for any non-landing route when WebGL 2 is unavailable.

#### 3.21 `StyleTilePage.tsx` (`?view=tile`)

"The style tile from milestone 1: every visual form at once, labelled."
- A module-level `meterOpen` is true when `?meter=open`.
- `calm = useReducedMotion()`. A constant `STILL = { current: timings.stillAt }` is used as the SceneClock value when calm. Otherwise the SceneClock is `null`. RESOLVED: with a `null` clock, `useSceneTime()` returns its fallback, so the state loops (swirl, pulse, flicker) run on the real render clock. That is what the style tile wants.
- Render:

```html
<div class="stage">                                  <!-- note: no 'calm' class here -->
  <Stage>  (default pose, nothing covered, not still)
    <SceneClock.Provider value={calm ? STILL : null}><StyleTile/></SceneClock.Provider>
    <LabelProjector labels={tileLabels} obstacles={tileObstacles} overlay={overlay}/>
  </Stage>
  <LabelOverlay labels={tileLabels} ref={overlay}/>
  <header class="panel title-panel title-alone">
    <h1>Style tile: every visual form</h1>
    <p>Drag to look around. Scroll to zoom.</p>
    <EffectsToggle/>
    <a class="quiet-link" href="?">Back to the lesson</a>
  </header>
  <TokenMeter agents={tile.tokens} open={meterOpen}/>
</div>
```

- There is no transport, legend, caption or Recentre button. The camera is free once moved, and there is no way to recentre on this page.
- The "Back to the lesson" link points to `?`, which is now the landing page, not a lesson. This is recorded as it is in the code.
- `StyleTile`, `tile`, `tileLabels` and `tileObstacles` belong to the scene section.

### 4. Accessibility summary

- Live regions:
  - CaptionPanel, TakeawayCard and the run "Waiting" card have `aria-live="polite"`.
  - The ViewControls notes, the run status line and the Tooltip have `role="status"`.
  - NoWebGL has `role="alert"`.
- Landmarks and labels:
  - The landing page uses `<main>`, `<header>`, and sections labelled by their `h2` ids (`lessons-heading`, `runs-heading`).
  - The legend is `<aside aria-label="Legend">`.
  - The meter is a `<section aria-label="Token meter">` with `tabIndex=0`, so keyboard users can open the breakdown.
  - The transport is `role="group" aria-label="Lesson controls"`. The scrubber has `aria-label="Position in the lesson"`. The step dots are an `<ol aria-label="steps|Events">` of buttons, each with `aria-label="Go to <noun> <n>"`, and the current one has `aria-current="step"`.
- The effects toggle is `role="switch"` with `aria-checked`, and its tick box is `aria-hidden`.
- All decorative SVGs (legend icons, thumbnails, leader lines, retry icon) are `aria-hidden="true"`.
- Focus: `.toggle`, `.dot`, `.card`, `.run` and `.quiet-link` all have `:focus-visible` styles. The outline is replaced by a border or colour change.
- Colour is never the only cue: tick-box text on the toggle, dot size and ring for the current step, "Pause"/"Play" text, and legend icons with names.
- Reduced motion is honoured through the OS setting and can be overridden with `?motion=`.
- Keyboard: Space, Left and Right as in §3.6. Tab moves through all buttons, links, selects, the scrubber and the meter in DOM order: side column (picker, effects, recentre, OK), meter, headline (takeaway buttons), then dock (scrubber, Previous, Play, Next, dots, Speed, Restart).

### 5. Consolidated fixed UI strings

- Document title: `Subagents and swarms`
- Landing:
  - `Subagents and agent swarms`
  - `Short animated lessons about how AI agents hand work to each other. Each lesson teaches one idea and takes a minute or two. Start with lesson 0, which explains how to read the pictures.`
  - `Lessons`
  - `My runs`
  - `<label> · <n> seconds`
- Runs list:
  - `Nothing here yet. When you do the labs in your terminal, each run you make will appear here, drawn with the same pictures as the lessons.`
  - `Watch your current run live`
  - `This always shows the run you started last, so you can leave it open while you work.`
  - `No runs yet. In your terminal, start one with swarm new my-run, or try the sample that came with the lab kit.` (with `swarm new my-run` in `<code>`)
  - `<n> event|events · <date>[ · current]`
- No WebGL:
  - `This browser cannot show the 3D picture.`
  - `The picture needs a browser feature called WebGL 2, which is switched off or missing here. Try a recent version of Firefox, Chrome or Edge. If you are in a remote desktop session, try opening this page in the browser on your own computer instead.`
- Picker: `Lesson`, `All lessons`
- View controls:
  - `Low-effects mode: on|off` (title `Use this if the picture is slow or jerky`)
  - `Recentre view` (title `Return to the lesson's own view`)
  - `Reduced motion is on, because your device asks for it. Things fade from place to place instead of moving, and the view stays still.`
  - `The picture was running slowly, so low-effects mode was switched on. Everything still works the same. You can switch it off above.` followed by `OK`
- Caption: `Step <n> of <m>` / `Event <n> of <m>`, and `What to notice:`
- Takeaway: `Takeaway`, `Next, in your terminal:`, `Watch again`, `Next: <title>`, `Back to all lessons`
- Transport:
  - Buttons: `Previous`, `Play`, `Pause`, `Play again`, `Next`, `Speed`, `0.5×`, `1×`, `1.5×`, `2×`, `Restart`
  - Titles: `Left arrow key`, `Space bar`, `Right arrow key`
  - Dot title `<noun> <n>`, dot aria `Go to <noun> <n>`, list aria `<noun>s`, and `<noun> <n> of <m>` when there are more than 12 steps
  - Aria labels: `Lesson controls`, `Position in the lesson`
- Meter: `Cost: token meter`, `tokens`, `Hover to see each agent`, aria `Token meter`
- Legend: `Legend` (heading and aria), plus the names and cues in §3.13
- Tooltips: see §3.16
- Style tile: `Style tile: every visual form`, `Drag to look around. Scroll to zoom.`, `Back to the lesson`
- Lab run:
  - `Your current run` / `Run: <name>`
  - `This is your own run, drawn from what your scripts recorded. In the labs, one token is one word.`
  - The status lines in §3.1
  - `<n> line(s) in the run file could not be drawn and were left out.`
  - `All lessons and runs`
  - `Waiting`
  - `Waiting for the first event. Run your lab script in the terminal and it will appear here.`

### 6. Items marked UNVERIFIED in this section

1. Whether the exact dependency versions in `package.json` are all published and compatible on the target system (§1.4).
2. Token meter behaviour when two agents share a display name (duplicate React keys) (§3.14).
3. (Resolved) A `null` `SceneClock` makes the state loops run on the real render clock (§3.21).

## 5. Lesson scripts

This section specifies every lesson script in `visualizer/src/lessons/` exactly: the shared data shape, the camera helper, the lesson order and address lookup, then each lesson's metadata, layout, events, steps and verbatim text, and finally the test rules every lesson must satisfy. All strings in this section (titles, principles, takeaways, lab text, captions, notices, tags, on-screen request/answer texts, names, labels) are copied verbatim from the source and must be reproduced character for character, including straight apostrophes (`'`) and straight double quotes (`"`).

### Files in this area

| File | What it holds |
|---|---|
| `types.ts` | The `LessonScript`, `Layout`, `AgentLayout`, `HarnessLayout`, `ShelfItem`, `TimelineEvent`, `Step` types (plain JSON-able data). |
| `views.ts` | `view(x, z, distance, lift = 0)` camera helper and the `STACK_LIFT` constant. |
| `find.ts` | `lessonNumber`, `findLesson`, `lessonAfter`. |
| `index.ts` | `lessons`: the ordered array of the 11 lessons. |
| `lesson0.ts`, `intro.ts`, `lesson1.ts` … `lesson9.ts` | One exported `LessonScript` each: `lesson0`, `intro`, `lesson1` … `lesson9`. |
| `everyEvent.ts` | `everyEvent`: a test script (not a lesson, not in `lessons`). |
| `lessons.test.ts`, `find.test.ts` | The acceptance rules (listed at the end of this section). |

### Shared structure

#### LessonScript fields

A lesson script is a layout plus a list of timed events plus a list of captioned steps. Everything is plain data.

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Stable id, also usable in the address (`?lesson=<id>`). |
| `title` | string | Shown title. Numbered lessons start with `Lesson N: ` (this prefix is how `?lesson=N` finds them). |
| `principle` | string | "The one principle, in one sentence." |
| `layout` | `Layout` | Agents, optional harnesses and layout flags (below). |
| `events` | `TimelineEvent[]` | Timed events. Order as written matters only for tie-breaking (events with equal `t` are applied in written order) and for numbering in validator messages ("Event N", 1-based in written order). |
| `steps` | `Step[]` | Captioned steps, in play order. |
| `duration` | number | Total length in seconds. |
| `takeaway` | string | One sentence shown at the end. |
| `lab` | string, optional | "Lab folder this lesson points to, if any." Text shown as the lab pointer. |

`Layout`:

| Field | Meaning |
|---|---|
| `agents: AgentLayout[]` | Every agent that can appear. |
| `harnesses?: HarnessLayout[]` | Programs that run agents; each appears only when a `harness_started` event says so. Lessons only. |
| `memoryDrop?: number` | How far below the centre the shared-memory disc sits, if not the usual distance. |
| `actionLaps?: boolean` | Draw one lap of the agent loop before each thing an agent does, without the script writing `agent_turn` events. |
| `memory?: boolean` | Show the shared-memory disc from the start; otherwise it appears on first use. (No lesson sets this.) |

`AgentLayout`: `id`, `name` (the on-screen name tag), `position: [x, y, z]` (y is always 0 in lessons; x/z are floor coordinates), `orchestrator?: boolean` (drawn larger), `contextBudget: number` (tokens the context window holds), `tools?: string[]` (the shelf items of its harness this agent may use; missing means all of them).

`HarnessLayout`: `id`; `label` ("what the program is, in a few words"); `around: string[]` (agent ids it runs; the frame is drawn round them unless `extent` is given); `shelf?: {name, kind: 'tool' | 'skill'}[]` (tools/skills along the back of the frame); `ports?: boolean` (show the "requests in" / "answers out" ports at the caller's end); `caller?: {kind: 'person' | 'schedule', name}` (stands beside the ports); `machine?: string` (dashed ring under the agents that tools reach down to); `extent?: {min: [x, z], max: [x, z]}` (frame corners on the floor when larger than the agents need).

`Step`: `id`; `at` (start time, s); `caption` ("one or two plain sentences"); `camera?: {position: Vec3, target: Vec3}`; `highlight?: string[]` (agent ids this step is about; everything else dimmed; empty/missing = nothing dimmed); `hide?: string[]` (agent ids that fade out of sight during this step, with any harness that runs only them); `notice?: string` (optional "what to notice" callout); `tags?: {agent, text}[]` (short tags pinned to agents while this step shows). A step runs from its `at` to the next step's `at` (the last step runs to `duration`).

#### Event types and default durations

Every event has `t` (start, seconds from script start). Travelling events may have `duration` (seconds); when omitted the default below applies (from `theme/timings.ts`, `timings.travel`). Events not in the default table are instantaneous (duration 0). A `handoff` with no `from` (the first baton) has duration 0: it simply appears.

| type | fields | default duration |
|---|---|---|
| `agent_spawned` | `agent`, `parent?` | instant |
| `agent_status_changed` | `agent`, `status: 'idle' \| 'working' \| 'waiting'` | instant |
| `brief_sent` | `from`, `to`, `tokens` | 1.6 |
| `result_returned` | `from`, `to`, `tokens`, `rawTokens?` (size before summarising) | 1.6 |
| `message_sent` | `from`, `to`, `tokens` | 1.4 |
| `handoff` | `from?`, `to` | 1.2 (0 when `from` is omitted) |
| `tool_call` | `agent`, `tool`, `tokens?` (tokens the tool's answer adds to the agent's context) | 1.0 |
| `context_changed` | `agent`, `delta` (tokens added, or removed if negative) | instant |
| `memory_write` | `agent`, `key` | 1.2 |
| `memory_read` | `agent`, `key`, `tokens?` | 1.2 |
| `conflict` | `agents: [a, b]`, `key` | 1.4 |
| `failure` | `agent` | 1.2 |
| `retry` | `agent`, `attempt`, `tokens?` | 1.6 |
| `agent_finished` | `agent`, `ok?` (`false` = finished in error) | instant |
| `harness_started` / `harness_stopped` | `harness` | instant |
| `harness_folded` | `harness` (frame and stations fade; agents stay) | instant |
| `request_received` | `harness`, `agent`, `tokens`, `text?` (typed onto the harness screen) | 1.8 |
| `answer_sent` | `harness`, `agent`, `tokens`, `text?` (streamed onto the harness screen) | 1.8 |
| `skill_loaded` | `agent`, `skill`, `tokens` | 1.6 |
| `agent_turn` | `agent` (one lap of the loop: think, act, see) | 4 |
| `tools_granted` | `agent` (its allowed shelf items light up, others stay dim) | 3.5 |

In the per-lesson event tables below, the "duration" column gives the explicit `duration` written in the source; "(default X)" means the source omits `duration` and the default X applies; "—" means the event is instantaneous. Fields are shown as `key=value` with strings quoted; reproduce only the fields shown (do not add a `duration` field where the source has none).

#### The `view()` camera helper and its constants

```ts
/** How high the camera sits for each unit of distance. One slope for every lesson, so the angle never changes. */
const SLOPE = 0.52;
/** Agents are looked at slightly above their centres, which leaves room for name tags below. */
const LOOK_HEIGHT = 0.5;

export function view(x: number, z: number, distance: number, lift = 0): { position: Vec3; target: Vec3 } {
  const y = LOOK_HEIGHT + lift;
  return { position: [x, y + SLOPE * distance, z + distance], target: [x, y, z] };
}

/** How much higher the introductions look, so a harness's stacked layers stay in view. The angle is unchanged. */
export const STACK_LIFT = 2.6;
```

So a view aimed at floor point (x, z) from `distance` away sits at `[x, 0.5 + lift + 0.52·distance, z + distance]` looking at `[x, 0.5 + lift, z]`: always from +z, always the same pitch. Each lesson defines a few named views at the top of its file (e.g. `const close = view(0, 0, 7.5)`) and assigns one to every step's `camera`. In the step listings below, each camera is given as the named constant, its `view(...)` call, and the resulting position/target (rounded to 4 decimals; the source computes them with ordinary floating-point arithmetic). Only the introduction uses `STACK_LIFT` (as `STACK_LIFT - 0.5` = 2.1 for its two wide views).

#### Lesson order (`index.ts`)

```ts
export const lessons: readonly LessonScript[] = [lesson0, intro, lesson1, lesson2, lesson3, lesson4, lesson5, lesson6, lesson7, lesson8, lesson9];
```

Comment in source: "Every lesson, in the order learners take them. The introduction has no number, so lessons 1 to 9 keep the numbers their labs use."

| Index | Export | id | title |
|---|---|---|---|
| 0 | `lesson0` | `reading-the-picture` | Lesson 0: Reading the picture |
| 1 | `intro` | `orchestrators-and-subagents` | Introduction: Harness, orchestrator and subagent |
| 2 | `lesson1` | `why-subagents` | Lesson 1: Why subagents |
| 3 | `lesson2` | `the-brief` | Lesson 2: The brief |
| 4 | `lesson3` | `context-isolation` | Lesson 3: Context isolation |
| 5 | `lesson4` | `fan-out-fan-in` | Lesson 4: Fan-out and fan-in |
| 6 | `lesson5` | `pipeline-vs-orchestrator` | Lesson 5: Pipeline or orchestrator |
| 7 | `lesson6` | `peer-swarms` | Lesson 6: Peer swarms and handoffs |
| 8 | `lesson7` | `shared-memory` | Lesson 7: Shared memory |
| 9 | `lesson8` | `failure-and-verification` | Lesson 8: Failure and verification |
| 10 | `lesson9` | `cost` | Lesson 9: Cost, and when not to |

`everyEvent` is not in this array.

#### Finding a lesson (`find.ts`) and `?lesson=N`

```ts
/** A lesson's number, from its title ("Lesson 2: ..."), or undefined for one without a number. */
export function lessonNumber(lesson: LessonScript): number | undefined {
  const match = /^Lesson (\d+): /.exec(lesson.title);
  return match ? Number(match[1]) : undefined;
}

/**
 * The lesson an address asks for: by id ("the-brief") or by the number in its
 * title ("2" is Lesson 2, wherever it sits in the list). Anything else, or
 * nothing, gives the first lesson.
 */
export function findLesson(lessons: readonly LessonScript[], asked: string | null): LessonScript {
  const byId = lessons.find((l) => l.id === asked);
  if (byId) return byId;
  const n = asked === null || asked.trim() === '' ? NaN : Number(asked);
  return (Number.isInteger(n) ? lessons.find((l) => lessonNumber(l) === n) : undefined) ?? lessons[0];
}

/** The lesson after this one, if there is one. */
export function lessonAfter(lessons: readonly LessonScript[], id: string): LessonScript | undefined {
  const i = lessons.findIndex((l) => l.id === id);
  return i < 0 ? undefined : lessons[i + 1];
}
```

Behaviour: the `?lesson=` value is first matched against ids exactly; otherwise, if it parses (via JavaScript `Number`) to an integer, it matches the lesson whose title begins `Lesson <that integer>: `, independent of array position (so `?lesson=1` is `why-subagents`, at index 2, because the Introduction has no number). Null, empty, whitespace, non-numbers, non-integers (`1.5`), and integers with no matching title (`99`, `-1`) all fall back to `lessons[0]` (`reading-the-picture`). `lessonAfter` returns the next array element (so after Lesson 0 comes the Introduction, after the Introduction comes Lesson 1), `undefined` after the last lesson or for an unknown id.

Address use (from `App.tsx`, outside this area, for context): the app reads `lesson` from the query string, calls `findLesson(lessons, asked)` and `lessonAfter(lessons, lesson.id)` for the "next" link; `?view=events` plays the `everyEvent` script.

---

### Lesson 0: Reading the picture

Teaching point: every visual form has one fixed meaning: sphere = agent, swirl = working, ring = context window, line = delegation, packets = brief out / result back, check mark = done, meter = token cost.

| Field | Value |
|---|---|
| id | `reading-the-picture` |
| title | Lesson 0: Reading the picture |
| principle | Every shape and movement in these lessons has one fixed meaning. |
| takeaway | Spheres are agents, rings are their context windows, and the packets on the lines are briefs going out and results coming back. |
| duration | 81.5 s |
| lab | — (no lab field) |
| layout.actionLaps | — (not set; falsy) |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 7 steps, 14 events |

Forms introduced (legend forms that appear across the events): agent, working, waiting, done, context, delegation, brief, result, cost.

#### Layout

No harnesses.

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `lead` | main agent | [0, 0, 0] | true | 1000 | — |
| `helper` | subagent | [3.8, 0, 2] | — | 500 | — |

#### Events

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="lead" | — |
| 2 | 10.5 | agent_status_changed | agent="lead", status="working" | — |
| 3 | 20 | context_changed | agent="lead", delta=200 | — |
| 4 | 24 | context_changed | agent="lead", delta=250 | — |
| 5 | 35.5 | agent_spawned | agent="helper", parent="lead" | — |
| 6 | 39 | agent_status_changed | agent="lead", status="waiting" | — |
| 7 | 50 | brief_sent | from="lead", to="helper", tokens=60 | 3 |
| 8 | 53.2 | agent_status_changed | agent="helper", status="working" | — |
| 9 | 55 | context_changed | agent="helper", delta=150 | — |
| 10 | 60.5 | result_returned | from="helper", to="lead", tokens=50 | 3 |
| 11 | 64 | agent_finished | agent="helper" | — |
| 12 | 64.5 | agent_status_changed | agent="lead", status="working" | — |
| 13 | 70.5 | context_changed | agent="lead", delta=100 | — |
| 14 | 74 | agent_finished | agent="lead" | — |

#### Steps

Named views: `close = view(0, 0, 7.5)`, `pair = view(1.9, 1, 9.5)`.

**Step 1: `agent` (at 0 s, runs to 9 s)**

- Caption: Each sphere is an agent: a program that can read, decide and act on its own. This one is idle, so it is dim and still.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `close` = `view(0, 0, 7.5)` → position [0, 4.4, 7.5], target [0, 0.5, 0]

**Step 2: `working` (at 9 s, runs to 18 s)**

- Caption: Now the agent is working. A slow swirl inside a sphere always means working.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `close` = `view(0, 0, 7.5)` → position [0, 4.4, 7.5], target [0, 0.5, 0]

**Step 3: `context` (at 18 s, runs to 34 s)**

- Caption: The ring is the agent's context window: everything it can keep in mind at once. It fills clockwise as the agent reads and writes.
- Notice: The small mark means "nearly full". Size is in tokens: a token is a piece of text, usually a little shorter than a word.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `close` = `view(0, 0, 7.5)` → position [0, 4.4, 7.5], target [0, 0.5, 0]

**Step 4: `delegation` (at 34 s, runs to 48 s)**

- Caption: The agent starts a helper, called a subagent, and a line joins them. The agent that hands out the work is called the orchestrator, and it is drawn larger.
- Notice: The orchestrator gets a thin outline that pulses. That means it is waiting.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `pair` = `view(1.9, 1, 9.5)` → position [1.9, 5.44, 10.5], target [1.9, 0.5, 1]

**Step 5: `brief` (at 48 s, runs to 59 s)**

- Caption: The orchestrator sends a brief along the line. A brief is a short document that tells the subagent what to do.
- Notice: The subagent's ring starts to fill when the brief arrives.
- Highlight: `lead`, `helper`
- Tags: — (none)
- Camera: `pair` = `view(1.9, 1, 9.5)` → position [1.9, 5.44, 10.5], target [1.9, 0.5, 1]

**Step 6: `result` (at 59 s, runs to 69 s)**

- Caption: The subagent sends its result back along the line. The check mark means the subagent is done.
- Notice: A bigger block would mean a longer result.
- Highlight: `lead`, `helper`
- Tags: — (none)
- Camera: `pair` = `view(1.9, 1, 9.5)` → position [1.9, 5.44, 10.5], target [1.9, 0.5, 1]

**Step 7: `cost` (at 69 s, runs to 81.5 s)**

- Caption: The meter in the corner counts every token that every agent has used. Tokens are what you pay for, so that total is the cost of the work.
- Notice: Point at the meter to see each agent's share.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `pair` = `view(1.9, 1, 9.5)` → position [1.9, 5.44, 10.5], target [1.9, 0.5, 1]

---

### Introduction: Harness, orchestrator and subagent

Teaching point: a subagent runs the same agent loop as its orchestrator, in the same harness, and the orchestrator is its caller (brief = request, result = answer), with the same tools or fewer and a context window of its own.

Source doc comment: "The introduction, between lesson 0 and lesson 1. Learners already know the agent loop and the harness, so this maps those ideas onto orchestrators and subagents: a subagent runs the same loop in the same harness, its caller is the orchestrator, its request is the brief and its answer is the result, and it uses the same tools (or fewer) with a context window of its own."

| Field | Value |
|---|---|
| id | `orchestrators-and-subagents` |
| title | Introduction: Harness, orchestrator and subagent |
| principle | A subagent runs the same agent loop as its orchestrator, in the same harness, with the orchestrator as its caller. |
| takeaway | To a subagent, its orchestrator is the caller: the brief is its request and its result is its answer, and it uses the harness's tools with a context window of its own. |
| duration | 120 s |
| lab | — (no lab field) |
| layout.actionLaps | — (not set; falsy) |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 10 steps, 59 events |

Forms introduced: harness, agent, working, waiting, done, context, delegation, brief, result, tool, skill, loop, access, cost. (New relative to the core picture: harness, tool, skill, loop, access.)

#### Layout

Two harnesses: `assistant` on the left (run by a person) and `program` on the right (started by a nightly schedule).

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `main` | main agent | [-5.7, 0, 1.6] | true | 1000 | — |
| `searcher` | searcher | [-3.1, 0, 3.8] | — | 500 | "read file" |
| `tester` | tester | [-8.3, 0, 3.8] | — | 500 | "read file", "run tests" |
| `lead` | orchestrator | [8.7, 0, 1.6] | true | 1000 | — |
| `w1` | worker-1 | [6.1, 0, 3.8] | — | 500 | "read file" |
| `w2` | worker-2 | [11.3, 0, 3.8] | — | 500 | "read file" |

Harnesses:

| id | label | around | shelf (name: kind, in order) | ports | caller | machine | extent |
|---|---|---|---|---|---|---|---|
| `assistant` | "a coding assistant" | `main`, `searcher`, `tester` | "read file": tool; "run tests": tool; "start subagent": tool; "code review": skill | true | kind "person", name "person" | "this computer: files and shell" | min [-11.2, -2.8], max [-0.4, 6] |
| `program` | "your own program" | `lead`, `w1`, `w2` | "read file": tool; "start subagent": tool | true | kind "schedule", name "nightly schedule" | "the server it runs on" | min [3.4, -2.8], max [14.2, 6] |

Note: `searcher` may use only "read file"; `tester` may use "read file" and "run tests"; `main` and `lead` have no `tools` list, so they may use their whole shelf.

#### Events

The source groups the events with these comments (in order): "The stack they know: a person's request" (events 1–3); "The loop: think, call a tool, the result comes back into its context" (4–6); "Start subagent is a tool, and here it is called twice" (7–10); "The orchestrator is each subagent's caller: its brief is the request" (11–13); "Each runs its own loop, at the same time, with the same tools or fewer" (14–25); "Each result is that subagent's answer, and goes to its caller" (26–29); "The orchestrator answers the person" (30–33); "The same mapping in a program a schedule starts" (34–50); "Done: the program answers and stops" (51–58); "Folded: every sphere stands for this stack" (59).

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | harness_started | harness="assistant" | — |
| 2 | 2 | agent_spawned | agent="main" | — |
| 3 | 3.5 | request_received | harness="assistant", agent="main", tokens=60, text="Why are the login tests failing?" | 2.2 |
| 4 | 11.5 | agent_status_changed | agent="main", status="working" | — |
| 5 | 12.5 | agent_turn | agent="main" | 7 |
| 6 | 14 | tool_call | agent="main", tool="read file", tokens=120 | 3.2 |
| 7 | 24.5 | agent_turn | agent="main" | 6 |
| 8 | 25.5 | tool_call | agent="main", tool="start subagent" | 3 |
| 9 | 28.5 | agent_spawned | agent="searcher", parent="main" | — |
| 10 | 29 | agent_spawned | agent="tester", parent="main" | — |
| 11 | 32 | agent_status_changed | agent="main", status="waiting" | — |
| 12 | 33 | brief_sent | from="main", to="searcher", tokens=40 | 2.4 |
| 13 | 33.5 | brief_sent | from="main", to="tester", tokens=40 | 2.4 |
| 14 | 41.5 | tools_granted | agent="searcher" | 4 |
| 15 | 42 | tools_granted | agent="tester" | 4 |
| 16 | 42.5 | agent_status_changed | agent="searcher", status="working" | — |
| 17 | 42.5 | agent_status_changed | agent="tester", status="working" | — |
| 18 | 43.5 | agent_turn | agent="searcher" | 6.5 |
| 19 | 44 | agent_turn | agent="tester" | 6.5 |
| 20 | 45.5 | tool_call | agent="searcher", tool="read file", tokens=160 | 3 |
| 21 | 46.1 | tool_call | agent="tester", tool="run tests", tokens=200 | 3 |
| 22 | 50.5 | agent_turn | agent="searcher" | 6 |
| 23 | 51 | agent_turn | agent="tester" | 6 |
| 24 | 52 | tool_call | agent="searcher", tool="read file", tokens=120 | 3 |
| 25 | 52.6 | tool_call | agent="tester", tool="read file", tokens=120 | 3 |
| 26 | 58 | result_returned | from="searcher", to="main", tokens=40 | 2.4 |
| 27 | 59.5 | result_returned | from="tester", to="main", tokens=40 | 2.4 |
| 28 | 61 | agent_finished | agent="searcher" | — |
| 29 | 62.5 | agent_finished | agent="tester" | — |
| 30 | 68.5 | agent_status_changed | agent="main", status="working" | — |
| 31 | 69 | skill_loaded | agent="main", skill="code review", tokens=120 | 2.4 |
| 32 | 72.5 | answer_sent | harness="assistant", agent="main", tokens=50, text="Two login tests fail because the session timeout changed. I can update them to the new value." | 2 |
| 33 | 76 | agent_finished | agent="main" | — |
| 34 | 79 | harness_started | harness="program" | — |
| 35 | 80 | agent_spawned | agent="lead" | — |
| 36 | 81 | request_received | harness="program", agent="lead", tokens=40, text="Nightly run: summarise yesterday's error logs." | 2.2 |
| 37 | 83.5 | agent_status_changed | agent="lead", status="working" | — |
| 38 | 84 | agent_turn | agent="lead" | 4 |
| 39 | 84.5 | tool_call | agent="lead", tool="start subagent" | 2.4 |
| 40 | 87 | agent_spawned | agent="w1", parent="lead" | — |
| 41 | 87.5 | agent_spawned | agent="w2", parent="lead" | — |
| 42 | 88 | agent_status_changed | agent="lead", status="waiting" | — |
| 43 | 88.5 | brief_sent | from="lead", to="w1", tokens=40 | 2.2 |
| 44 | 88.5 | brief_sent | from="lead", to="w2", tokens=40 | 2.2 |
| 45 | 91 | agent_status_changed | agent="w1", status="working" | — |
| 46 | 91 | agent_status_changed | agent="w2", status="working" | — |
| 47 | 91.5 | agent_turn | agent="w1" | 4.5 |
| 48 | 92 | agent_turn | agent="w2" | 4.5 |
| 49 | 92.5 | tool_call | agent="w1", tool="read file", tokens=150 | 2.6 |
| 50 | 93 | tool_call | agent="w2", tool="read file", tokens=150 | 2.6 |
| 51 | 97 | result_returned | from="w1", to="lead", tokens=30 | 2.2 |
| 52 | 98.5 | result_returned | from="w2", to="lead", tokens=30 | 2.2 |
| 53 | 100 | agent_finished | agent="w1" | — |
| 54 | 101 | agent_finished | agent="w2" | — |
| 55 | 101 | agent_status_changed | agent="lead", status="working" | — |
| 56 | 102 | answer_sent | harness="program", agent="lead", tokens=40, text="Summary saved: 3 new errors, 1 fixed." | 2 |
| 57 | 104.5 | agent_finished | agent="lead" | — |
| 58 | 106 | harness_stopped | harness="program" | — |
| 59 | 109 | harness_folded | harness="assistant" | — |

#### Steps

Named views (source comment: "Each step's view follows what the caption talks about. The wide views look higher than other lessons, at the same angle, so a whole stack and its caller are in view."):

- `wide = view(-5.8, 1.2, 20, STACK_LIFT - 0.5)`
- `loopCam = view(-5.8, 1.6, 14, 0.2)` ("The loop: an agent and the tool ring it reaches up to.")
- `pairCam = view(-5.6, 3.2, 11.5, 0.2)` ("The floor: the orchestrator and its subagents, for briefs and results.")
- `right = view(8.8, 1.2, 20, STACK_LIFT - 0.5)`
- `close = view(-5.8, 2.4, 13)`

**Step 1: `recap` (at 0 s, runs to 11 s)**

- Caption: You know this stack. A person calls the harness, the harness runs the agent loop, and its tools and skills reach down to the machine.
- Notice: The screen shows the person's request, typed out.
- Highlight: `main`
- Tags: — (none)
- Camera: `wide` = `view(-5.8, 1.2, 20, STACK_LIFT - 0.5)` → position [-5.8, 13, 21.2], target [-5.8, 2.6, 1.2]

**Step 2: `loop` (at 11 s, runs to 24 s)**

- Caption: The loop, once more: the agent decides and calls a tool, the harness runs it, and the result comes back into its context window. Then it decides again.
- Notice: Watch the call go up and the result come back.
- Highlight: `main`
- Tags: — (none)
- Camera: `loopCam` = `view(-5.8, 1.6, 14, 0.2)` → position [-5.8, 7.98, 15.6], target [-5.8, 0.7, 1.6]

**Step 3: `start-subagent` (at 24 s, runs to 32 s)**

- Caption: To hand out work, the main agent calls one more tool: start subagent. That makes it an orchestrator, and the new agents its subagents.
- Notice: — (none)
- Highlight: `main`, `searcher`, `tester`
- Tags: — (none)
- Camera: `wide` = `view(-5.8, 1.2, 20, STACK_LIFT - 0.5)` → position [-5.8, 13, 21.2], target [-5.8, 2.6, 1.2]

**Step 4: `caller` (at 32 s, runs to 41 s)**

- Caption: To each subagent, the orchestrator is the caller. The orchestrator's brief arrives just as the person's request did.
- Notice: Each context window starts with only its brief.
- Highlight: `main`, `searcher`, `tester`
- Tags: `main` → "their caller"; `searcher` → "its request: a brief"; `tester` → "its request: a brief"
- Camera: `pairCam` = `view(-5.6, 3.2, 11.5, 0.2)` → position [-5.6, 6.68, 14.7], target [-5.6, 0.7, 3.2]

**Step 5: `parallel` (at 41 s, runs to 57.5 s)**

- Caption: Each subagent now runs the same loop, on its own and at the same time: decide, call a tool, take in the result, decide again.
- Notice: Same harness, same tools or fewer, a separate context window each. The searcher may only read files.
- Highlight: `searcher`, `tester`
- Tags: — (none)
- Camera: `loopCam` = `view(-5.8, 1.6, 14, 0.2)` → position [-5.8, 7.98, 15.6], target [-5.8, 0.7, 1.6]

**Step 6: `result` (at 57.5 s, runs to 68 s)**

- Caption: Each result goes back to its caller, as an answer goes back to a person. Only the results enter the orchestrator's context window.
- Notice: The person's screen shows none of their work.
- Highlight: `main`, `searcher`, `tester`
- Tags: `main` → "their caller"; `searcher` → "its answer: a result"; `tester` → "its answer: a result"
- Camera: `pairCam` = `view(-5.6, 3.2, 11.5, 0.2)` → position [-5.6, 6.68, 14.7], target [-5.6, 0.7, 3.2]

**Step 7: `answer` (at 68 s, runs to 78 s)**

- Caption: The orchestrator loads its review skill, checks the results, and answers the person. The person never talks to a subagent.
- Notice: The answer streams onto the person's screen as it arrives.
- Highlight: `main`
- Tags: — (none)
- Camera: `wide` = `view(-5.8, 1.2, 20, STACK_LIFT - 0.5)` → position [-5.8, 13, 21.2], target [-5.8, 2.6, 1.2]

**Step 8: `own-program` (at 78 s, runs to 96 s)**

- Caption: The same mapping holds in a program you write and trigger. The schedule is the orchestrator's caller, and the orchestrator is each worker's caller.
- Notice: The lab scripts, such as team.sh in lab 1, are small programs like this.
- Highlight: `lead`, `w1`, `w2`
- Tags: `lead` → "the workers' caller"
- Camera: `right` = `view(8.8, 1.2, 20, STACK_LIFT - 0.5)` → position [8.8, 13, 21.2], target [8.8, 2.6, 1.2]
- Hidden: `main`, `searcher`, `tester` (the first stack fades out)

**Step 9: `stops` (at 96 s, runs to 108 s)**

- Caption: When the job is done, the program sends its answer and stops. Its team exists only while it runs.
- Notice: The stack fades away, and its team with it: nothing is left running.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `right` = `view(8.8, 1.2, 20, STACK_LIFT - 0.5)` → position [8.8, 13, 21.2], target [8.8, 2.6, 1.2]
- Hidden: `main`, `searcher`, `tester` (the first stack fades out)

**Step 10: `fold` (at 108 s, runs to 120 s)**

- Caption: From now on, the lessons draw each agent as just its sphere. Every sphere stands for this stack, whether it is an orchestrator or a subagent.
- Notice: A subagent's caller is always the orchestrator that started it.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `close` = `view(-5.8, 2.4, 13)` → position [-5.8, 7.26, 15.4], target [-5.8, 0.5, 2.4]

---

### Lesson 1: Why subagents

Teaching point: one agent reading three long reports overflows its context window and fails; an orchestrator with three subagents splits the reading so no single window holds it all (at a higher total token cost).

Source comment: "Position carries meaning: the agent working alone is on the left, the team is on the right."

| Field | Value |
|---|---|
| id | `why-subagents` |
| title | Lesson 1: Why subagents |
| principle | Subagents split a big job so that no single context window has to hold all of it. |
| takeaway | Subagents split a big job so that no single context window has to hold all of it. |
| duration | 88.5 s |
| lab | Lab 1, Overflow. Go to the folder ~/swarm-labkit/labs/01-overflow and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 8 steps, 31 events |

Forms introduced: core plus error (the `solo` agent finishes with `ok: false` after its context exceeds its budget: 400 + 420 + 400 = 1220 > 1000).

#### Layout

No harnesses.

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `solo` | agent working alone | [-5.8, 0, 0.5] | — | 1000 | — |
| `lead` | orchestrator | [3, 0, -1.2] | true | 1000 | — |
| `r1` | reader-1 | [-0.4, 0, 2.2] | — | 600 | — |
| `r2` | reader-2 | [3, 0, 4] | — | 600 | — |
| `r3` | reader-3 | [6.4, 0, 2.2] | — | 600 | — |

#### Events

Source comments: "Alone" (events 1–6), "With subagents" (7 onward). Note the written order of events 13–15 (briefs at 46, 47.2, 48.4) precedes events 16–19 (status changes at 48.2, 49.4, 50.6, 50.6); playback sorts by `t`.

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="solo" | — |
| 2 | 3 | agent_status_changed | agent="solo", status="working" | — |
| 3 | 10 | context_changed | agent="solo", delta=400 | — |
| 4 | 14 | context_changed | agent="solo", delta=420 | — |
| 5 | 21 | context_changed | agent="solo", delta=400 | — |
| 6 | 25 | agent_finished | agent="solo", ok=false | — |
| 7 | 33.5 | agent_spawned | agent="lead" | — |
| 8 | 34.5 | agent_status_changed | agent="lead", status="working" | — |
| 9 | 35 | context_changed | agent="lead", delta=80 | — |
| 10 | 37 | agent_spawned | agent="r1", parent="lead" | — |
| 11 | 39.5 | agent_spawned | agent="r2", parent="lead" | — |
| 12 | 42 | agent_spawned | agent="r3", parent="lead" | — |
| 13 | 46 | brief_sent | from="lead", to="r1", tokens=40 | 2 |
| 14 | 47.2 | brief_sent | from="lead", to="r2", tokens=40 | 2 |
| 15 | 48.4 | brief_sent | from="lead", to="r3", tokens=40 | 2 |
| 16 | 48.2 | agent_status_changed | agent="r1", status="working" | — |
| 17 | 49.4 | agent_status_changed | agent="r2", status="working" | — |
| 18 | 50.6 | agent_status_changed | agent="r3", status="working" | — |
| 19 | 50.6 | agent_status_changed | agent="lead", status="waiting" | — |
| 20 | 54 | context_changed | agent="r1", delta=400 | — |
| 21 | 55.5 | context_changed | agent="r2", delta=420 | — |
| 22 | 57 | context_changed | agent="r3", delta=400 | — |
| 23 | 64 | result_returned | from="r1", to="lead", tokens=40 | 2.2 |
| 24 | 66.4 | agent_finished | agent="r1" | — |
| 25 | 67 | result_returned | from="r2", to="lead", tokens=40 | 2.2 |
| 26 | 69.4 | agent_finished | agent="r2" | — |
| 27 | 70 | result_returned | from="r3", to="lead", tokens=40 | 2.2 |
| 28 | 72.4 | agent_finished | agent="r3" | — |
| 29 | 72.8 | agent_status_changed | agent="lead", status="working" | — |
| 30 | 77.5 | context_changed | agent="lead", delta=60 | — |
| 31 | 81 | agent_finished | agent="lead" | — |

#### Steps

Named views: `alone = view(-5.8, 0.5, 6.5)`, `both = view(0.3, 1, 13.5)`.

**Step 1: `alone` (at 0 s, runs to 8.5 s)**

- Caption: One agent is given a big job: read three long reports and compare them. It starts work on its own.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `alone` = `view(-5.8, 0.5, 6.5)` → position [-5.8, 3.88, 7], target [-5.8, 0.5, 0.5]

**Step 2: `filling` (at 8.5 s, runs to 19.5 s)**

- Caption: Everything the agent reads stays in its context window. After two reports the ring is nearly full.
- Notice: The ring has passed the small mark, so it turns amber. That means nearly full.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `alone` = `view(-5.8, 0.5, 6.5)` → position [-5.8, 3.88, 7], target [-5.8, 0.5, 0.5]

**Step 3: `overflow` (at 19.5 s, runs to 32 s)**

- Caption: The third report does not fit, and the ring overflows. The agent loses track of what it read first and gets the job wrong.
- Notice: The warning sign and the jagged flicker mean an agent has gone wrong.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `alone` = `view(-5.8, 0.5, 6.5)` → position [-5.8, 3.88, 7], target [-5.8, 0.5, 0.5]

**Step 4: `team` (at 32 s, runs to 45 s)**

- Caption: Now the same job with help. An orchestrator starts three subagents, one for each report.
- Notice: Many programs also try compaction: when a ring is nearly full, they sum up the conversation to make space. But details are lost.
- Highlight: `lead`, `r1`, `r2`, `r3`
- Tags: — (none)
- Camera: `both` = `view(0.3, 1, 13.5)` → position [0.3, 7.52, 14.5], target [0.3, 0.5, 1]

**Step 5: `briefs` (at 45 s, runs to 53 s)**

- Caption: The orchestrator sends each subagent a brief that says which report to read. Then it waits.
- Notice: — (none)
- Highlight: `lead`, `r1`, `r2`, `r3`
- Tags: — (none)
- Camera: `both` = `view(0.3, 1, 13.5)` → position [0.3, 7.52, 14.5], target [0.3, 0.5, 1]

**Step 6: `reading` (at 53 s, runs to 63 s)**

- Caption: Each subagent reads one report in its own context window. Their rings fill, but none comes close to overflowing.
- Notice: The orchestrator's ring is not moving. The reports never reach it.
- Highlight: `r1`, `r2`, `r3`
- Tags: — (none)
- Camera: `both` = `view(0.3, 1, 13.5)` → position [0.3, 7.52, 14.5], target [0.3, 0.5, 1]

**Step 7: `results` (at 63 s, runs to 76 s)**

- Caption: Each subagent sends back a short result. The orchestrator's ring grows only a little each time.
- Notice: — (none)
- Highlight: `lead`, `r1`, `r2`, `r3`
- Tags: — (none)
- Camera: `both` = `view(0.3, 1, 13.5)` → position [0.3, 7.52, 14.5], target [0.3, 0.5, 1]

**Step 8: `compare` (at 76 s, runs to 88.5 s)**

- Caption: The same job, two outcomes. Alone, the context window overflowed; with subagents, the orchestrator finishes with room to spare.
- Notice: The team used more tokens in total than the agent working alone. Splitting a job is not free.
- Highlight: `solo`, `lead`
- Tags: — (none)
- Camera: `both` = `view(0.3, 1, 13.5)` → position [0.3, 7.52, 14.5], target [0.3, 0.5, 1]

---

### Lesson 2: The brief

Teaching point: a subagent knows only what its brief says: a one-line brief (10 tokens) leads to long guessing and a long wrong result (320 tokens); a full brief (120 tokens) leads to little work and a short right result (40 tokens).

Source comment: "Position carries meaning: the thin brief goes left, the full brief goes right."

| Field | Value |
|---|---|
| id | `the-brief` |
| title | Lesson 2: The brief |
| principle | A subagent knows only what its brief tells it. |
| takeaway | A subagent knows only what its brief tells it, so say the goal, give the background, and say what to send back. |
| duration | 88 s |
| lab | Lab 2, Write the brief. Go to the folder ~/swarm-labkit/labs/02-brief and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 8 steps, 22 events |

Forms introduced: agent, working, waiting, done, error, context, delegation, brief, result, cost (no new form beyond core + error).

#### Layout

No harnesses.

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `lead` | orchestrator | [0, 0, -1] | true | 1000 | — |
| `guesser` | subagent-1 | [-4.2, 0, 2] | — | 500 | — |
| `informed` | subagent-2 | [4.2, 0, 2] | — | 500 | — |

#### Events

Source comments: "The thin brief" (before event 4), "The full brief" (before event 14).

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="lead" | — |
| 2 | 2.2 | agent_status_changed | agent="lead", status="working" | — |
| 3 | 4 | context_changed | agent="lead", delta=500 | — |
| 4 | 11 | agent_spawned | agent="guesser", parent="lead" | — |
| 5 | 13.5 | brief_sent | from="lead", to="guesser", tokens=10 | 3 |
| 6 | 16.7 | agent_status_changed | agent="lead", status="waiting" | — |
| 7 | 20.5 | agent_status_changed | agent="guesser", status="working" | — |
| 8 | 31.5 | context_changed | agent="guesser", delta=150 | — |
| 9 | 34.5 | context_changed | agent="guesser", delta=150 | — |
| 10 | 37.5 | context_changed | agent="guesser", delta=130 | — |
| 11 | 42.5 | result_returned | from="guesser", to="lead", tokens=320 | 3 |
| 12 | 46 | agent_finished | agent="guesser", ok=false | — |
| 13 | 46.5 | agent_status_changed | agent="lead", status="working" | — |
| 14 | 55.5 | agent_spawned | agent="informed", parent="lead" | — |
| 15 | 57.5 | brief_sent | from="lead", to="informed", tokens=120 | 3 |
| 16 | 60.7 | agent_status_changed | agent="lead", status="waiting" | — |
| 17 | 60.7 | agent_status_changed | agent="informed", status="working" | — |
| 18 | 68 | context_changed | agent="informed", delta=60 | — |
| 19 | 71.5 | result_returned | from="informed", to="lead", tokens=40 | 3 |
| 20 | 74.7 | agent_finished | agent="informed" | — |
| 21 | 75 | agent_status_changed | agent="lead", status="working" | — |
| 22 | 81 | agent_finished | agent="lead" | — |

#### Steps

Named views: `lead = view(0, -1, 7.5)`, `left = view(-2.1, 0.5, 10)`, `pair = view(0, 0.5, 10.5)`, `all = view(0, 0.5, 12.5)`.

**Step 1: `knows` (at 0 s, runs to 10 s)**

- Caption: The orchestrator has been working on a job for a while. Its context window is half full of what it has learned.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `lead` = `view(0, -1, 7.5)` → position [0, 4.4, 6.5], target [0, 0.5, -1]

**Step 2: `thin` (at 10 s, runs to 19.5 s)**

- Caption: It starts a subagent and sends it a brief: the written instructions for the job. This brief is a single short line.
- Notice: — (none)
- Highlight: `lead`, `guesser`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 3: `blank` (at 19.5 s, runs to 30 s)**

- Caption: The subagent's ring has hardly moved. The brief is all it knows, because it cannot see inside the orchestrator's context window.
- Notice: Compare the two rings: one half full, one almost empty.
- Highlight: `lead`, `guesser`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 4: `guessing` (at 30 s, runs to 41 s)**

- Caption: With so little to go on, the subagent has to guess. It works for a long time and nearly fills its context window.
- Notice: — (none)
- Highlight: `guesser`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 5: `poor` (at 41 s, runs to 54 s)**

- Caption: It sends back a long result that misses the point. The orchestrator's ring jumps, and the job is still not done.
- Notice: The block is large because the result is long. The warning sign means the subagent got it wrong.
- Highlight: `lead`, `guesser`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 6: `full` (at 54 s, runs to 66 s)**

- Caption: The orchestrator tries again with a fuller brief. It gives the goal, what is already known, and what to send back.
- Notice: Watch the new subagent's ring when the brief lands. It starts with much more.
- Highlight: `lead`, `informed`
- Tags: — (none)
- Camera: `pair` = `view(0, 0.5, 10.5)` → position [0, 5.96, 11], target [0, 0.5, 0.5]

**Step 7: `good` (at 66 s, runs to 78 s)**

- Caption: This subagent knows what it needs. It does a little work and sends back a short result that is right.
- Notice: — (none)
- Highlight: `lead`, `informed`
- Tags: — (none)
- Camera: `pair` = `view(0, 0.5, 10.5)` → position [0, 5.96, 11], target [0, 0.5, 0.5]

**Step 8: `compare` (at 78 s, runs to 88 s)**

- Caption: Both subagents were the same kind of agent. The only difference between them was the brief.
- Notice: Left: a one-line brief. Right: a full brief.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.5, 12.5)` → position [0, 7, 13], target [0, 0.5, 0.5]

---

### Lesson 3: Context isolation

Teaching point: each agent has its own context window; only the brief goes in and only the (summarised) result comes out, and a finished subagent's window is thrown away (its tokens still count on the meter).

| Field | Value |
|---|---|
| id | `context-isolation` |
| title | Lesson 3: Context isolation |
| principle | Each agent has its own context window, and nothing is shared unless it is sent. |
| takeaway | Each agent has its own context window: only the brief goes in, and only the result comes out. |
| duration | 89.5 s |
| lab | Lab 3, Return the summary. Go to the folder ~/swarm-labkit/labs/03-summary and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 8 steps, 24 events |

Forms introduced: core plus summarising (results with `rawTokens` > `tokens`) and tool.

#### Layout

No harnesses. (The `tool_call` events name the tool `"read files"`; since no harness has a shelf here, the validator does not check tool names.)

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `lead` | orchestrator | [0, 0, -1] | true | 1000 | — |
| `first` | subagent-1 | [-4.2, 0, 2] | — | 500 | — |
| `second` | subagent-2 | [4.2, 0, 2] | — | 500 | — |

#### Events

Source comments: "The first subagent" (before event 4), "The second subagent" (before event 15). The negative `context_changed` events (−430 on `first` at 57, −260 on `second` at 81.5) empty each subagent's ring after it finishes ("thrown away"); 430 = 60 brief + 120 + 130 tool tokens + 120 own work, 260 = 60 brief + 200 own work.

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="lead" | — |
| 2 | 2.2 | agent_status_changed | agent="lead", status="working" | — |
| 3 | 4 | context_changed | agent="lead", delta=450 | — |
| 4 | 10.5 | agent_spawned | agent="first", parent="lead" | — |
| 5 | 18.5 | brief_sent | from="lead", to="first", tokens=60 | 3 |
| 6 | 21.7 | agent_status_changed | agent="first", status="working" | — |
| 7 | 21.7 | agent_status_changed | agent="lead", status="waiting" | — |
| 8 | 26.5 | tool_call | agent="first", tool="read files", tokens=120 | 1.6 |
| 9 | 29.5 | tool_call | agent="first", tool="read files", tokens=130 | 1.6 |
| 10 | 33 | context_changed | agent="first", delta=120 | — |
| 11 | 42.5 | result_returned | from="first", to="lead", tokens=40, rawTokens=370 | 3.5 |
| 12 | 54.5 | agent_finished | agent="first" | — |
| 13 | 55 | agent_status_changed | agent="lead", status="working" | — |
| 14 | 57 | context_changed | agent="first", delta=-430 | — |
| 15 | 65.5 | agent_spawned | agent="second", parent="lead" | — |
| 16 | 68 | brief_sent | from="lead", to="second", tokens=60 | 2.4 |
| 17 | 70.6 | agent_status_changed | agent="second", status="working" | — |
| 18 | 70.6 | agent_status_changed | agent="lead", status="waiting" | — |
| 19 | 72 | context_changed | agent="second", delta=200 | — |
| 20 | 74.5 | result_returned | from="second", to="lead", tokens=40, rawTokens=200 | 3 |
| 21 | 77.7 | agent_finished | agent="second" | — |
| 22 | 78 | agent_status_changed | agent="lead", status="working" | — |
| 23 | 81.5 | context_changed | agent="second", delta=-260 | — |
| 24 | 84 | agent_finished | agent="lead" | — |

#### Steps

Named views: `lead = view(0, -1, 7.5)`, `left = view(-2.1, 0.5, 10)`, `pair = view(0, 0.5, 10.5)`, `all = view(0, 0.5, 12.5)` (same values as Lesson 2).

**Step 1: `lead` (at 0 s, runs to 9 s)**

- Caption: The orchestrator has been working for a while. Its context window holds everything it has read so far.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `lead` = `view(0, -1, 7.5)` → position [0, 4.4, 6.5], target [0, 0.5, -1]

**Step 2: `empty` (at 9 s, runs to 17 s)**

- Caption: The orchestrator starts a subagent. The subagent's ring is empty, because it sees nothing of what the orchestrator knows.
- Notice: Two agents, two separate rings.
- Highlight: `lead`, `first`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 3: `brief` (at 17 s, runs to 25 s)**

- Caption: Only the brief crosses over. It is now the one thing in the subagent's context window.
- Notice: — (none)
- Highlight: `lead`, `first`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 4: `private` (at 25 s, runs to 41 s)**

- Caption: The subagent uses a tool to read files, and its ring fills up. The orchestrator's ring does not move, because none of this reaches it.
- Notice: A tool is something an agent can use to act, such as reading a file. It is drawn as a small angular shape.
- Highlight: `first`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 5: `summary` (at 41 s, runs to 53.5 s)**

- Caption: Before it reports back, the subagent boils its work down to a short summary. The block shrinks on the way, because only the summary is sent.
- Notice: See how little the orchestrator's ring grows when the summary lands.
- Highlight: `lead`, `first`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 6: `discard` (at 53.5 s, runs to 64.5 s)**

- Caption: The subagent is done, and its context window is thrown away. The orchestrator keeps only the short summary.
- Notice: The meter does not go down. Those tokens were still used and paid for.
- Highlight: `lead`, `first`
- Tags: — (none)
- Camera: `left` = `view(-2.1, 0.5, 10)` → position [-2.1, 5.7, 10.5], target [-2.1, 0.5, 0.5]

**Step 7: `second` (at 64.5 s, runs to 80.5 s)**

- Caption: A second subagent also starts empty. It knows nothing about the first subagent's work unless its brief says so.
- Notice: — (none)
- Highlight: `lead`, `second`
- Tags: — (none)
- Camera: `pair` = `view(0, 0.5, 10.5)` → position [0, 5.96, 11], target [0, 0.5, 0.5]

**Step 8: `end` (at 80.5 s, runs to 89.5 s)**

- Caption: The second subagent's context window is thrown away too. The orchestrator finishes holding two short summaries, not everything the subagents read.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.5, 12.5)` → position [0, 7, 13], target [0, 0.5, 0.5]

---

### Lesson 4: Fan-out and fan-in

Teaching point: independent parts can be handed out at once (fan-out) and gathered back (fan-in); the job is only as fast as its slowest part, and it saves time, not tokens.

| Field | Value |
|---|---|
| id | `fan-out-fan-in` |
| title | Lesson 4: Fan-out and fan-in |
| principle | Parts of a job that do not depend on each other can be handed out at once and gathered back in. |
| takeaway | Fan out the parts of a job that do not depend on each other, then fan the results back in to one agent that combines them. |
| duration | 74 s |
| lab | Lab 4, Serial versus parallel. Go to the folder ~/swarm-labkit/labs/04-parallel and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 7 steps, 32 events |

Forms introduced: core only (agent, working, waiting, done, context, delegation, brief, result, cost).

#### Layout

No harnesses. Source constant: `const WORKERS = ['w1', 'w2', 'w3', 'w4'] as const;`

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `lead` | orchestrator | [0, 0, -1.5] | true | 1000 | — |
| `w1` | checker-1 | [-5.4, 0, 1.2] | — | 500 | — |
| `w2` | checker-2 | [-1.9, 0, 3.2] | — | 500 | — |
| `w3` | checker-3 | [1.9, 0, 3.2] | — | 500 | — |
| `w4` | checker-4 | [5.4, 0, 1.2] | — | 500 | — |

#### Events

Events 4–15 are generated in the source by three `WORKERS.map` expressions, written in this order:

```ts
// Fan-out: four briefs leave at the same moment.
...WORKERS.map((agent, i) => ({ t: 10 + i * 0.4, type: 'agent_spawned', agent, parent: 'lead' }) as const),
...WORKERS.map((to) => ({ t: 14, type: 'brief_sent', from: 'lead', to, tokens: 40, duration: 2.6 }) as const),
...WORKERS.map((agent) => ({ t: 16.8, type: 'agent_status_changed', agent, status: 'working' }) as const),
```

They expand to exactly rows 4–15 below. Other source comments: "All four work at once." (before event 17), "Fan-in: results arrive as each subagent finishes." (before event 21), "The slowest one." (before event 27), "Combine." (before event 30).

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="lead" | — |
| 2 | 2.2 | agent_status_changed | agent="lead", status="working" | — |
| 3 | 4 | context_changed | agent="lead", delta=200 | — |
| 4 | 10 | agent_spawned | agent="w1", parent="lead" | — |
| 5 | 10.4 | agent_spawned | agent="w2", parent="lead" | — |
| 6 | 10.8 | agent_spawned | agent="w3", parent="lead" | — |
| 7 | 11.2 | agent_spawned | agent="w4", parent="lead" | — |
| 8 | 14 | brief_sent | from="lead", to="w1", tokens=40 | 2.6 |
| 9 | 14 | brief_sent | from="lead", to="w2", tokens=40 | 2.6 |
| 10 | 14 | brief_sent | from="lead", to="w3", tokens=40 | 2.6 |
| 11 | 14 | brief_sent | from="lead", to="w4", tokens=40 | 2.6 |
| 12 | 16.8 | agent_status_changed | agent="w1", status="working" | — |
| 13 | 16.8 | agent_status_changed | agent="w2", status="working" | — |
| 14 | 16.8 | agent_status_changed | agent="w3", status="working" | — |
| 15 | 16.8 | agent_status_changed | agent="w4", status="working" | — |
| 16 | 16.8 | agent_status_changed | agent="lead", status="waiting" | — |
| 17 | 22 | context_changed | agent="w1", delta=200 | — |
| 18 | 23 | context_changed | agent="w2", delta=200 | — |
| 19 | 24 | context_changed | agent="w3", delta=180 | — |
| 20 | 25 | context_changed | agent="w4", delta=220 | — |
| 21 | 32 | result_returned | from="w3", to="lead", tokens=40 | 2.4 |
| 22 | 34.6 | agent_finished | agent="w3" | — |
| 23 | 35.5 | result_returned | from="w1", to="lead", tokens=40 | 2.4 |
| 24 | 38.1 | agent_finished | agent="w1" | — |
| 25 | 39 | result_returned | from="w4", to="lead", tokens=40 | 2.4 |
| 26 | 41.6 | agent_finished | agent="w4" | — |
| 27 | 44 | context_changed | agent="w2", delta=80 | — |
| 28 | 48 | result_returned | from="w2", to="lead", tokens=50 | 2.4 |
| 29 | 50.6 | agent_finished | agent="w2" | — |
| 30 | 53 | agent_status_changed | agent="lead", status="working" | — |
| 31 | 54.5 | context_changed | agent="lead", delta=120 | — |
| 32 | 58.5 | agent_finished | agent="lead" | — |

#### Steps

Named views: `one = view(0, -1.5, 7.5)`, `all = view(0, 0.9, 13)`.

**Step 1: `job` (at 0 s, runs to 9 s)**

- Caption: The orchestrator has a job with four parts: check four separate files. No part needs anything from another part.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `one` = `view(0, -1.5, 7.5)` → position [0, 4.4, 6], target [0, 0.5, -1.5]

**Step 2: `fan-out` (at 9 s, runs to 21 s)**

- Caption: So it starts four subagents and sends all four briefs at the same moment. Handing work out to many at once is called fan-out.
- Notice: Four documents leave together, one on each line.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.9, 13)` → position [0, 7.26, 13.9], target [0, 0.5, 0.9]

**Step 3: `parallel` (at 21 s, runs to 31 s)**

- Caption: All four subagents work at the same time, each in its own context window. The orchestrator waits.
- Notice: Four parts are being done at once, instead of one after another.
- Highlight: `w1`, `w2`, `w3`, `w4`
- Tags: — (none)
- Camera: `all` = `view(0, 0.9, 13)` → position [0, 7.26, 13.9], target [0, 0.5, 0.9]

**Step 4: `fan-in` (at 31 s, runs to 43 s)**

- Caption: Results come back as each subagent finishes, not in any set order. Gathering them in one place is called fan-in.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.9, 13)` → position [0, 7.26, 13.9], target [0, 0.5, 0.9]

**Step 5: `slowest` (at 43 s, runs to 52.5 s)**

- Caption: One subagent had a longer file and is still working, so the orchestrator has to keep waiting. The whole job is only as fast as its slowest part.
- Notice: — (none)
- Highlight: `lead`, `w2`
- Tags: — (none)
- Camera: `all` = `view(0, 0.9, 13)` → position [0, 7.26, 13.9], target [0, 0.5, 0.9]

**Step 6: `combine` (at 52.5 s, runs to 61.5 s)**

- Caption: With all four results in, the orchestrator combines them into one answer.
- Notice: — (none)
- Highlight: `lead`
- Tags: — (none)
- Camera: `all` = `view(0, 0.9, 13)` → position [0, 7.26, 13.9], target [0, 0.5, 0.9]

**Step 7: `caveat` (at 61.5 s, runs to 74 s)**

- Caption: Fan-out works because these parts did not depend on each other. It saves time, not tokens: every subagent still has to be paid for.
- Notice: Point at the meter to see what each of the five agents used.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.9, 13)` → position [0, 7.26, 13.9], target [0, 0.5, 0.9]

---

### Lesson 5: Pipeline or orchestrator

Teaching point: a pipeline is a fixed line of stages set up in advance with nobody in charge (results pass stage to stage, no delegation lines); an orchestrator decides the next step after reading each result (here it starts a second subagent only after the first result), at the cost of every result passing through its one context window.

Source comments: "Position carries meaning: the pipeline is the row at the back, the orchestrator's team is at the front." and "Before the orchestrator has decided it needs a second subagent, that subagent does not exist."

| Field | Value |
|---|---|
| id | `pipeline-vs-orchestrator` |
| title | Lesson 5: Pipeline or orchestrator |
| principle | A pipeline follows fixed steps, while an orchestrator decides the next step as it goes. |
| takeaway | Use a pipeline when the steps are known in advance, and an orchestrator when the next step depends on what is found. |
| duration | 87.5 s |
| lab | Lab 5, Rewire the shape. Go to the folder ~/swarm-labkit/labs/05-shape and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 7 steps, 36 events |

Forms introduced: core only.

#### Layout

No harnesses. Source constants used as highlight lists: `const TEAM = ['lead', 'w1', 'w2'];` and `const FIRST = ['lead', 'w1'];`

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `s1` | stage 1: draft | [-4, 0, -4.5] | — | 800 | — |
| `s2` | stage 2: check | [0, 0, -4.5] | — | 800 | — |
| `s3` | stage 3: tidy | [4, 0, -4.5] | — | 800 | — |
| `lead` | orchestrator | [0, 0, 2.2] | true | 1000 | — |
| `w1` | subagent-1 | [-4, 0, 4.8] | — | 500 | — |
| `w2` | subagent-2 | [4, 0, 4.8] | — | 500 | — |

#### Events

Source comments: "The pipeline" (events 1–14), "The orchestrator" (15 onward), "It decides it needs a second subagent only after reading the first result." (before event 27). Pipeline stages are spawned with no `parent`, and pass work with `result_returned` from stage to stage (no `brief_sent`).

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="s1" | — |
| 2 | 1.8 | agent_spawned | agent="s2" | — |
| 3 | 2.6 | agent_spawned | agent="s3" | — |
| 4 | 10 | agent_status_changed | agent="s1", status="working" | — |
| 5 | 11.5 | context_changed | agent="s1", delta=250 | — |
| 6 | 14.5 | result_returned | from="s1", to="s2", tokens=120 | 2.6 |
| 7 | 17.3 | agent_finished | agent="s1" | — |
| 8 | 17.5 | agent_status_changed | agent="s2", status="working" | — |
| 9 | 23.5 | context_changed | agent="s2", delta=150 | — |
| 10 | 26.5 | result_returned | from="s2", to="s3", tokens=120 | 2.6 |
| 11 | 29.3 | agent_finished | agent="s2" | — |
| 12 | 29.5 | agent_status_changed | agent="s3", status="working" | — |
| 13 | 31 | context_changed | agent="s3", delta=120 | — |
| 14 | 34.5 | agent_finished | agent="s3" | — |
| 15 | 38.5 | agent_spawned | agent="lead" | — |
| 16 | 39.5 | agent_status_changed | agent="lead", status="working" | — |
| 17 | 40.5 | context_changed | agent="lead", delta=150 | — |
| 18 | 42.5 | agent_spawned | agent="w1", parent="lead" | — |
| 19 | 44 | brief_sent | from="lead", to="w1", tokens=60 | 2.4 |
| 20 | 46.5 | agent_status_changed | agent="lead", status="waiting" | — |
| 21 | 46.5 | agent_status_changed | agent="w1", status="working" | — |
| 22 | 48 | context_changed | agent="w1", delta=200 | — |
| 23 | 51 | result_returned | from="w1", to="lead", tokens=120 | 2.4 |
| 24 | 53.5 | agent_finished | agent="w1" | — |
| 25 | 53.7 | agent_status_changed | agent="lead", status="working" | — |
| 26 | 55 | context_changed | agent="lead", delta=80 | — |
| 27 | 62.5 | agent_spawned | agent="w2", parent="lead" | — |
| 28 | 64 | brief_sent | from="lead", to="w2", tokens=60 | 2.4 |
| 29 | 66.5 | agent_status_changed | agent="lead", status="waiting" | — |
| 30 | 66.5 | agent_status_changed | agent="w2", status="working" | — |
| 31 | 67.5 | context_changed | agent="w2", delta=180 | — |
| 32 | 70 | result_returned | from="w2", to="lead", tokens=120 | 2.4 |
| 33 | 72.5 | agent_finished | agent="w2" | — |
| 34 | 72.7 | agent_status_changed | agent="lead", status="working" | — |
| 35 | 76 | context_changed | agent="lead", delta=60 | — |
| 36 | 79.5 | agent_finished | agent="lead" | — |

#### Steps

Named views: `back = view(0, -4.5, 10.5)`, `front = view(0, 3.5, 10.5)`, `all = view(0, 0.3, 16)`.

**Step 1: `pipeline` (at 0 s, runs to 9.5 s)**

- Caption: A pipeline is a fixed line of agents, set up in advance by a person. Each one does one stage of the job, always in the same order.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `back` = `view(0, -4.5, 10.5)` → position [0, 5.96, 6], target [0, 0.5, -4.5]

**Step 2: `pass` (at 9.5 s, runs to 22.5 s)**

- Caption: The first stage does its work and passes its result to the next. That result is all the second stage has to work from.
- Notice: There is no line between them, because no agent here started or directs another.
- Highlight: `s1`, `s2`
- Tags: — (none)
- Camera: `back` = `view(0, -4.5, 10.5)` → position [0, 5.96, 6], target [0, 0.5, -4.5]

**Step 3: `fixed` (at 22.5 s, runs to 37.5 s)**

- Caption: The work moves down the line until the last stage is done. Nobody decides anything on the way: the order was fixed before the work began.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `back` = `view(0, -4.5, 10.5)` → position [0, 5.96, 6], target [0, 0.5, -4.5]

**Step 4: `orchestrator` (at 37.5 s, runs to 50.5 s)**

- Caption: A second team does the same kind of job another way. One agent, the orchestrator, is in charge: it starts a subagent and hands it part of the job.
- Notice: — (none)
- Highlight: `lead`, `w1`
- Tags: — (none)
- Camera: `front` = `view(0, 3.5, 10.5)` → position [0, 5.96, 14], target [0, 0.5, 3.5]

**Step 5: `decide` (at 50.5 s, runs to 61.5 s)**

- Caption: The result comes back to the orchestrator. It reads the result and then decides what to do next.
- Notice: Nothing is planned beyond this point yet. The next step depends on what came back.
- Highlight: `lead`, `w1`
- Tags: — (none)
- Camera: `front` = `view(0, 3.5, 10.5)` → position [0, 5.96, 14], target [0, 0.5, 3.5]

**Step 6: `adapt` (at 61.5 s, runs to 74.5 s)**

- Caption: This time it decides a second subagent is needed, so it starts one. A pipeline could not have changed its plan like this.
- Notice: — (none)
- Highlight: `lead`, `w1`, `w2`
- Tags: — (none)
- Camera: `front` = `view(0, 3.5, 10.5)` → position [0, 5.96, 14], target [0, 0.5, 3.5]

**Step 7: `compare` (at 74.5 s, runs to 87.5 s)**

- Caption: A pipeline is simple and easy to predict. An orchestrator can adapt, but every result has to pass through its one context window.
- Notice: The orchestrator's ring is the fullest on screen. Each pipeline stage holds only its own stage.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.3, 16)` → position [0, 8.82, 16.3], target [0, 0.5, 0.3]

---

### Lesson 6: Peer swarms and handoffs

Teaching point: in a swarm there is no orchestrator; peers message each other directly and pass a baton (handoff) that marks who is in charge right now, and it can go back and forth.

Source comment: "The peers stand in a level row, so none looks larger than another. Size is kept for the orchestrator."

| Field | Value |
|---|---|
| id | `peer-swarms` |
| title | Lesson 6: Peer swarms and handoffs |
| principle | In a swarm, agents are equals that message each other and pass control between them. |
| takeaway | In a swarm, peers message each other directly and pass a baton to show who is in charge right now. |
| duration | 96 s |
| lab | Lab 6, Pass the baton. Go to the folder ~/swarm-labkit/labs/06-baton and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 9 steps, 31 events |

Forms introduced: agent, working, done, context, message, handoff, cost (new: message and handoff). No orchestrator, no parents, no briefs or results.

#### Layout

No harnesses.

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `planner` | planner | [-4.5, 0, 0] | — | 800 | — |
| `coder` | coder | [0, 0, 0] | — | 800 | — |
| `tester` | tester | [4.5, 0, 0] | — | 800 | — |

#### Events

Source comments: "The baton appears on the planner." (before event 4), "Messages" (before 7), "Handoff to the coder" (before 9), "A question and an answer" (before 13), "Handoff to the tester" (before 18), "A problem: the baton goes back, with a message saying why." (before 22). The first `handoff` (event 4) has no `from`, so it simply appears on `planner`. The baton ends on `tester`.

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="planner" | — |
| 2 | 2 | agent_spawned | agent="coder" | — |
| 3 | 3 | agent_spawned | agent="tester" | — |
| 4 | 13.5 | handoff | to="planner" | (0: first baton appears) |
| 5 | 15 | agent_status_changed | agent="planner", status="working" | — |
| 6 | 16.5 | context_changed | agent="planner", delta=180 | — |
| 7 | 23 | message_sent | from="planner", to="coder", tokens=40 | 2.4 |
| 8 | 26 | message_sent | from="coder", to="planner", tokens=20 | 2.4 |
| 9 | 35.5 | agent_finished | agent="planner" | — |
| 10 | 36 | handoff | from="planner", to="coder" | 2 |
| 11 | 38.2 | agent_status_changed | agent="coder", status="working" | — |
| 12 | 39.5 | context_changed | agent="coder", delta=200 | — |
| 13 | 48.5 | message_sent | from="coder", to="tester", tokens=30 | 2.2 |
| 14 | 50.9 | agent_status_changed | agent="tester", status="working" | — |
| 15 | 52.5 | message_sent | from="tester", to="coder", tokens=40 | 2.2 |
| 16 | 54.9 | agent_status_changed | agent="tester", status="idle" | — |
| 17 | 56 | context_changed | agent="coder", delta=120 | — |
| 18 | 61.5 | agent_status_changed | agent="coder", status="idle" | — |
| 19 | 61.7 | handoff | from="coder", to="tester" | 2 |
| 20 | 63.9 | agent_status_changed | agent="tester", status="working" | — |
| 21 | 65 | context_changed | agent="tester", delta=220 | — |
| 22 | 70 | message_sent | from="tester", to="coder", tokens=50 | 2 |
| 23 | 72.3 | agent_status_changed | agent="tester", status="idle" | — |
| 24 | 72.5 | handoff | from="tester", to="coder" | 2 |
| 25 | 75.7 | agent_status_changed | agent="coder", status="working" | — |
| 26 | 77 | context_changed | agent="coder", delta=100 | — |
| 27 | 79.5 | agent_finished | agent="coder" | — |
| 28 | 79.8 | handoff | from="coder", to="tester" | 2 |
| 29 | 82 | agent_status_changed | agent="tester", status="working" | — |
| 30 | 85 | context_changed | agent="tester", delta=80 | — |
| 31 | 89 | agent_finished | agent="tester" | — |

#### Steps

Named views: `all = view(0, 0, 11.5)`, `near = view(0, 0, 10)`.

**Step 1: `peers` (at 0 s, runs to 12.5 s)**

- Caption: This group is a swarm: it has no orchestrator. The three agents are peers, which means equals, and each has its own context window.
- Notice: No sphere is drawn larger than the others, and no lines join them.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0, 11.5)` → position [0, 6.48, 11.5], target [0, 0.5, 0]

**Step 2: `baton` (at 12.5 s, runs to 21.5 s)**

- Caption: The halo is the baton. It marks the one agent that is in charge of the job right now.
- Notice: — (none)
- Highlight: `planner`
- Tags: — (none)
- Camera: `all` = `view(0, 0, 11.5)` → position [0, 6.48, 11.5], target [0, 0.5, 0]

**Step 3: `message` (at 21.5 s, runs to 34.5 s)**

- Caption: Peers talk by sending messages, drawn as round packets on a curved path. A message is not an order, and any peer can send one.
- Notice: Each message lands in the other agent's context window, so its ring grows.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0, 11.5)` → position [0, 6.48, 11.5], target [0, 0.5, 0]

**Step 4: `handoff` (at 34.5 s, runs to 47.5 s)**

- Caption: The planner has finished its part, so it hands the baton to the coder. This is a handoff: control of the job moves to another agent.
- Notice: Only the baton moves. The coder still knows only what it was sent.
- Highlight: `planner`, `coder`
- Tags: — (none)
- Camera: `near` = `view(0, 0, 10)` → position [0, 5.7, 10], target [0, 0.5, 0]

**Step 5: `ask` (at 47.5 s, runs to 60.5 s)**

- Caption: The coder asks the tester a question and gets an answer straight back. No agent in the middle has to pass it along.
- Notice: The baton stays with the coder. Answering a question does not put the tester in charge.
- Highlight: `coder`, `tester`
- Tags: — (none)
- Camera: `near` = `view(0, 0, 10)` → position [0, 5.7, 10], target [0, 0.5, 0]

**Step 6: `test` (at 60.5 s, runs to 68.5 s)**

- Caption: The coder hands the baton to the tester, who checks the work.
- Notice: — (none)
- Highlight: `coder`, `tester`
- Tags: — (none)
- Camera: `near` = `view(0, 0, 10)` → position [0, 5.7, 10], target [0, 0.5, 0]

**Step 7: `problem` (at 68.5 s, runs to 75.5 s)**

- Caption: The tester finds a problem. It sends a message saying what is wrong and hands the baton back to the coder.
- Notice: — (none)
- Highlight: `coder`, `tester`
- Tags: — (none)
- Camera: `near` = `view(0, 0, 10)` → position [0, 5.7, 10], target [0, 0.5, 0]

**Step 8: `fix` (at 75.5 s, runs to 84 s)**

- Caption: The coder fixes the problem and returns the baton to the tester.
- Notice: The baton can go back and forth. Nothing fixes the order in advance.
- Highlight: `coder`, `tester`
- Tags: — (none)
- Camera: `near` = `view(0, 0, 10)` → position [0, 5.7, 10], target [0, 0.5, 0]

**Step 9: `end` (at 84 s, runs to 96 s)**

- Caption: The tester finishes the job while holding the baton. In a swarm no one is in charge all the way through, so the baton is how you tell who is responsible now.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0, 11.5)` → position [0, 6.48, 11.5], target [0, 0.5, 0]

---

### Lesson 7: Shared memory

Teaching point: shared memory lets agents share notes without sending messages and outlasts the agents that wrote them, but two writers to the same note collide, so each note needs one owner.

Source comment on views: "The camera sits a little further back than usual, so the memory disc below the agents stays in view." Source comment on `memoryDrop`: "A little lower than usual, so the disc's far edge stays clear of the orchestrator's name tag."

| Field | Value |
|---|---|
| id | `shared-memory` |
| title | Lesson 7: Shared memory |
| principle | Shared memory lets agents share what they learn without sending it, but only if they do not write over each other. |
| takeaway | Shared memory lets agents share without sending messages, but each note needs one owner so that two writes never collide. |
| duration | 86.5 s |
| lab | Lab 7, The race. Go to the folder ~/swarm-labkit/labs/07-race and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | 3.4 |
| steps / events | 7 steps, 31 events |

Forms introduced: core plus memory and conflict.

#### Layout

No harnesses. `memoryDrop: 3.4`.

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `lead` | orchestrator | [0, 0, -3] | true | 1000 | — |
| `w1` | subagent-1 | [-4, 0, 2.6] | — | 600 | — |
| `w2` | subagent-2 | [4, 0, 2.6] | — | 600 | — |

#### Events

Source comments: "A note is written" (before event 11), "and read by someone else" (before 13), "Two writes to one note" (before 15), "One owner per note" (before 18), "The subagents finish; their notes stay" (before 21), "The orchestrator reads them later" (before 28). Notes (memory keys) used: `findings`, `plan`, `tests`. The conflict on `plan` (event 17) is resolved by the later `memory_write` of `plan` by `w1` (event 18); by the end no note is marked conflicted.

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="lead" | — |
| 2 | 2 | agent_status_changed | agent="lead", status="working" | — |
| 3 | 3 | context_changed | agent="lead", delta=200 | — |
| 4 | 4.5 | agent_spawned | agent="w1", parent="lead" | — |
| 5 | 5.2 | agent_spawned | agent="w2", parent="lead" | — |
| 6 | 6.5 | brief_sent | from="lead", to="w1", tokens=50 | 2 |
| 7 | 6.5 | brief_sent | from="lead", to="w2", tokens=50 | 2 |
| 8 | 8.7 | agent_status_changed | agent="w1", status="working" | — |
| 9 | 8.7 | agent_status_changed | agent="w2", status="working" | — |
| 10 | 8.7 | agent_status_changed | agent="lead", status="waiting" | — |
| 11 | 12 | context_changed | agent="w1", delta=150 | — |
| 12 | 14.5 | memory_write | agent="w1", key="findings" | 1.6 |
| 13 | 25.5 | memory_read | agent="w2", key="findings", tokens=60 | 1.6 |
| 14 | 28.5 | context_changed | agent="w2", delta=100 | — |
| 15 | 36.5 | context_changed | agent="w1", delta=80 | — |
| 16 | 37 | context_changed | agent="w2", delta=80 | — |
| 17 | 39.5 | conflict | agents=["w1", "w2"], key="plan" | 1.8 |
| 18 | 49 | memory_write | agent="w1", key="plan" | 1.6 |
| 19 | 52 | memory_read | agent="w2", key="plan", tokens=40 | 1.6 |
| 20 | 55 | memory_write | agent="w2", key="tests" | 1.6 |
| 21 | 60.5 | result_returned | from="w1", to="lead", tokens=40 | 2.2 |
| 22 | 62.9 | agent_finished | agent="w1" | — |
| 23 | 63.5 | result_returned | from="w2", to="lead", tokens=40 | 2.2 |
| 24 | 64.7 | context_changed | agent="w1", delta=-280 | — |
| 25 | 65.9 | agent_finished | agent="w2" | — |
| 26 | 66.1 | agent_status_changed | agent="lead", status="working" | — |
| 27 | 67.7 | context_changed | agent="w2", delta=-330 | — |
| 28 | 72 | memory_read | agent="lead", key="findings", tokens=60 | 1.6 |
| 29 | 74.5 | memory_read | agent="lead", key="tests", tokens=40 | 1.6 |
| 30 | 77 | context_changed | agent="lead", delta=60 | — |
| 31 | 79.5 | agent_finished | agent="lead" | — |

#### Steps

Named view: `all = view(0, 0.2, 13)` (every step).

**Step 1: `team` (at 0 s, runs to 11 s)**

- Caption: An orchestrator has two subagents at work. So far, agents have shared things only by sending them to each other.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.2, 13)` → position [0, 7.26, 13.2], target [0, 0.5, 0.2]

**Step 2: `write` (at 11 s, runs to 24 s)**

- Caption: Subagent-1 learns something the whole team needs, so it writes a note to shared memory: a notebook any agent on the team can read or write.
- Notice: The disc is shared memory. Each small shape on it is one note.
- Highlight: `w1`
- Tags: — (none)
- Camera: `all` = `view(0, 0.2, 13)` → position [0, 7.26, 13.2], target [0, 0.5, 0.2]

**Step 3: `read` (at 24 s, runs to 35.5 s)**

- Caption: Subagent-2 reads the note. Nobody had to send it a message, and the orchestrator did not have to pass anything along.
- Notice: Subagent-2's ring grows when the note arrives. Reading a note is not free.
- Highlight: `w2`
- Tags: — (none)
- Camera: `all` = `view(0, 0.2, 13)` → position [0, 7.26, 13.2], target [0, 0.5, 0.2]

**Step 4: `conflict` (at 35.5 s, runs to 47 s)**

- Caption: Now both subagents try to change the same note at the same moment. Their writes collide, and one of them is lost.
- Notice: The clash marks a conflict. The note can no longer be trusted.
- Highlight: `w1`, `w2`
- Tags: — (none)
- Camera: `all` = `view(0, 0.2, 13)` → position [0, 7.26, 13.2], target [0, 0.5, 0.2]

**Step 5: `owner` (at 47 s, runs to 59.5 s)**

- Caption: The fix is a rule: each note has one owner, the only agent allowed to change it. Subagent-1 owns this note and writes it again, while subagent-2 only reads it and keeps a note of its own.
- Notice: — (none)
- Highlight: `w1`, `w2`
- Tags: — (none)
- Camera: `all` = `view(0, 0.2, 13)` → position [0, 7.26, 13.2], target [0, 0.5, 0.2]

**Step 6: `outlive` (at 59.5 s, runs to 70.5 s)**

- Caption: Both subagents finish, and their context windows are thrown away. Their notes stay behind in shared memory.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 0.2, 13)` → position [0, 7.26, 13.2], target [0, 0.5, 0.2]

**Step 7: `later` (at 70.5 s, runs to 86.5 s)**

- Caption: The orchestrator reads the notes it needs to finish the job. Shared memory outlasts the agents that wrote to it.
- Notice: — (none)
- Highlight: `lead`
- Tags: — (none)
- Camera: `all` = `view(0, 0.2, 13)` → position [0, 7.26, 13.2], target [0, 0.5, 0.2]

---

### Lesson 8: Failure and verification

Teaching point: subagents fail; a visible failure (red flash, shattered result) is retried, while a hidden failure (a wrong result marked done) is only caught by a separate checker, after which the writer is retried and rechecked.

| Field | Value |
|---|---|
| id | `failure-and-verification` |
| title | Lesson 8: Failure and verification |
| principle | Subagents fail, sometimes without showing it, so results need to be retried or checked. |
| takeaway | Expect subagents to fail: retry the failures you can see, and use a separate check to catch the ones you cannot. |
| duration | 94.5 s |
| lab | Lab 8, Break it, then fix it. Go to the folder ~/swarm-labkit/labs/08-failure and follow its README. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 8 steps, 42 events |

Forms introduced: core plus error, tool, failure, retry (new in this lesson: failure and retry).

#### Layout

No harnesses. Note `lead` has `contextBudget` 1200 here.

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `lead` | orchestrator | [0, 0, -1.5] | true | 1200 | — |
| `fetcher` | fetcher | [-4.8, 0, 1.2] | — | 600 | — |
| `writer` | writer | [4.8, 0, 1.2] | — | 600 | — |
| `checker` | checker | [0, 0, 4.4] | — | 600 | — |

#### Events

Source comments: "A failure you can see" (before event 8), "Retry" (before 11), "A failure you cannot see" (before 15), "A separate check" (before 23), "Send it back" (before 31), "Check again" (before 35). Tools named: `"web"`, `"run tests"`.

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="lead" | — |
| 2 | 2 | agent_status_changed | agent="lead", status="working" | — |
| 3 | 3 | context_changed | agent="lead", delta=150 | — |
| 4 | 5 | agent_spawned | agent="fetcher", parent="lead" | — |
| 5 | 6.5 | brief_sent | from="lead", to="fetcher", tokens=50 | 2.2 |
| 6 | 8.9 | agent_status_changed | agent="fetcher", status="working" | — |
| 7 | 8.9 | agent_status_changed | agent="lead", status="waiting" | — |
| 8 | 12 | tool_call | agent="fetcher", tool="web", tokens=80 | 1.4 |
| 9 | 14 | context_changed | agent="fetcher", delta=100 | — |
| 10 | 16 | failure | agent="fetcher" | 1.6 |
| 11 | 23 | retry | agent="fetcher", attempt=1, tokens=50 | 2.2 |
| 12 | 26.5 | context_changed | agent="fetcher", delta=120 | — |
| 13 | 29 | result_returned | from="fetcher", to="lead", tokens=60 | 2.2 |
| 14 | 31.4 | agent_finished | agent="fetcher" | — |
| 15 | 35.2 | agent_status_changed | agent="lead", status="working" | — |
| 16 | 36 | agent_spawned | agent="writer", parent="lead" | — |
| 17 | 37.5 | brief_sent | from="lead", to="writer", tokens=60 | 2.2 |
| 18 | 39.9 | agent_status_changed | agent="writer", status="working" | — |
| 19 | 39.9 | agent_status_changed | agent="lead", status="waiting" | — |
| 20 | 41 | context_changed | agent="writer", delta=180 | — |
| 21 | 43.5 | result_returned | from="writer", to="lead", tokens=80 | 2.2 |
| 22 | 45.9 | agent_finished | agent="writer" | — |
| 23 | 49.2 | agent_status_changed | agent="lead", status="working" | — |
| 24 | 50 | agent_spawned | agent="checker", parent="lead" | — |
| 25 | 51.5 | brief_sent | from="lead", to="checker", tokens=100 | 2.2 |
| 26 | 53.9 | agent_status_changed | agent="checker", status="working" | — |
| 27 | 53.9 | agent_status_changed | agent="lead", status="waiting" | — |
| 28 | 55 | tool_call | agent="checker", tool="run tests", tokens=60 | 1.4 |
| 29 | 58 | result_returned | from="checker", to="lead", tokens=30 | 2.2 |
| 30 | 60.3 | agent_status_changed | agent="checker", status="idle" | — |
| 31 | 65 | retry | agent="writer", attempt=1, tokens=80 | 2.2 |
| 32 | 68.5 | context_changed | agent="writer", delta=100 | — |
| 33 | 70.5 | result_returned | from="writer", to="lead", tokens=80 | 2.2 |
| 34 | 72.8 | agent_finished | agent="writer" | — |
| 35 | 74 | brief_sent | from="lead", to="checker", tokens=100 | 2.2 |
| 36 | 76.3 | agent_status_changed | agent="checker", status="working" | — |
| 37 | 76.7 | tool_call | agent="checker", tool="run tests", tokens=60 | 1.4 |
| 38 | 79 | result_returned | from="checker", to="lead", tokens=20 | 2.2 |
| 39 | 81.3 | agent_finished | agent="checker" | — |
| 40 | 83.7 | agent_status_changed | agent="lead", status="working" | — |
| 41 | 85 | context_changed | agent="lead", delta=60 | — |
| 42 | 87.5 | agent_finished | agent="lead" | — |

#### Steps

Named views: `all = view(0, 1.2, 13.5)`, `left = view(-2.4, 0, 10)`.

**Step 1: `send` (at 0 s, runs to 11 s)**

- Caption: The orchestrator hands a job to a subagent. In the lessons so far, almost every subagent has simply done its job.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `left` = `view(-2.4, 0, 10)` → position [-2.4, 5.7, 10], target [-2.4, 0.5, 0]

**Step 2: `fail` (at 11 s, runs to 21.5 s)**

- Caption: This time the subagent fails, because a tool it needs stops working. It flashes red, and its result breaks apart before it arrives.
- Notice: A result that shatters never reaches the orchestrator.
- Highlight: `lead`, `fetcher`
- Tags: — (none)
- Camera: `left` = `view(-2.4, 0, 10)` → position [-2.4, 5.7, 10], target [-2.4, 0.5, 0]

**Step 3: `retry` (at 21.5 s, runs to 35 s)**

- Caption: The orchestrator sees the failure and asks the same subagent to try again. This is a retry, and the small counter shows how many there have been.
- Notice: This kind of failure is the easy kind, because you can see it.
- Highlight: `lead`, `fetcher`
- Tags: — (none)
- Camera: `left` = `view(-2.4, 0, 10)` → position [-2.4, 5.7, 10], target [-2.4, 0.5, 0]

**Step 4: `hidden` (at 35 s, runs to 49 s)**

- Caption: A second subagent does its job and reports that it is done. But its result has a mistake in it, and nothing in the picture shows that.
- Notice: A check mark means the agent finished. It does not mean the result is right.
- Highlight: `lead`, `writer`
- Tags: — (none)
- Camera: `all` = `view(0, 1.2, 13.5)` → position [0, 7.52, 14.7], target [0, 0.5, 1.2]

**Step 5: `check` (at 49 s, runs to 63.5 s)**

- Caption: So the orchestrator does not take its word for it. It starts a separate checker, which tests the result and reports a problem.
- Notice: The checker is a different agent with its own context window, so it does not simply repeat the writer's mistake.
- Highlight: `lead`, `checker`
- Tags: — (none)
- Camera: `all` = `view(0, 1.2, 13.5)` → position [0, 7.52, 14.7], target [0, 0.5, 1.2]

**Step 6: `redo` (at 63.5 s, runs to 73.5 s)**

- Caption: The orchestrator sends the writer back to work with the checker's report. The writer fixes the mistake and sends a new result.
- Notice: — (none)
- Highlight: `lead`, `writer`
- Tags: — (none)
- Camera: `all` = `view(0, 1.2, 13.5)` → position [0, 7.52, 14.7], target [0, 0.5, 1.2]

**Step 7: `recheck` (at 73.5 s, runs to 83.5 s)**

- Caption: The checker tests the new result, and this time it passes.
- Notice: — (none)
- Highlight: `lead`, `checker`
- Tags: — (none)
- Camera: `all` = `view(0, 1.2, 13.5)` → position [0, 7.52, 14.7], target [0, 0.5, 1.2]

**Step 8: `end` (at 83.5 s, runs to 94.5 s)**

- Caption: Retries deal with the failures you can see, and a separate check catches the ones you cannot. Both cost extra tokens, which the meter shows.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `all` = `view(0, 1.2, 13.5)` → position [0, 7.52, 14.7], target [0, 0.5, 1.2]

---

### Lesson 9: Cost, and when not to

Teaching point: a team costs several times what one agent does on the same small job (180 vs 760 tokens; meter total 940), so use subagents only when a job is too big, splits cleanly, or needs an independent check.

Source comment: "As in lesson 1: the agent working alone is on the left, the team is on the right."

| Field | Value |
|---|---|
| id | `cost` |
| title | Lesson 9: Cost, and when not to |
| principle | Every extra agent costs tokens, so a team is only worth it when the job needs one. |
| takeaway | Every extra agent costs tokens, so use subagents only when a job is too big, splits cleanly, or needs a separate check. |
| duration | 99.5 s |
| lab | Lab 9, Count the cost. Go to the folder ~/swarm-labkit/labs/09-cost and follow its README. Then do the capstone in ~/swarm-labkit/labs/capstone. |
| layout.actionLaps | true |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 8 steps, 28 events |

Forms introduced: core plus tool (no new form).

Token arithmetic (as counted by the meter, consistent with the source comments "Alone: 180 tokens" and "The team: 760 tokens"): solo = 120 (tool_call) + 60 (context) = 180. Team = lead 120 + 80 (context) + briefs 60 + 60 + w1 120 + 60 + w2 120 + 60 + results 40 + 40 = 760. Total = 940. The captions/notices must state "180 tokens", "760 tokens" and "940". RESOLVED (from `sceneAt`): brief, result and message tokens are added to the receiving agent (`to`) when the packet arrives; tool-call, memory-read, retry, request and skill tokens go to the agent named in the event, also on arrival; `context_changed` adds `delta` to its agent at the event time. The meter counts only positive amounts.

#### Layout

No harnesses.

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `solo` | agent working alone | [-5.8, 0, 0.5] | — | 1000 | — |
| `lead` | orchestrator | [3, 0, -1.2] | true | 1000 | — |
| `w1` | subagent-1 | [0.6, 0, 2.4] | — | 500 | — |
| `w2` | subagent-2 | [5.4, 0, 2.4] | — | 500 | — |

#### Events

Source comments: "Alone: 180 tokens" (events 1–5), "The team: 760 tokens" (6–8), "First the fix" (9–17), "Then the check, which depends on the fix" (18 onward).

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 1 | agent_spawned | agent="solo" | — |
| 2 | 2.5 | agent_status_changed | agent="solo", status="working" | — |
| 3 | 9 | tool_call | agent="solo", tool="read file", tokens=120 | 1.4 |
| 4 | 12 | context_changed | agent="solo", delta=60 | — |
| 5 | 15 | agent_finished | agent="solo" | — |
| 6 | 19 | agent_spawned | agent="lead" | — |
| 7 | 20 | agent_status_changed | agent="lead", status="working" | — |
| 8 | 21 | context_changed | agent="lead", delta=120 | — |
| 9 | 23.5 | agent_spawned | agent="w1", parent="lead" | — |
| 10 | 28 | brief_sent | from="lead", to="w1", tokens=60 | 2 |
| 11 | 30.2 | agent_status_changed | agent="w1", status="working" | — |
| 12 | 30.2 | agent_status_changed | agent="lead", status="waiting" | — |
| 13 | 32 | tool_call | agent="w1", tool="read file", tokens=120 | 1.4 |
| 14 | 35 | context_changed | agent="w1", delta=60 | — |
| 15 | 37 | result_returned | from="w1", to="lead", tokens=40 | 2.2 |
| 16 | 39.4 | agent_finished | agent="w1" | — |
| 17 | 39.6 | agent_status_changed | agent="lead", status="working" | — |
| 18 | 41.5 | agent_spawned | agent="w2", parent="lead" | — |
| 19 | 43.5 | brief_sent | from="lead", to="w2", tokens=60 | 2 |
| 20 | 45.7 | agent_status_changed | agent="w2", status="working" | — |
| 21 | 45.7 | agent_status_changed | agent="lead", status="waiting" | — |
| 22 | 47.5 | tool_call | agent="w2", tool="read file", tokens=120 | 1.4 |
| 23 | 50.5 | context_changed | agent="w2", delta=60 | — |
| 24 | 55.5 | result_returned | from="w2", to="lead", tokens=40 | 2.2 |
| 25 | 57.9 | agent_finished | agent="w2" | — |
| 26 | 58.1 | agent_status_changed | agent="lead", status="working" | — |
| 27 | 60 | context_changed | agent="lead", delta=80 | — |
| 28 | 66 | agent_finished | agent="lead" | — |

#### Steps

Named views: `alone = view(-5.8, 0.5, 6.5)`, `both = view(0, 1, 13)`.

**Step 1: `small` (at 0 s, runs to 8 s)**

- Caption: Here is a small job: fix one spelling mistake in one file. A single agent starts on it.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `alone` = `view(-5.8, 0.5, 6.5)` → position [-5.8, 3.88, 7], target [-5.8, 0.5, 0.5]

**Step 2: `solo` (at 8 s, runs to 18 s)**

- Caption: It reads the file, makes the fix, and is done. The meter shows what that cost: 180 tokens.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `alone` = `view(-5.8, 0.5, 6.5)` → position [-5.8, 3.88, 7], target [-5.8, 0.5, 0.5]

**Step 3: `team` (at 18 s, runs to 27 s)**

- Caption: Now the same small job is given to a team. The orchestrator plans the work and starts a subagent to make the fix.
- Notice: — (none)
- Highlight: `lead`, `w1`
- Tags: — (none)
- Camera: `both` = `view(0, 1, 13)` → position [0, 7.26, 14], target [0, 0.5, 1]

**Step 4: `fix` (at 27 s, runs to 41 s)**

- Caption: The subagent starts with an empty context window, so it has to read the file for itself. It makes the fix and reports back.
- Notice: Watch the meter climb. The brief, the reading and the result all cost tokens.
- Highlight: `lead`, `w1`
- Tags: — (none)
- Camera: `both` = `view(0, 1, 13)` → position [0, 7.26, 14], target [0, 0.5, 1]

**Step 5: `check` (at 41 s, runs to 55 s)**

- Caption: Only now can a second subagent check the fix, because there was nothing to check before. It starts empty too, so it reads the same file again.
- Notice: The check depends on the fix, so the two cannot run at the same time.
- Highlight: `lead`, `w1`, `w2`
- Tags: — (none)
- Camera: `both` = `view(0, 1, 13)` → position [0, 7.26, 14], target [0, 0.5, 1]

**Step 6: `gather` (at 55 s, runs to 65 s)**

- Caption: The check passes. The spelling mistake is fixed, and the result is the same as the single agent's.
- Notice: — (none)
- Highlight: `lead`, `w1`, `w2`
- Tags: — (none)
- Camera: `both` = `view(0, 1, 13)` → position [0, 7.26, 14], target [0, 0.5, 1]

**Step 7: `compare` (at 65 s, runs to 79.5 s)**

- Caption: Same job, same result. One agent used 180 tokens, and the team used 760 tokens, which is more than four times as much.
- Notice: The meter shows 940 because it counts both: 180 and 760. Point at it to see what each agent used.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `both` = `view(0, 1, 13)` → position [0, 7.26, 14], target [0, 0.5, 1]

**Step 8: `rule` (at 79.5 s, runs to 99.5 s)**

- Caption: Use subagents when a job is too big for one context window, splits into separate parts, or needs an independent check. For a small job, one agent is cheaper and simpler.
- Notice: The meter counts each token once. A real agent reads its whole context window again on every lap of its loop, so long jobs cost more still.
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: `both` = `view(0, 1, 13)` → position [0, 7.26, 14], target [0, 0.5, 1]

---

### The every-event test script (`everyEvent.ts`)

Not a lesson and not in `lessons`. Source doc comment: "Not a lesson. A short script that uses every event type once or more, so tests (and, from M3, the eye) can check each one. Times are chosen so that events do not overlap unless overlap is the thing being shown." It is played at `?view=events` and used by tests outside this area (`validate.test.ts` requires `validateScript(everyEvent)` to return no problems; `ui/describe.test.ts` and `scene/sceneLabels.test.ts` sample it at specific times, e.g. 2.2, 3.4, 13.3, 15.5, 21.7).

Observation (verified by reading the events): despite its doc comment, it does not contain `harness_folded`, `request_received`, `answer_sent`, `skill_loaded`, `agent_turn` or `tools_granted` events; reproduce the event list exactly as given, not "every type". Its steps have no `camera`, and it has only 4 steps over 28 s, so it does not (and need not) meet the lesson rules below.

| Field | Value |
|---|---|
| id | `every-event` |
| title | Every event type |
| principle | A test script: every kind of event, one after another. |
| takeaway | Every event type has played. |
| duration | 28 s |
| lab | — (no lab field) |
| layout.actionLaps | — (not set; falsy) |
| layout.memory | — (not set) |
| layout.memoryDrop | — (not set; renderer default) |
| steps / events | 4 steps, 24 events |

#### Layout

Agents:

| id | name | position [x, y, z] | orchestrator | contextBudget | tools |
|---|---|---|---|---|---|
| `orchestrator` | orchestrator | [-2.4, 0, 0] | true | 1000 | — |
| `w1` | worker-1 | [-6.7, 0, 1.6] | — | 500 | — |
| `w2` | worker-2 | [1.9, 0, 1.6] | — | 500 | — |
| `pa` | peer-a | [5, 0, -2.6] | — | 500 | — |
| `pb` | peer-b | [6.8, 0, 1.6] | — | 500 | — |

Harnesses:

| id | label | around | shelf (name: kind, in order) | ports | caller | machine | extent |
|---|---|---|---|---|---|---|---|
| `peers` | "a test program" | `pa`, `pb` | — (none) | — | — | — | — |

#### Events

| # | t | type | fields | duration (explicit / default) |
|---|---|---|---|---|
| 1 | 0 | agent_spawned | agent="orchestrator" | — |
| 2 | 1 | agent_spawned | agent="w1", parent="orchestrator" | — |
| 3 | 1 | agent_spawned | agent="w2", parent="orchestrator" | — |
| 4 | 2 | brief_sent | from="orchestrator", to="w1", tokens=100 | (default 1.6) |
| 5 | 4 | agent_status_changed | agent="w1", status="working" | — |
| 6 | 4.5 | context_changed | agent="w1", delta=300 | — |
| 7 | 5 | tool_call | agent="w1", tool="search", tokens=50 | (default 1) |
| 8 | 6.5 | result_returned | from="w1", to="orchestrator", tokens=40, rawTokens=400 | (default 1.6) |
| 9 | 8.5 | agent_finished | agent="w1" | — |
| 10 | 9 | brief_sent | from="orchestrator", to="w2", tokens=60 | (default 1.6) |
| 11 | 11 | failure | agent="w2" | (default 1.2) |
| 12 | 12.5 | retry | agent="w2", attempt=1, tokens=60 | (default 1.6) |
| 13 | 14.5 | memory_write | agent="w2", key="notes" | (default 1.2) |
| 14 | 16 | memory_read | agent="orchestrator", key="notes", tokens=20 | (default 1.2) |
| 15 | 17.5 | conflict | agents=["w1", "w2"], key="notes" | (default 1.4) |
| 16 | 19 | agent_spawned | agent="pa" | — |
| 17 | 19 | agent_spawned | agent="pb" | — |
| 18 | 19.5 | handoff | to="pa" | (0: first baton appears) |
| 19 | 21 | message_sent | from="pa", to="pb", tokens=30 | (default 1.4) |
| 20 | 23 | handoff | from="pa", to="pb" | (default 1.2) |
| 21 | 25 | agent_status_changed | agent="orchestrator", status="waiting" | — |
| 22 | 26 | agent_finished | agent="w2", ok=false | — |
| 23 | 26.2 | harness_started | harness="peers" | — |
| 24 | 26.8 | harness_stopped | harness="peers" | — |

#### Steps

**Step 1: `delegate` (at 0 s, runs to 9 s)**

- Caption: The orchestrator starts two workers and sends the first a brief.
- Notice: — (none)
- Highlight: `orchestrator`, `w1`
- Tags: — (none)
- Camera: — (none set)

**Step 2: `fail` (at 9 s, runs to 14.5 s)**

- Caption: The second worker fails, then tries again.
- Notice: — (none)
- Highlight: `orchestrator`, `w2`
- Tags: — (none)
- Camera: — (none set)

**Step 3: `memory` (at 14.5 s, runs to 19 s)**

- Caption: Agents write to and read from shared memory. Two writes collide.
- Notice: — (none)
- Highlight: — (none; nothing dimmed)
- Tags: — (none)
- Camera: — (none set)

**Step 4: `peers` (at 19 s, runs to 28 s)**

- Caption: Two peers pass a message and hand over the baton.
- Notice: — (none)
- Highlight: `pa`, `pb`
- Tags: — (none)
- Camera: — (none set)

---

### Acceptance criteria (from `lessons.test.ts` and `find.test.ts`)

All 121 tests in `src/lessons/*.test.ts` and `src/timeline/validate.test.ts` passed on the current source (run with vitest). A rebuild must satisfy every rule below. Rules marked "each lesson" apply to all 11 entries of `lessons` (not to `everyEvent`).

Definitions used by the tests: a step "ends" at the next step's `at`, or at `duration` for the last step. "Forms" are the legend forms produced by `formsSeen(events, Infinity)` (from `timeline/forms.ts`, outside this area), with this mapping per event: `agent_spawned` → agent, context (+ delegation if it has a parent); `agent_status_changed` → its status (nothing for idle); `agent_finished` → done, or error if `ok === false`; `context_changed` → context, cost; `brief_sent` → brief, cost; `result_returned` → result, cost (+ summarising if `rawTokens > tokens`); `message_sent` → message, cost; `handoff` → handoff; `tool_call` → tool; `memory_write`/`memory_read` → memory; `conflict` → memory, conflict; `failure` → failure, error; `retry` → retry, brief; `harness_started` → harness; `harness_stopped`/`harness_folded` → none; `request_received` → brief, cost; `answer_sent` → result; `skill_loaded` → skill, cost; `agent_turn` → loop; `tools_granted` → access. Legend order of forms: harness, agent, working, waiting, done, error, context, delegation, brief, result, summarising, message, handoff, tool, skill, loop, access, memory, conflict, failure, retry, cost.

#### The lesson list

1. `lessons.map(id)` equals exactly: `reading-the-picture`, `orchestrators-and-subagents`, `why-subagents`, `the-brief`, `context-isolation`, `fan-out-fan-in`, `pipeline-vs-orchestrator`, `peer-swarms`, `shared-memory`, `failure-and-verification`, `cost`.
2. The lessons whose title does not start with `Introduction`, taken in order, have titles starting `Lesson 0: `, `Lesson 1: `, … `Lesson 9: ` (index i → `Lesson i: `).
3. `lessons[1].title` is exactly `Introduction: Harness, orchestrator and subagent`.

#### Each lesson

4. `validateScript(lesson)` returns no problems. The validator (in `timeline/validate.ts`, outside this area) checks, among other things: unique agent ids; harness `around` ids exist and are non-empty; no duplicate shelf names in a harness; an agent with `tools` is run by a harness with a shelf and each listed tool is on it; no event starts before 0 or ends (t + duration) after `duration`; every event names known agents; harness events name known harnesses, start once and stop only after starting; `request_received`/`answer_sent` name a harness with `ports: true` that runs that agent; `skill_loaded` names a shelf skill the agent may use; `tool_call` (when the agent has a shelf) names a shelf tool the agent may use; `tools_granted` needs a shelf; a `parent` is spawned before its child; an agent is spawned before any event uses it; a `handoff` with `from` comes from the current baton holder; a `retry` is for an agent that has a parent; there is at least one step; the first step starts at 0; steps are in strictly increasing `at`; no step starts after `duration`; every caption is non-empty and has at most 2 sentences (sentences counted by splitting on `/[.!?]+(?=\s+[A-Z]|\s*$)/` and dropping empty parts); every tag and highlight names a known agent.
5. `duration` is between 60 and 120 seconds inclusive.
6. Between 5 and 10 steps inclusive.
7. Every step has a `camera`, and every step is on screen at least 6 seconds (step end − `at` ≥ 6). Each step also leaves time to read: words in the caption plus notice, divided by the step's length, round to at most 180 a minute.
8. Every step except the last has at least one event with `at ≤ t < step end` ("no caption describes a still picture"; the last step may be a still comparison).
9. Every agent in a step's `highlight` is on screen (spawned and visible per `sceneAt`) at that step's end time.
10. The lesson ends settled: at `t = duration`, `sceneAt` has no packets in flight, no effects, and no agent with status `working` or `waiting`.
11. `principle` and `takeaway` are each exactly one sentence: the regex `/[.!?](\s|$)/g` matches exactly once.

#### One new idea per lesson (forms)

Core forms = agent, working, waiting, done, context, delegation, brief, result, cost.

12. Lesson 0 (`reading-the-picture`): its forms equal exactly the core forms (in legend order) and nothing else.
13. Introduction: forms beyond core are exactly, in order, harness, tool, skill, loop, access.
14. Introduction: step `caller` has tag `{ agent: 'main', text: 'their caller' }`, and the `brief_sent` events to `searcher` and to `tester` both have `t ≥` the `caller` step's `at`.
15. `layout.actionLaps` is falsy for Lesson 0 and the Introduction, and exactly `true` for every lesson after the Introduction (Lessons 1–9).
16. Introduction: steps `loop` and `recap` have different cameras, and the steps use at least 5 distinct cameras (by JSON equality).
17. Lesson 1: forms beyond core are exactly error; at the end, `solo` has fill > 1 (overflowed) and status `error`.
18. Lesson 2: no forms beyond core + error.
19. Lesson 3: forms beyond core + error are exactly summarising, tool.
20. Known set for Lessons 4–6 = core + error, summarising, tool. Lessons 4 and 5 add nothing beyond it.
21. Lesson 6: forms beyond that known set are exactly message, handoff.
22. Known set for Lessons 7–9 = core + error, summarising, message, handoff, tool. Lesson 7 adds exactly memory, conflict.
23. Lesson 8 adds exactly failure, retry.
24. Lesson 9 adds nothing.

#### What each lesson shows

25. Lesson 4: exactly 4 `brief_sent` events, all at the same `t`; 4 `result_returned` events at 4 distinct times; 0.5 s before the first result (in written order), exactly `w1`, `w2`, `w3`, `w4` are `working`.
26. Lesson 5: `s1`, `s2`, `s3` are spawned with no parent; the only orchestrator in the layout is `lead`; the spawn of `w2` is more than 1.6 s after the first `result_returned` to `lead`.
27. Lesson 6: no orchestrator in the layout; no `agent_spawned` has a parent; no `brief_sent` or `result_returned` events; at least 3 `handoff` events; at the end the baton holder is `tester`.
28. Lesson 1: at the end, `lead` has fill < 0.4.
29. Lesson 2: the `brief_sent` targets are `guesser` then `informed`; the second brief's tokens ≥ 8 × the first's; the first result's tokens > 4 × the second result's.
30. Lesson 3: just before the (first) `result_returned`, `first` has fill > 0.8; `lead`'s context used 5 s after the result minus just before it equals exactly the result's `tokens` (40).
31. Lesson 7: the first `memory_read` uses the same key as the first `memory_write`, by a different agent, at a later time; 3 s after the `conflict`, some memory entry is conflicted; at the end, no entry is conflicted.
32. Lesson 8: the first `retry` is for the agent of the `failure` and after it; the second `retry` is for a different agent and its `t` > (the first `result_returned` from `checker`).t + 1.6; at the end every agent's status is `done`.
33. Lesson 9: the total tokens of `solo` > 0, and (tokens of `lead` + `w1` + `w2`) / (tokens of `solo`) ≥ 4.
34. Lesson 9: the checker (`w2`) is spawned only after `w1` has finished, because the check depends on the fix. The concatenated text of all captions and notices contains `<solo total> tokens` (i.e. "180 tokens") and `<meter total − solo total> tokens` (i.e. "760 tokens").

#### Finding lessons (`find.test.ts`)

35. `findLesson(lessons, 'the-brief').id` is `the-brief`; `'3'` gives `context-isolation`; `'0'` gives `reading-the-picture`.
36. `'1'` gives `why-subagents` (not the Introduction); `'9'` gives `cost`; `'orchestrators-and-subagents'` gives `orchestrators-and-subagents`.
37. Each of `null`, `''`, `' '`, `'nope'`, `'99'`, `'-1'`, `'1.5'` gives `reading-the-picture`.
38. `lessonAfter(lessons, 'reading-the-picture')` is `orchestrators-and-subagents`; after `orchestrators-and-subagents` is `why-subagents`; after the last lesson is `undefined`; for `'nope'` is `undefined`.

#### Related rule outside this area

39. `validateScript(everyEvent)` returns no problems (`timeline/validate.test.ts`).

## 6. Lab runs and the lab kit

This section covers two halves of one feature:

- **A. The viewer's lab-run side** (`visualizer/src/live/`): how the browser viewer reads a *run file* recorded on the lab machine, turns it into the same kind of script the lessons use, and follows it live while it grows.
- **B. The lab kit** (`labkit/`): the `swarm` command (Python 3.9 standard library only), the run files it writes, the `swarm serve` web server, the plan-file runner, the fake "agent" shell scripts, nine labs plus a capstone, the optional Jupyter notebooks, and the tests.

The two halves meet at one thing: **the run file format**, one JSON object per line. Both sides are tested against the same file, `labkit/tests/contract.jsonl` (see "The shared contract file" at the end).

Target environment for the lab kit: Rocky Linux 9 learner machines, no internet, no root, stock Bash and coreutils, Python 3.9 standard library only. Nothing in the kit may use a third-party Python package or a Python feature newer than 3.9 (the code uses `typing.Dict`, `typing.List`, `typing.Optional`, `typing.Tuple`, not `X | None` or `list[str]` in runtime positions). The notebooks are the only optional part that needs something extra (Jupyter).

Throughout: **one token is one word.** Every token count in the kit is `len(text.split())` (Python's whitespace split), and every lab says so to the learner.

---

### Part A. The viewer's lab-run side (`visualizer/src/live/`)

Files: `runEvents.ts`, `pace.ts`, `layout.ts`, `runScript.ts`, `captions.ts`, `stream.ts`, `useRun.ts`, `RunPlayer.tsx`, `RunsList.tsx`, `live.test.ts`.

How it hangs together:

1. `App.tsx` routes `?run=NAME` to `<RunPlayer name=NAME />` (the landing page, with no query, contains `<RunsList />` under "My runs"). The 3D check (`canDraw`) runs first: with no WebGL the `NoWebGL` page is shown instead.
2. `RunPlayer` calls `useRun(name)`, which opens a server-sent-events stream to `api/runs/NAME/events` and feeds lines into `streamReducer`.
3. Each line is parsed by `parseRunLine` into a `RunEvent` `{ts, body, budget?, orchestrator?}`.
4. `scriptFromRun(events)` filters out unusable events, lays agents out (`layoutRun`), assigns display times (`paceRun`), and builds one captioned step per event (`captionFor`), with camera framing (`frameAgents`) and over-budget notices.
5. The resulting `RunScript` has the same shape as a lesson script (`layout`, `events`, `steps`, `duration`), so the existing timeline (`sceneAt`), playback store and renderer draw it unchanged.

#### A.1 Theme constants used by the lab-run side

From `visualizer/src/theme/timings.ts`:

```ts
live: { stagger: 1.2, maxGap: 3, leadIn: 0.5, batch: 0.05 }   // seconds
spawn: 0.5                                                    // seconds an agent takes to grow in
travel: { brief_sent: 1.6, result_returned: 1.6, message_sent: 1.4, handoff: 1.2, tool_call: 1.0,
          memory_write: 1.2, memory_read: 1.2, conflict: 1.4, failure: 1.2, retry: 1.6,
          /* lesson-only: */ request_received: 1.8, answer_sent: 1.8, skill_loaded: 1.6, agent_turn: 4, tools_granted: 3.5 }
```

Comment in the source: "Lab runs. Real scripts record events milliseconds or minutes apart, so the viewer re-spaces them: never closer than `stagger`, never further than `maxGap`, starting `leadIn` after the run opens." `batch` is "How long new lines are gathered before the scene is redrawn."

From `visualizer/src/theme/sizes.ts`:

```ts
live: {
  rootSpacing: 4.5,
  ringRadius: 4.8,
  innerRingScale: 0.6,      // a ring around a subagent is smaller
  perRing: 8,
  slotAngle: 45,            // degrees between neighbouring places on a ring
  ringStep: 0.75,           // each further ring is this much wider than the first
  camera: { min: 9, base: 6.5, perWidth: 0.8, perDepth: 1.1 },
  maxDots: 12,              // above this many steps, the transport shows a count instead of one dot per step (used in ui/Transport.tsx)
  memoryDrop: 4.1,          // shared memory sits this far below centre in a lab run
}
```

`durationOf(event)` (in `timeline/sceneAt.ts`): 0 if the event type is not in `timings.travel`; 0 for a `handoff` with no `from` (the first baton simply appears); otherwise `max(0, event.duration ?? timings.travel[type])`.

`view(x, z, distance)` (in `lessons/views.ts`): `SLOPE = 0.52`, `LOOK_HEIGHT = 0.5`; returns `{ position: [x, 0.5 + 0.52*distance, z + distance], target: [x, 0.5, z] }`. One fixed camera angle for all lessons and runs.

#### A.2 `runEvents.ts`: the run file line format and `parseRunLine`

**LESSON_ONLY.** Events that only lessons use, "to show the inside of a harness. A lab run never records them":

```ts
export const LESSON_ONLY = ['harness_started', 'harness_stopped', 'harness_folded', 'request_received',
  'answer_sent', 'skill_loaded', 'agent_turn', 'tools_granted'] as const;
```

The lab event types are the full timeline event union minus these. `EventBody` is a lab timeline event without its `t` and `duration` fields (the viewer decides when to show it).

**RunEvent** (one parsed line):

```ts
interface RunEvent {
  ts: number;            // seconds by the lab machine's clock; only gaps between events are used
  body: EventBody;       // {type, ...fields}
  budget?: number;       // agent_spawned only: tokens that fit in the agent's context window
  orchestrator?: boolean;// agent_spawned only
}
```

**A run file line** is one JSON object with `ts` (number, seconds since 1970 with millisecond precision as written by the kit), `type`, and the fields for that type. Example lines (from the contract file):

```json
{"ts":100.0,"type":"agent_spawned","agent":"lead","budget":400,"orchestrator":true}
{"ts":100.1,"type":"agent_spawned","agent":"w1","budget":200,"parent":"lead"}
{"ts":100.2,"type":"brief_sent","from":"lead","to":"w1","tokens":6}
```

**FIELDS table** (exact; "The lab kit writes exactly these names"):

| type | fields (kind) |
|---|---|
| `agent_spawned` | `agent` (agent), `parent` (agent?) — plus extras `budget`, `orchestrator` read separately |
| `agent_status_changed` | `agent` (agent), `status` (status) |
| `brief_sent` | `from` (agent), `to` (agent), `tokens` (count) |
| `result_returned` | `from` (agent), `to` (agent), `tokens` (count), `rawTokens` (count?) |
| `message_sent` | `from` (agent), `to` (agent), `tokens` (count) |
| `handoff` | `from` (agent?), `to` (agent) |
| `tool_call` | `agent` (agent), `tool` (text), `tokens` (count?) |
| `context_changed` | `agent` (agent), `delta` (number) |
| `memory_write` | `agent` (agent), `key` (text) |
| `memory_read` | `agent` (agent), `key` (text), `tokens` (count?) |
| `conflict` | `agents` (pair), `key` (text) |
| `failure` | `agent` (agent) |
| `retry` | `agent` (agent), `attempt` (count), `tokens` (count?) |
| `agent_finished` | `agent` (agent), `ok` (flag?) |

Kind checks:

| kind | accepts |
|---|---|
| `agent` | non-empty string |
| `agent?` | `undefined` or non-empty string |
| `count` | finite number `>= 0` |
| `count?` | `undefined` or count |
| `number` | finite number (may be negative; used by `delta`) |
| `text` | non-empty string |
| `status` | exactly `"idle"`, `"working"` or `"waiting"` |
| `flag?` | `undefined` or boolean |
| `pair` | array of exactly 2 non-empty strings |

**`parseRunLine(line: string): Parsed`** where `Parsed = {ok: true, event} | {ok: false, problem}`. It never throws. Steps and exact problem messages, in order:

1. `JSON.parse` fails → `This line is not valid JSON.` (an empty line also lands here).
2. Not a plain object (non-object, `null`, or array) → `This line is not an event.`
3. `type` is not a string or not an **own** key of FIELDS (`Object.hasOwn`, so `"toString"` is rejected) → `"<type>" is not a kind of event.` (with `String(type)` in the quotes, e.g. `"party" is not a kind of event.` or `"undefined" is not a kind of event.`).
4. `ts` is not a finite number → `The event has no time ("ts").`
5. For each field of that type in FIELDS order, if the check fails → `The "<field>" of this <type> event is missing or wrong.` Fields that are present are copied into `body`; absent optional fields are not added.
6. Anything else on the line (unknown keys, a `t` or `duration`) is dropped. Example: `{"ts":1,"type":"failure","agent":"a","t":99,"duration":50,"extra":true}` gives body `{type:'failure', agent:'a'}`.
7. For `agent_spawned` only: `budget` is kept if it is a finite number `> 0`; `orchestrator` is kept only if it is exactly `true`. For other types these keys are ignored.

#### A.3 `pace.ts`: re-spacing real timestamps

`paceRun(events: RunEvent[]): number[]` returns a display time (seconds from the start of the picture) for each event. Real gaps are kept where they can be followed: at least `stagger` (1.2 s) apart so a fast script does not flash past, at most `maxGap` (3 s) so nobody watches an empty scene. An agent never acts before what was sent to it has arrived. Each time depends only on earlier events, so a growing run never changes times already shown.

Who must be free (`actors`) and who becomes busy (`busy`) per event:

| type | actors | busy |
|---|---|---|
| `agent_spawned` | `[parent]` if any, else `[]` | `[agent]` |
| `brief_sent`, `result_returned`, `message_sent` | `[from]` | `[to]` |
| `handoff` | `[from ?? to]` | `[to]` |
| `conflict` | both `agents` | both `agents` |
| everything else | `[agent]` | `[agent]` |

Length of an event (how long it keeps its far end busy): `timings.spawn` (0.5) for `agent_spawned`, otherwise `durationOf({...body, t: 0})`.

Algorithm:

```
freeAt = map agent -> time
for i, event:
  if i == 0: t = leadIn (0.5)
  else:
    gap = event.ts - events[i-1].ts
    if gap is not finite: gap = stagger
    t = times[i-1] + min(maxGap, max(stagger, gap))     # a negative gap (clock went back) becomes stagger
  for actor in actors: t = max(t, freeAt[actor] ?? 0)
  end = t + length(event)
  for agent in busy: freeAt[agent] = max(freeAt[agent] ?? 0, end)
  times.push(t)
```

Consequences pinned by tests: same-instant events are `stagger` apart; a 2-second real gap stays 2 s; a 598-second gap becomes `maxGap`; a result cannot start before the brief to that worker has arrived (`times[3] >= times[2] + travel.brief_sent`); an orchestrator's briefs to two different workers are only `stagger` apart (the sender is not made busy by sending); times strictly increase.

#### A.4 `layout.ts`: rule-based placement and camera framing

`DEFAULT_BUDGET = 500` ("Matches the lab kit's default").

**`slotOffset(k, radius): [dx, dz]`** — the place of the k-th subagent (0-based) around its parent. Places are fixed: first front-left, second front-right, then outwards round the sides; a new, wider ring starts when one is full; adding a subagent never moves others.

```
ring  = floor(k / perRing)            # perRing = 8
place = k % perRing
side  = (place % 2 == 0) ? -1 : +1
degrees = side * (floor(place / 2) + 0.5) * slotAngle     # slotAngle = 45
angle = degrees in radians
r = radius * (1 + ring * ringStep)    # ringStep = 0.75
return [sin(angle) * r, cos(angle) * r]   # angle 0 points to the front (+z, towards the viewer)
```

So on the first ring the angles are −22.5°, +22.5°, −67.5°, +67.5°, −112.5°, +112.5°, −157.5°, +157.5°.

**`layoutRun(events): Layout`** — walks events in order; only the first `agent_spawned` for each name counts.

- No parent (or parent not yet placed): position `[roots * rootSpacing, 0, 0]` (4.5 units apart along x, left to right), depth 0, then `roots += 1`.
- With a placed parent: `slotOffset(parent.children, parent.depth === 0 ? ringRadius : ringRadius * innerRingScale)` (4.8 around a root, 2.88 around a subagent), then `parent.children += 1`, depth = parent depth + 1, position `[round(px + dx), 0, round(pz + dz)]` where `round` is to 3 decimals.
- Each agent: `{ id: name, name, position, contextBudget: event.budget ?? 500, orchestrator: true (only if the spawn said so) }`.
- Returns `{ agents, memoryDrop: 4.1, actionLaps: true }`. `actionLaps: true` means the timeline adds "laps of the agent loop" before each action, worked out from the run's events, as in lessons that ask for them (see the timeline section of this spec for how laps are drawn; `timings.lap = {lead: 2.4, shortest: 0.8, afterSpawn: 0.4}`).

**`frameAgents(agents, view)`** — a camera view that fits the given agents at the fixed lesson angle.

```
if no agents: return view(0, 0, camera.min)                    # min = 9
width = max(x) - min(x); depth = max(z) - min(z)
distance = max(9, 6.5 + 0.8*width, 6.5 + 1.1*depth)
return view(round3((maxX+minX)/2), round3((maxZ+minZ)/2), round3(distance))
```

#### A.5 `runScript.ts`: `scriptFromRun`

```ts
interface RunScript {
  layout: Layout;
  events: readonly TimelineEvent[];
  steps: readonly Step[];   // one step per event
  duration: number;
  dropped: number;          // events naming an agent that had not started
}
```

`scriptFromRun(run: RunEvent[])` is pure, and steady as a run grows (appending events never changes the layout, times or captions of earlier ones).

1. **Usable-event filtering.** Keep a set `started`. For `agent_spawned`: drop it if the agent already started, or if it names a parent that has not started; otherwise add the agent and keep it. For every other event: keep it only if every agent it names (`agentsIn`: `from`/`to`, `agent`, both of `agents`, `handoff` `to` plus `from` if present) has started. `dropped = run.length - usable.length`.
2. `layout = layoutRun(usable)`, `times = paceRun(usable)`, `events = usable.map((e, i) => ({...e.body, t: times[i]}))`.
3. **Steps**, one per event, index `i`:
   - `id: "e" + i`
   - `at: i === 0 ? 0 : event.t`
   - `caption: captionFor(body, orchestrator)`
   - `camera: frameAgents(layout.agents.slice(0, shown), view)` where `shown` counts `agent_spawned` events up to and including this one. "The camera steps back as the team grows, and only then."
4. **Overflow notices.** Track tokens held per agent. Tokens an event adds ("received"): `brief_sent`/`result_returned`/`message_sent` → `to` gets `tokens`; `context_changed` → `agent` gets `delta` (may be negative); `tool_call`/`memory_read`/`retry` → `agent` gets `tokens ?? 0`; others none. `after = max(0, before + tokens)`. Budget = the agent's `contextBudget` (or Infinity if unknown). When `before <= budget && after > budget` (the crossing moment, once), set `step.notice`:
   - if the event travels (`durationOf(event) > 0`): `When this arrives, <agent> holds <after> tokens, which is more than its budget of <budget>. Its ring overflows.`
   - otherwise: `<agent> now holds <after> tokens, which is more than its budget of <budget>. Its ring overflows.`
5. `duration = last ? last.t + maxGap : 0` (room for the last travelling event to finish; a test checks `maxGap` exceeds every lab travel time).

Empty input gives `{ layout: { agents: [], memoryDrop: 4.1, actionLaps: true }, events: [], steps: [], duration: 0, dropped: 0 }`.

#### A.6 `captions.ts`: caption wording (copy exactly)

Helper: `tokens(n)` = `"<n> token"` if n is 1, else `"<n> tokens"`.

| event | caption |
|---|---|
| `agent_spawned`, orchestrator | `<agent> starts. It is an orchestrator, an agent that hands out work to others.` |
| `agent_spawned`, no parent | `<agent> starts.` |
| `agent_spawned`, with parent | `<agent> starts as a subagent of <parent>.` |
| `agent_status_changed` | `<agent> is <status>.` with `idle` shown as `resting` (so: `is resting.`, `is working.`, `is waiting.`) |
| `brief_sent` | `<from> sends a brief of <tokens(tokens)> to <to>.` |
| `result_returned`, `rawTokens` present and `> tokens` | `<from> sums up <tokens(rawTokens)> of work in <tokens(tokens)> and returns that to <to>.` |
| `result_returned`, otherwise | `<from> sends its result of <tokens(tokens)> to <to>.` |
| `message_sent` | `<from> sends a message of <tokens(tokens)> to <to>.` |
| `handoff`, no `from` | `<to> holds the baton, so it is in charge.` |
| `handoff`, with `from` | `<from> hands the baton to <to>, which is now in charge.` |
| `tool_call` | `<agent> uses the tool <tool>.` |
| `context_changed`, `delta >= 0` | `<agent> reads <tokens(delta)> into its own context window.` |
| `context_changed`, `delta < 0` | `<agent> clears <tokens(-delta)> from its context window.` |
| `memory_write` | `<agent> writes the note <key> to shared memory.` |
| `memory_read` | `<agent> reads the note <key> from shared memory.` |
| `conflict` | `<a> and <b> both write the note <key> at the same moment, and their writes collide.` |
| `failure` | `<agent> fails.` |
| `retry` | `<agent> is asked to try again. This is retry number <attempt>.` |
| `agent_finished`, `ok === false` | `<agent> stops with an error.` |
| `agent_finished`, otherwise | `<agent> has finished.` |

Examples pinned by tests: `a sends a brief of 1 token to b.`; `a sums up 90 tokens of work in 3 tokens and returns that to b.`

#### A.7 `stream.ts`: run stream state and runs list parsing

```ts
interface RunStream {
  state: 'connecting' | 'live' | 'lost';   // not heard yet / connected / connection dropped
  events: readonly RunEvent[];
  skipped: number;        // lines that could not be read
  generation: number;     // goes up each time the run starts again, so the player goes back to the beginning
}
type StreamAction = {type:'opened'} | {type:'lines'; lines: string[]} | {type:'reset'} | {type:'lost'};
const emptyStream = { state: 'connecting', events: [], skipped: 0, generation: 0 };
```

`streamReducer`:

- `opened` → `{state:'live', events:[], skipped:0, generation: events.length > 0 ? generation+1 : generation}`. "Every connection sends the whole run from its first line, so start clean."
- `reset` → `{state:'live', events:[], skipped:0, generation: generation+1}`.
- `lost` → same stream with `state:'lost'` (events kept).
- `lines` → parse each line with `parseRunLine`; push good events, count bad ones in `skipped`; `state:'live'`.

`RunSummary = {name, events, modified (seconds since 1970, lab clock), current}`. `runsFromResponse(body)`: non-array → `[]`; drop items that are not objects or whose `name` fails `/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/`; `events`/`modified` default to 0 if not numbers; `current` is `current === true`.

`runAddress(name) = "?run=" + name`. `CURRENT_RUN = 'current'` ("whichever run was started last").

#### A.8 `useRun.ts`: following a growing run

- Opens `new EventSource("api/runs/" + encodeURIComponent(name) + "/events")`. The address is **relative**, "so it works wherever the lab kit serves the viewer from" (the Vite build uses `base: './'`).
- Batching: each `message` pushes `String(message.data)` into a waiting list; the first push starts a timer of `timings.live.batch * 1000` ms (50 ms); on timeout the whole list is dispatched as one `lines` action. "A run that already exists arrives as a burst of lines. Gather them, then draw once."
- `onopen` → drop pending lines and timer, dispatch `opened`.
- named event `reset` → drop pending lines, dispatch `reset`.
- `onerror` → dispatch `lost` (the browser reconnects by itself; on reconnect `onopen` fires and the server re-sends the whole file).
- Cleanup closes the source. Effect re-runs when `name` changes.

#### A.9 `RunPlayer.tsx`

- `stream = useRun(name)`; `script = useMemo(scriptFromRun(stream.events))`; a single playback store created once with `createPlayback({duration: 0, steps: []})`; `usePlaybackClock` and `useLessonKeys` (same keyboard controls as lessons).
- On every new script: if the generation changed, `seek(0)`; then `extend(script)` (replace duration and steps, keep the time); then if the learner was following (`playing` or `time >= duration`) or the run started again, and `script.duration > time`, `play()`. "If they paused or went back to look at something, leave them where they are."
- Title: `Your current run` when `name === 'current'`, else `Run: <name>`.
- Heading paragraphs: `This is your own run, drawn from what your scripts recorded. In the labs, one token is one word.`; a `role="status"` line:
  - connecting: `Connecting to the lab kit.`
  - lost: `The connection to the lab kit was lost. Check that swarm serve is still running in your terminal.`
  - live with 0 drawn events: `Connected. Nothing has been recorded in this run yet.`
  - else: `Connected. <n> event(s) recorded so far. New ones appear here as they happen.` (`1 event`, `2 events`)
- If `skipped + dropped > 0`: `<n> line(s) in the run file could not be drawn and were left out.`
- A link `All lessons and runs` to the home address.
- Card: with no steps, a caption panel with step label `Waiting` and text `Waiting for the first event. Run your lab script in the terminal and it will appear here.`; otherwise the normal `CaptionPanel` for the current step with noun `Event`.
- Uses the shared `PlayerFrame` with `noun="Event"`.
- Note: the notebooks open `?run=NAME&play=1`; `RunPlayer` does not read `play` (only `LessonPlayer` does), but a fresh run auto-plays anyway because at time 0 with duration 0 the learner counts as "following".

#### A.10 `RunsList.tsx` ("My runs" on the landing page)

- `fetch('api/runs')`; if the response is OK and JSON is an array, `runsFromResponse`; any failure leaves the state `null` ("No lab kit behind this page, which is normal when it is only showing the lessons").
- `null`: `Nothing here yet. When you do the labs in your terminal, each run you make will appear here, drawn with the same pictures as the lessons.`
- Otherwise: a link `Watch your current run live` to `?run=current` with the note `This always shows the run you started last, so you can leave it open while you work.`
- Empty list: `No runs yet. In your terminal, start one with swarm new my-run, or try the sample that came with the lab kit.` (`swarm new my-run` in `<code>`).
- Each run: a card linking to `?run=NAME`, showing the name and `<n> event(s) · <date> · current` (date via `toLocaleString(undefined, {dateStyle:'medium', timeStyle:'short'})` of `modified*1000`; ` · current` only for the current run). Order is the server's (newest first).

#### A.11 `live.test.ts`: pinned behaviours (Vitest)

It imports `../../../labkit/tests/contract.jsonl?raw` (Vite raw import) and splits it into lines.

- **parseRunLine**: every contract line parses; line 1 → `{ts:100, body:{type:'agent_spawned', agent:'lead'}, budget:400, orchestrator:true}`; line 6 body → `{type:'result_returned', from:'w1', to:'lead', tokens:2, rawTokens:300}`. These all fail with a non-empty problem and no throw: `''`, `'not json'`, `'[]'`, `'null'`, `{"type":"party","ts":1}`, brief with no tokens, spawn with no ts, status `"asleep"`, conflict with one agent, `{"type":"toString","ts":1}`. Unknown fields are dropped.
- **paceRun**: same-instant events `stagger` apart starting at `leadIn`; 2 s gap kept, 598 s gap becomes `maxGap`; no answer before the brief has arrived; fan-out briefs `stagger` apart; prefix-stability over the contract and strictly increasing times; clock going backwards gives `stagger`.
- **layoutRun**: lead at `[0,0,0]` with budget 300 and `orchestrator: true`; first two subagents front-left and front-right (mirror x, same positive z); default budget 500; prefix-stable with 14 workers, a second root and a grandchild; 19 agents all more than 2.5 apart; roots at `[0,0,0]`, `[4.5,0,0]`, `[9,0,0]`; slot `perRing-1` at radius 1 has length 1, slot `perRing` is further; `frameAgents` targets x 0 for one agent and `1.5*rootSpacing` for four roots, wider team further back, empty list equals `view(0,0,9)`.
- **captionFor**: every body gives a sentence starting lower-case, ending with `.`, at most two sentences, never containing `undefined` or `NaN`; the exact examples above; the orchestrator caption contains "orchestrator".
- **scriptFromRun**: the first 8 contract lines make a valid script (`validateScript` returns `[]`), with no drops, one step per event; at the end lead is `error`, w1 `done`, token total 11 (6+3+2), no packets in flight. The whole contract: no drops, valid, baton held by `peer`, memory `{visible:true, entries:[{key:'findings', writer:'w1', conflicted:true}]}`, tools `['search']`, w1 has 2 retries, and the conflict caption text is present. Duration = last t + maxGap and maxGap > every lab travel time. A `tool_call` gets a loop lap drawn just before it (agent `a` has a turn at `t-0.5`, none at `t+0.5`). Empty run result (above). Prefix-stable events and steps. Drops events for unknown agents (`failure` of `ghost`, duplicate spawn of `a`, spawn under `ghost`: 3 dropped). Over-budget notice exactly once, at the crossing step (`a now holds 160 tokens, which is more than its budget of 100. Its ring overflows.`), and the travelling wording for a result (`When this arrives, lead holds 50 tokens, which is more than its budget of 10. Its ring overflows.`). Camera changes between steps 0 and 1 and then stays the same while no new agent spawns.
- **streamReducer**: opened then lines with one broken line → 2 events, 1 skipped, generation 0; reset clears and bumps generation to 1; lost keeps events; opened after lost clears and bumps generation.
- **runsFromResponse**: keeps `lab-1` and `b` (with defaults), drops `../x`, `7`, `null`; non-array objects and HTML strings give `[]`.

---

### Part B. The lab kit (`labkit/`)

#### B.1 Folder layout

```
labkit/
  README.md            learner guide (install, sample, labs table, remote viewing, command table, plan files)
  DEVELOPING.md        developer commands
  .gitignore           dist/, __pycache__/, and the files learners make (see below)
  install.sh           per-user install, no root, no network
  build.sh             developer: build the viewer and pack dist/swarm-labkit.tar.gz
  bin/swarm            Bash launcher: finds the kit, starts python3 -m swarmkit
  lib/swarmkit/        __init__.py (__version__ = "0.1.0"), __main__.py, cli.py, runs.py, server.py, plan.py, run.py
  agents/              brief-worker.sh, count-errors.sh, reporter.sh, slow-worker.sh
  labs/                check-lib.sh, 01-overflow … 09-cost, capstone
  sample/              sample-run.sh, notes.txt, plan.json, briefs/worker-1.txt, briefs/worker-2.txt
  tools/               make_lab_data.py, make_notebooks.py
  notebooks/           src/*.py (sources), *.ipynb (generated), swarmlab.py, README.md, requirements.txt
  tests/               contract.jsonl, helpers.py, test_*.py, rocky9.sh
  dist/                build output (ignored by git)
```

`.gitignore` contents: `dist/`, `__pycache__/`, and "What a developer makes while trying the labs": `labs/*/work`, `labs/*/predict.txt`, `labs/*/explain.txt`, `labs/*/orchestrator.json`, `labs/*/peer-broken.sh`, `labs/*/writer-locked.sh`, `labs/*/my-team.sh`, `labs/*/decision.txt`, `labs/*/present.txt`, `labs/capstone/plan.json`, `labs/capstone/briefs/`.

Every `*.sh` in `labs/*/`, `labs/capstone/tools/`, `agents/`, `bin/swarm`, `install.sh`, `sample/sample-run.sh` must be executable (a test checks the labs ones). Scripts use `#!/usr/bin/env bash`; most use `set -euo pipefail` (exceptions noted per lab). The developer lints them with `shellcheck -x`.

#### B.2 Install and launch

**Learner install** (from `README.md`):

```bash
tar -xzf swarm-labkit.tar.gz -C ~
~/swarm-labkit/install.sh
swarm --help
```

**`install.sh`** (safe to re-run; no root; nothing downloaded):

1. `kit` = the folder of the (symlink-resolved) script; `bin=$HOME/.local/bin`; `runs=${SWARM_RUNS:-$HOME/swarm-runs}`.
2. If `python3` is missing: `python3 was not found on this machine, and the lab kit needs it. Ask your instructor for help.` (stderr, exit 1).
3. If Python < 3.9: `The lab kit needs Python 3.9 or newer, but this machine has <python3 --version>. Ask your instructor for help.`
4. If `$kit/site/index.html` is missing: `The viewer's files are missing from $kit/site. Unpack the lab kit again and run this script from inside it.`
5. `mkdir -p "$bin" "$runs"`; `chmod +x "$kit/bin/swarm"`; `ln -sfn "$kit/bin/swarm" "$bin/swarm"`.
6. If `"$bin/swarm" --version` fails: `The swarm command was installed but did not start. Ask your instructor for help.`
7. Prints `Installed swarm 0.1.0 from <kit>`, `Your runs will be kept in <runs>`, a blank line, then: if `$bin` is already on `PATH`, `Try it now:    swarm --help`; otherwise:

   ```
   One more step. Your terminal does not look in /home/USER/.local/bin for commands yet.
   Run these two lines once, then try: swarm --help

       echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
       source ~/.bashrc
   ```

   (The single quotes are deliberate so `$HOME`/`$PATH` reach `.bashrc` unexpanded.)

**`bin/swarm`**: resolves its own symlink with `readlink -f`, sets `kit` to two directories up, checks for `python3` (message: `swarm needs python3, which was not found on this machine. Ask your instructor for help.`), exports `SWARM_KIT="$kit"` and `PYTHONPATH="$kit/lib${PYTHONPATH:+:$PYTHONPATH}"`, then `exec python3 -m swarmkit "$@"`. `__main__.py` does `sys.exit(main(sys.argv[1:]))`.

**`build.sh`** (developer; needs Node.js unless `SKIP_VIEWER_BUILD=1`):

1. `(cd visualizer && npm ci && npm run build)` unless `SKIP_VIEWER_BUILD=1`.
2. Stage in a temp dir `swarm-labkit/`: copy `bin lib agents labs sample install.sh README.md`; copy `visualizer/dist` to `site`; copy `notebooks/*.ipynb`, `swarmlab.py`, `README.md`, `requirements.txt` into `notebooks/` (sources stay in the repo).
3. Remove `__pycache__`; remove learner-made files (`work predict.txt explain.txt orchestrator.json peer-broken.sh writer-locked.sh my-team.sh decision.txt present.txt`, `labs/capstone/plan.json`, `labs/capstone/briefs`).
4. `chmod +x` the scripts.
5. `tar --sort=name --owner=0 --group=0 --numeric-owner -czf dist/swarm-labkit.tar.gz -C "$stage" swarm-labkit` (reproducible contents). Prints `Built <path>`.

Note: the tarball does not include `tools/`, `tests/`, `DEVELOPING.md` or `notebooks/src/`. Unpacking again over an existing kit restores lab files but leaves learner-made files (README says so).

#### B.3 Runs: folder, naming, current run, file format (`runs.py`)

- **Runs folder**: `$SWARM_RUNS` if set and non-empty, else `~/swarm-runs`.
- **Run file**: `<runs>/<name>.jsonl`, one compact JSON object per line (`json.dumps(record, separators=(",", ":"))`), newline-terminated.
- **Name rule** (runs and agents): regex `^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$`. Message: `'<name>' cannot be used as a run name. Use letters, numbers, - and _ only, starting with a letter or number, at most 40 characters.` (or `as an agent name`).
- **Reserved**: `current` cannot be a run name: `'current' is a word the viewer keeps for itself. Choose another run name.`
- **Current run pointer**: file `<runs>/current` containing the name plus `\n`, written by `new_run`. `current_run()` returns `$SWARM_RUN` if set and non-empty, else the pointer's content (stripped). Errors: no name → `There is no run yet. Start one first: swarm new my-run`; bad name → name-rule message; file missing → `There is no run called '<name>'. Start it first: swarm new <name>`.
- **`new_run(name, replace=False)`**: checks name and reserved word; creates the folder; if the file exists and not replace → `A run called '<name>' already exists. Choose another name, or start it again with: swarm new <name> --replace`. It writes an empty `<runs>/.<name>.new` and `os.replace`s it onto `<name>.jsonl` — **always a brand-new file (new inode), never the old one emptied**, which is how the live stream detects a restart. Then writes the pointer.
- **`append(name, event)`**: record = `{"ts": round(time.time(), 3), **event}` (so `ts` is the first key), opens in append mode, takes `fcntl.flock(LOCK_EX)`, writes the line, flushes. Safe with many scripts at once (a test runs 12 concurrent `swarm status` commands and checks 13 whole lines).
- **`read_events(name)`**: each line through `json.loads`; lines that fail are skipped silently ("A line someone edited by hand. The viewer reports it; recording carries on."); non-dict values skipped.
- **Agents in a run**: the set of `agent_spawned` events by `agent`. Any event naming an unknown agent fails with `No agent called '<agent>' has been spawned in run '<run>'. Spawn it first: swarm spawn <agent>`.
- **Statuses**: `idle`, `working`, `waiting`. **Default budget**: 500.
- **Counting words**: `len(text.split())`.
- Nothing is appended when a command fails validation (tests check the file is unchanged).

Error output: every `SwarmError` is printed as one line `swarm: <message>` on stderr with exit code 1, never a traceback. Example: `swarm spawn lead` with no run gives `swarm: There is no run yet. Start one first: swarm new my-run`.

#### B.4 The `swarm` command (`cli.py`): every subcommand

Parser: `prog="swarm"`, description `Records what the lab scripts do, so the viewer can draw it.`, `--version` prints `swarm 0.1.0`. No subcommand prints help and exits 0. The help epilog:

```
examples:
  swarm new my-run                     start a run called my-run
  swarm spawn lead --orchestrator      an agent that hands out work
  swarm spawn worker-1 --parent lead   a subagent of lead
  swarm brief worker-1 brief.txt       lead sends worker-1 the text in brief.txt
  swarm result worker-1 out.txt        worker-1 sends back the text in out.txt
  swarm finish worker-1                worker-1 is done
  swarm show                           what the run adds up to
  swarm check plan.json                check a plan file for mistakes
  swarm run plan.json                  run a plan file
  swarm serve                          show your runs in the browser

In the labs, one token is one word.
```

File arguments: a path, or `-` to read standard input. Missing file → `The file '<source>' does not exist. Check the name and the folder you are in.` Files are read with `errors="replace"`.

All recording commands append to the current run (see B.3). In the examples `T` stands for the timestamp, e.g. `1765000000.123`.

| Command | Checks | Line appended |
|---|---|---|
| `swarm new NAME [--replace]` | name rule, reserved, exists | none (creates empty file). Prints `Started run 'NAME'. Events will be recorded in <path>` |
| `swarm spawn AGENT [--parent P] [--orchestrator] [--budget N]` | name rule; not already spawned (`An agent called 'X' is already in run 'R'. Each agent needs its own name.`); budget > 0 (`A budget must be a whole number above 0, but N was given.`); parent must exist | `{"ts":T,"type":"agent_spawned","agent":"w1","budget":200,"parent":"lead"}`; key order `type, agent, budget, parent?, orchestrator?`; `"orchestrator":true` only with the flag; budget default 500 |
| `swarm brief AGENT FILE [--from SENDER]` | AGENT exists; SENDER exists if given; otherwise AGENT's parent, or error `'AGENT' has no parent, so say who the other agent is with --from NAME.` | `{"ts":T,"type":"brief_sent","from":"lead","to":"w1","tokens":6}` |
| `swarm result AGENT FILE [--to RECEIVER] [--raw N]` | as brief, with `--to` | `{"ts":T,"type":"result_returned","from":"w1","to":"lead","tokens":2,"rawTokens":300}`; `rawTokens` only if `--raw` given and greater than tokens |
| `swarm read AGENT FILE` | AGENT exists | `{"ts":T,"type":"context_changed","agent":"w1","delta":3}` |
| `swarm status AGENT {idle,working,waiting}` | argparse choices; AGENT exists | `{"ts":T,"type":"agent_status_changed","agent":"w1","status":"working"}` |
| `swarm finish AGENT [--failed]` | AGENT exists | `{"ts":T,"type":"agent_finished","agent":"w1"}`; with `--failed`: `...,"ok":false}` |
| `swarm message FROM TO FILE` | both exist; not the same (`'X' cannot send a message to itself. Name two different agents.`) | `{"ts":T,"type":"message_sent","from":"w1","to":"peer","tokens":4}` |
| `swarm handoff AGENT [--from SENDER]` | AGENT exists; SENDER exists and differs (`'AGENT' already holds the baton. Hand it to a different agent.`) | `{"ts":T,"type":"handoff","to":"w1"}` or `{"ts":T,"type":"handoff","to":"peer","from":"w1"}` |
| `swarm note AGENT KEY` | AGENT exists; key check | `{"ts":T,"type":"memory_write","agent":"w1","key":"findings"}` |
| `swarm recall AGENT KEY [FILE]` | AGENT exists; key check | `{"ts":T,"type":"memory_read","agent":"peer","key":"findings","tokens":3}`; `tokens` only if FILE given |
| `swarm conflict FIRST SECOND KEY` | both exist; different (`A conflict needs two different agents.`); key check | `{"ts":T,"type":"conflict","agents":["w1","peer"],"key":"findings"}` |
| `swarm tool AGENT TOOL [FILE]` | AGENT exists; TOOL passes the key check | `{"ts":T,"type":"tool_call","agent":"peer","tool":"search","tokens":2}`; `tokens` only if FILE given |
| `swarm fail AGENT` | AGENT exists | `{"ts":T,"type":"failure","agent":"w1"}` |
| `swarm retry AGENT ATTEMPT [FILE]` | AGENT exists; ATTEMPT int ≥ 1 (`A retry number must be 1 or more, but N was given.`) | `{"ts":T,"type":"retry","agent":"w1","attempt":1,"tokens":6}`; `tokens` only if FILE given |
| `swarm runs` | — | none. Prints `NAME: N events` per run (newest first), with `  (current)` after the current one; or `No runs yet. Start one with: swarm new my-run` |
| `swarm show [RUN] [--plain]` | see B.5 | none |
| `swarm check PLAN` | see B.7 | none |
| `swarm run PLAN` | see B.8 | many |
| `swarm serve [--port N] [--all-interfaces]` | see B.6 | none |

Key check (for note names and tool names): `The name of a note must be 1 to 40 characters on one line, for example: findings` if the key is blank after stripping, longer than 40, or contains a newline.

Help strings (for argparse): new `start a new run` (`--replace`: `start again if a run with this name exists`); spawn `an agent starts` (`--parent`: `the agent that started this one`; `--orchestrator`: `this agent hands out work to others`; `--budget`: `how many words fit in its context window (default 500)`); brief `a brief is sent to an agent` (agent `who receives the brief`, file `the brief's text, or - to read it from a pipe`, `--from` `who sends it (default: the agent's parent)`); result `an agent sends back a result` (`--to` `who receives it (default: the agent's parent)`, `--raw` `how many words the full work was, if this result is a summary of it`); read `an agent reads something into its own context window`; status `an agent is working, waiting or idle`; finish `an agent is done` (`--failed` `it stopped with an error`); message `one agent sends another a message` (first positional shown as `from`); handoff `the baton moves to an agent, which is now in charge` (`--from` `who hands it over (leave out when the baton starts here)`); note `an agent writes a note to shared memory`; recall `an agent reads a note from shared memory`; conflict `two agents wrote the same note at the same moment`; fail `an agent fails`; retry `an agent is asked to try again` (attempt `which retry this is: 1 for the first`); tool `an agent uses a tool` (file `what the tool gave back, or - to read it from a pipe`); runs `list your runs`; show `what a run adds up to: each agent and the tokens it holds` (`--plain` `tab-separated lines, for scripts`); check `check a plan file`; run `run a plan file: start its agents and record what they do`; serve `show your runs in the browser` (`--all-interfaces` `let other computers on the network reach the viewer`).

#### B.5 `swarm show` and `summarise`

`swarm show` with no RUN uses the current run; with RUN it checks the name and existence (`There is no run called 'RUN'. See your runs with: swarm runs`).

`summarise(name)` (mirrors the viewer's token sums: tokens count for whoever receives or reads them):

- Agents are created on their first `agent_spawned`: `{name, parent ("" if none), budget (default 500), held: 0, status: "idle"}`.
- `brief_sent`/`result_returned`/`message_sent` add `tokens` to `to`; `context_changed` adds `delta` to `agent`; `tool_call`/`memory_read`/`retry` add `tokens` (default 0) to `agent`. `held = max(0, held + tokens)`. `total` adds only positive amounts, and only for known agents.
- Status: `agent_status_changed` sets it; `agent_finished` sets `done`, or `error` if `ok` is `false`; `failure` sets `error`; `retry` sets `idle`.
- `seconds = round(max(ts) - min(ts), 1)`; `events = number of parsed lines`.

Table output:

```
Run r: 7 events over 0.0 seconds

agent  holds  budget  status
lead       2     100  idle
w1        63      50  done   OVER BUDGET by 13

The whole run used 65 tokens. In the labs, one token is one word.
```

(Name column width = max(len(names), 5); `holds` and `budget` right-aligned width 6; `   OVER BUDGET by N` appended when held > budget.)

`--plain` output (tab-separated), used by lab `check.sh` scripts:

```
run	r	7	0.0	65
agent	lead	-	100	2	idle
agent	w1	lead	50	63	done
```

Fields: `run NAME EVENTS SECONDS TOTAL`, then `agent NAME PARENT-or-- BUDGET HELD STATUS`.

#### B.6 `swarm serve` (`server.py`)

- `ThreadingHTTPServer` subclass with `daemon_threads = True`, `allow_reuse_address = True`, and a `stopping` flag. Handler is `SimpleHTTPRequestHandler` with `directory=site`, `server_version = "swarm"`, request logging silenced.
- **Interface**: `127.0.0.1` by default; `0.0.0.0` with `--all-interfaces`. **Port**: `--port`, default 8000.
- **Static site location**: `$SWARM_SITE` if set, else `$SWARM_KIT/site` (`SWARM_KIT` is set by `bin/swarm`; fallback `./site`). If `site/index.html` is missing: `The viewer's files are missing from <site>. Install the lab kit again with install.sh.`
- Port in use (`OSError` on bind): `Port N is already in use, perhaps by another swarm serve. Stop that one, or pick another port: swarm serve --port N+1`.
- Startup text (flushed line by line):

  ```
  The viewer is running. Open this address in your browser:

      http://localhost:8000/

  Only this machine can reach it. If your browser is on another computer, see the README (SSH port forwarding).

  Leave this running while you work. Press Ctrl+C to stop it.
  ```

  With `--all-interfaces` the middle line is replaced by `It can also be reached from other computers at http://<hostname>:<port>/` and `Anyone who can reach this machine on the network can see your runs.` followed by a blank line. Ctrl+C prints `\nStopped.`; `finally` sets `stopping = True` and closes the server; exit 0.

**Endpoints** (`do_GET`, path split on `/` with empty parts dropped; query string ignored):

| Path | Response |
|---|---|
| `/api/runs` | `200`, `application/json`, `Cache-Control: no-store`, body = `list_runs()`: `[{"name":"one","events":1,"modified":1765000000.123,"current":true}, ...]` newest first (by file mtime descending, then name). `events` counts non-blank lines. Files whose stem fails the name rule are skipped. Missing runs folder → `[]`. |
| `/api/runs/NAME/events` | Live stream (below). Unknown or invalid NAME (other than `current`) → `404` JSON `{"problem": "There is no run called 'NAME'."}` |
| any other `/api/...` | `404` JSON `{"problem": "There is nothing at this address."}` |
| anything else | static file from the site folder (standard library behaviour; paths cannot escape the folder, `/../../etc/passwd` → 404) |

**Live stream mechanism** (server-sent events by polling the file):

- Headers: `200`, `Content-Type: text/event-stream`, `Cache-Control: no-store`.
- Loop until `server.stopping`, every `POLL_SECONDS = 0.2`:
  - Resolve the file: for `current`, read the pointer file each time (so it follows whichever run was started last); a name failing the rule resolves to nothing.
  - `stat` it; identity = `(path, inode)` or none.
  - If identity differs from the watched one, or the file is now smaller than the offset already sent: if something was being watched, send `event: reset\ndata: {}\n\n`; then start over at offset 0 with no pending bytes.
  - If the file grew: read from the offset, split `pending + chunk` on `\n`, keep the last (possibly half-written) piece as pending, and send each non-blank complete line as `data: <line>\n\n` (decoded UTF-8 with replacement).
  - If nothing was sent for more than `KEEP_ALIVE_SECONDS = 15`, send the comment `: still here\n\n` (also detects a closed tab).
- `BrokenPipeError`/`ConnectionResetError` end the loop quietly.
- Every new connection starts at offset 0, so it sends the whole file first, then new lines as they appear. Opening `/api/runs/current/events` before any run exists returns 200 and waits.

Example stream:

```
data: {"ts":1765000000.101,"type":"agent_spawned","agent":"lead","budget":300,"orchestrator":true}

data: {"ts":1765000000.205,"type":"agent_status_changed","agent":"lead","status":"working"}

event: reset
data: {}

data: {"ts":1765000100.001,"type":"agent_spawned","agent":"lead","budget":300,"orchestrator":true}
```

**Viewing from another computer** (README): Option 1, SSH port forwarding: `ssh -L 8000:localhost:8000 your-name@lab-machine`, then `swarm serve` in that session and open `http://localhost:8000/` locally. Option 2 (needs an administrator): `sudo firewall-cmd --add-port=8000/tcp`, then `swarm serve --all-interfaces`, open `http://LAB-MACHINE:8000/`, close later with `sudo firewall-cmd --remove-port=8000/tcp`. If 8000 is taken: `swarm serve --port 8001`.

#### B.7 Plan files and `swarm check` (`plan.py`)

**Format.** A JSON object. Allowed top-level keys: `run`, `shape`, `input`, `agents`, `verify`. Agent keys: `name`, `parent`, `orchestrator`, `budget`, `brief`, `command`. Verify keys: `name`, `budget`, `command`. Shapes: `pipeline`, `orchestrator`. File paths are relative to the plan's folder.

A plan with no shape only lists a team (the sample):

```json
{
  "run": "sample",
  "agents": [
    {"name": "lead", "orchestrator": true, "budget": 300},
    {"name": "worker-1", "parent": "lead", "budget": 200, "brief": "briefs/worker-1.txt"},
    {"name": "worker-2", "parent": "lead", "budget": 200, "brief": "briefs/worker-2.txt"}
  ]
}
```

A runnable plan has `shape`, `input` and a `command` per working agent:

```json
{
  "run": "my-run",
  "shape": "pipeline",
  "input": "data/log.txt",
  "agents": [
    {"name": "finder", "budget": 600, "command": "grep ERROR", "brief": "briefs/finder.txt"},
    {"name": "counter", "budget": 100, "command": "wc -l"}
  ],
  "verify": {"name": "checker", "budget": 100, "command": "grep -q '[0-9]'"}
}
```

**Line numbers.** After `json.loads` succeeds, a small tokenizer (regex `\s*("(?:[^"\\]|\\.)*"|[{}\[\]:,]|[^\s{}\[\]:,"]+)`, DOTALL) re-walks the text, recording for each value the line it starts on and, for objects, the line of each key. Strings with brackets and escaped quotes do not throw line numbers off (tested). Every problem starts `Line N: ` and contains ` Fix: `.

**Output** of `swarm check PLAN`:

```
PLAN has 2 problems:

  Line 7: the parent "led" is not an agent listed above "worker-1". Fix: check the spelling, and list the parent before its subagents.
  Line 8: ...

Fix these and run the check again.
```

(exit 1; "1 problem" singular) or `PLAN looks good: SUMMARY.` (exit 0). PLAN is printed as typed.

Summaries: no shape → `N agent(s), K of them an orchestrator` or `N agent(s), no orchestrator` (e.g. `2 agents, 1 of them an orchestrator`; sample: `3 agents, 1 of them an orchestrator`). Pipeline → `a pipeline of N agent(s)`. Orchestrator → `an orchestrator with W worker(s)` with W = agents − 1. Either shape plus `, then a verify step` if `verify` exists.

**Checks, in order, with exact messages:**

1. File cannot be read: `The file <path> could not be opened. Fix: check the name and the folder you are in.` (no `Line` prefix; only this one).
2. JSON syntax error (only one problem reported, then stop):
   - Error position at/after the end of the trimmed text and not "Unterminated": `Line <last line>: the plan ends too early, so a closing bracket is missing. Fix: make sure every { has its } and every [ has its ], and that the last line is a } by itself.` (an empty file gives Line 1).
   - Otherwise by the `json` error message, `Line <lineno>: <what>. Fix: <fix>.`:

     | json message contains | what | fix |
     |---|---|---|
     | `Expecting ',' delimiter` | something is missing just before this point, usually a comma at the end of the line above | add the missing comma |
     | `Expecting property name` | a name in double quotes was expected here, which usually means there is an extra comma just before it | remove the extra comma, or put the name in double quotes like "name" |
     | `trailing comma` | there is an extra comma just before this point | remove the extra comma |
     | `Expecting ':' delimiter` | a colon is missing between a name and its value | write it like "name": "value" |
     | `Expecting value` | a value is missing or misspelt here, or there is an extra comma just before it | add the value, or remove the extra comma. The words true and false are written in small letters without quotes |
     | `Unterminated string` | a piece of text starts with a double quote but never ends | add the closing double quote " |
     | `Invalid control character` | a piece of text runs over the end of the line | close it with a double quote " on the same line |
     | `Extra data` | there is extra text after the plan has ended | remove everything after the final closing bracket |
     | `Invalid \escape` | a backslash \ is used in a way JSON does not allow | use a forward slash / in file paths |
     | anything else | `Line N: this is not valid JSON (<msg>). Fix: compare this line with the example plan.` | |
3. Root not an object: `Line N: a plan must start with a curly bracket { and end with }. Fix: wrap the plan in curly brackets.` (stop).
4. Unknown top-level keys: `Line N: "<key>" is not something a plan can have. Fix: did you mean "<close>"?` (closest match by `difflib.get_close_matches`, n=1) or `Fix: use only: run, shape, input, agents, verify.` Same pattern for agents (`an agent`) and verify (`the verify step`).
5. `run` not a valid, non-reserved name: `Line N: the run name <json> cannot be used. Fix: Use letters, numbers, - and _ only, starting with a letter or number, at most 40 characters.`
6. Unknown `shape`: `Line N: the shape <json> is not one this kit knows. Fix: did you mean "pipeline"?` or `Fix: write "shape": "pipeline" or "shape": "orchestrator".` (shape is then treated as absent for later checks).
7. `input` not a non-empty string: `Line N: "input" must be a file path in double quotes. Fix: write it like "input": "data/log.txt".`; missing file: `Line N: the input file "<x>" does not exist. Fix: correct the path. Paths start from the folder the plan is in.`
8. If `shape` key present: no `input` → `Line <root>: a plan with a shape needs an input file for the first agent to read. Fix: add "input": "data/your-file.txt".`; no `run` → `Line <root>: a plan with a shape needs a run name. Fix: add "run": "my-run".`
9. No `agents`: `Line N: the plan has no list of agents. Fix: add "agents": [ ... ] with at least one agent.` (stop). Not a non-empty list: `Line N: "agents" must be a list in square brackets with at least one agent. Fix: write it like "agents": [{"name": "lead", "budget": 400}].` (stop).
10. Each agent (index i, label `agent i+1` until a valid name is known, then `"name"`):
    - Not an object: `Line N: agent <i+1> is <kind>, but each agent must be a group in curly brackets. Fix: write it like {"name": "worker-1", "budget": 200}.` where kind is `true or false` / `a group in curly brackets { }` / `a list in square brackets [ ]` / `text in double quotes` / `null` / `a number`.
    - No name: `Line N: agent <i+1> has no name. Fix: add "name": "worker-<i+1>".`; bad name: `Line N: the name <json> cannot be used. Fix: <NAME_RULE>`; duplicate: `Line N: the name "<x>" is already used on line <M>. Fix: give each agent its own name.`
    - No budget: `Line N: <label> has no budget. Fix: add "budget": 200 (the number of words it can hold).`; bad (bool, non-int, ≤ 0): `Line N: the budget of <label> is <json>, but it must be a whole number above 0 without quotes. Fix: write it like "budget": 200.`
    - `orchestrator` not a bool: `Line N: "orchestrator" must be true or false without quotes. Fix: write "orchestrator": true.`
    - `parent` not a string: `Line N: the parent of <label> must be the name of another agent in double quotes. Fix: write it like "parent": "lead".`; equals own name: `Line N: <label> is listed as its own parent. Fix: name a different agent, or remove this line.`; not listed earlier: `Line N: the parent "<p>" is not an agent listed above <label>. Fix: check the spelling, and list the parent before its subagents.`
    - `brief` not a non-empty string: `Line N: the brief of <label> must be a file path in double quotes. Fix: write it like "brief": "briefs/worker-1.txt".`; missing: `Line N: the brief file "<b>" does not exist. Fix: create the file, or correct the path. Paths start from the folder the plan is in.`; too long: `Line N: the brief "<b>" has <w> words, which is more than the budget of <budget> for <label>. Fix: shorten the brief, or raise the budget.`
    - Command check (also used for verify, label `the verify step`): if `command` present: not a non-empty string → `Line N: the command of <label> must be a shell command in double quotes. Fix: write it like "command": "grep ERROR".`. Take the first word with `shlex.split` (quoting errors are skipped: "Running the plan will tell"). If it contains `/`: file missing → `Line N: the command of <label> starts with "<first>", but there is no such file. Fix: correct the path. Paths start from the folder the plan is in.`; not executable → `Line N: the file "<first>" exists but may not be run. Fix: give it permission with: chmod +x <first>`. Otherwise if `shutil.which(first)` is None → `Line N: the command of <label> starts with "<first>", which is not a command this machine has. Fix: check the spelling.` plus, if `tools/<first>` exists next to the plan, ` There is a file called "<first>" in the tools folder: write "tools/<first>".`
    - The agent's name is recorded as "seen" (with its line) only after its own checks, so a parent must appear earlier.
11. Shape rules (only if the shape is known), looking at well-formed agents:
    - pipeline: any orchestrator → `Line N: a pipeline has no orchestrator, but "<x>" is marked as one. Fix: remove "orchestrator": true, or change the shape to "orchestrator".`; any parent → `Line N: in a pipeline no agent has a parent, because each one just passes its result to the next. Fix: remove the "parent" of "<x>".`
    - orchestrator: none marked → `Line N: the shape is "orchestrator", but no agent is marked as the orchestrator. Fix: add an agent like {"name": "lead", "orchestrator": true, "budget": 400} as the first in the list.`; lead not first → `Line N: the orchestrator must be the first agent in the list, because it starts the others. Fix: move "<lead>" to the top of the list.`; extra leads → `Line N: only one agent can be the orchestrator, but "<x>" is marked as one too. Fix: remove "orchestrator": true from "<x>".`; lead with command → `Line N: the orchestrator hands out work and does none itself, so it has no command. Fix: remove the "command" of "<lead>".`; a parent other than the lead → `Line N: every worker in this shape is started by the orchestrator, "<lead>". Fix: change the parent of "<x>" to "<lead>", or remove the line.`
    - both: no non-lead agents → `Line N: the plan has no agent that does any work. Fix: add an agent with a "command".`; a worker with no command → `Line N: "<x>" has no command, so it would have nothing to do. Fix: add "command": "..." with the shell command it runs.`
12. Verify (if present): not an object → `Line N: "verify" is <kind>, but it must be a group in curly brackets. Fix: write it like "verify": {"name": "checker", "budget": 200, "command": "./check.sh"}.`; unknown keys; no name → `Line N: the verify step has no name. Fix: add "name": "checker".`; bad name; name already used → `Line N: the name "<x>" is already used on line <M>. Fix: give the verify step its own name, such as "checker".`; no budget → `Line N: the verify step has no budget. Fix: add "budget": 200 (the number of words it can hold).`; bad budget → `Line N: the budget of the verify step is <json>, but it must be a whole number above 0 without quotes. Fix: write it like "budget": 200.`; no command → `Line N: the verify step has no command. Fix: add "command": "..." with the shell command that checks the result.`; then the command check.

The check cannot tell whether agents are in a sensible order; running the plan shows that.

#### B.8 `swarm run` (`run.py`)

`swarm run PLAN`:

1. Runs the check. Problems → `PLAN has N problem(s), so it cannot be run yet. See them with: swarm check PLAN` (exit 1, nothing recorded). No `shape` → `PLAN has no shape, so it cannot be run. Add "shape": "pipeline" or "shape": "orchestrator".`
2. Reads `input` (relative to the plan folder), then `new_run(run, replace=True)` (an existing run with that name is started again from nothing). Prints `Started run 'RUN' as a pipeline.` or `... as an orchestrator with workers.`
3. **Running a command**: `bash -o pipefail -c COMMAND`, working directory = plan folder, standard input = the data, standard output captured (stderr goes straight to the terminal), environment plus `SWARM_RUN=<run>`. After each command it sleeps `$PAUSE` seconds (default 1) so each step can be followed in the viewer. A non-zero exit is a failure: prints `<name> failed: its command stopped with exit code <code>. The command was: <command>`.
4. **Pipeline** (events in order):
   - spawn every agent (no parent, not orchestrator, plan budget);
   - for each agent: if it has a `brief`, `read` (context_changed) the brief text; the first agent `read`s the input; each later one gets `result_returned` from the previous agent with the data, then the previous agent is `agent_finished`; `status working`; run the command; on failure `failure` + `agent_finished ok:false` and stop; on success print `<name> read <input> (<n> words) and produced <m> words.` or `<name> was passed <n> words by <prev> and produced <m> words.`;
   - verify (if any): spawn checker with no parent; `result_returned` last agent → checker with the data; `status working`; run its command; verdict = trimmed stdout, or `The result passed the check.` / `The result did not pass the check.`; on fail `failure`; `agent_finished` (ok false if failed); print `<checker> checked the result: <verdict>`;
   - finally `agent_finished` for the last agent.
5. **Orchestrator**:
   - spawn lead (orchestrator), `status lead working`;
   - for each worker: spawn with parent lead; brief text = the brief file, or the default `Do your part of the job and send me the result.` (11 words); the first worker is sent the brief only, later ones are sent `brief + "\n" + result so far`; `brief_sent` lead→worker; `status lead waiting`; `status worker working`; the first worker also `read`s the input; the command gets the data (not the brief) on stdin; on failure `failure`, worker finished false, lead finished false, stop; on success `result_returned` worker→lead, worker finished, `status lead working`, print `<name> read <input> (<n> words) and returned <m> words to lead.` or `<name> was sent <n> words by lead (its brief and the result so far) and returned <m> words to lead.`;
   - verify: spawn checker with parent lead; `brief_sent` lead→checker with the data; `status working`; command; `result_returned` checker→lead with the verdict; `failure` if failed; checker finished; print verdict line;
   - lead `agent_finished` (ok false if the check failed).
6. If there is a final result (any non-empty output): write `<plan folder>/work/<run>.txt`, print `\nThe final result, also saved in work/<run>.txt:\n` and the result.
7. For each agent over budget: `\n<name> was given <held> words but its budget is <budget>. A real agent would have lost the oldest <held-budget> of them.`
8. If not passed: `\nThe run did not finish well. Read the lines above to see which agent had the problem.` Exit 0 if passed, else 1.

Pinned numbers (test_run.py, with log `10:01 INFO started / 10:02 ERROR timeout / 10:03 ERROR disk full / 10:04 INFO ok / 10:05 ERROR timeout`): pipeline `grep ERROR` → `wc -l` gives `3`; finder holds 16, counter 10; only one `result_returned` and no briefs or messages; all `done`; prints `finder read log.txt (16 words) and produced 10 words.` Orchestrator version (finder has a 4-word brief): lead 11, finder 20 (4+16), counter 21 (11+10). Verify `grep -q 3` passes and the last two events are checker finished then counter finished; checker holds 1. A verify of `echo expected 4; exit 1` fails the run and prints `checker checked the result: expected 4`; with an orchestrator, statuses lead error, finder done, counter done, checker error, and lead holds 10+1+2.

#### B.9 The fake agents (`agents/*.sh`)

All call `swarm` and record into the current run (scripts export `SWARM_RUN`).

- **`count-errors.sh NAME LOG-FILE ANSWER-FILE`**: `swarm status NAME working`; `swarm read NAME LOG` (fills its context); `sleep ${PAUSE:-1}`; `grep -c "ERROR" LOG > ANSWER || true`; `swarm result NAME ANSWER` (only the short answer goes back); `swarm finish NAME`.
- **`slow-worker.sh NAME`**: `swarm status NAME working`; `sleep ${WORK_SECONDS:-4}`; `echo "NAME finished its part" | swarm result NAME -`; `swarm finish NAME`.
- **`reporter.sh REPORT-FILE`**: writes 1,999 lines `file-%04d.txt checked: no problems`, except 412 `PROBLEM the title is missing`, 1087 `PROBLEM the file is empty`, 1650 `PROBLEM the date is wrong`; then appends `Summary: 1999 files checked, 3 problems found, in files 412, 1087 and 1650.` (2,000 lines; 8,018 words). Records nothing.
- **`brief-worker.sh NAME BRIEF-FILE ANSWER-FILE`**: a subagent that knows only its brief. `line_after LABEL` = the text after `LABEL:` on the first matching line (case-insensitive, spaces around the label and trailing spaces ignored), via `sed -n "s/^[[:space:]]*LABEL[[:space:]]*:[[:space:]]*//Ip"`. Reads `Goal`, `Input` (a trailing `.` removed, leading `~` expanded to `$HOME`), `Expected output`. `swarm status NAME working`. Guess file = first of `find data -type f | sort`.
  - No input: prints `NAME: The brief does not say which file to read, so I am guessing: <guess>`.
  - Input not a file: `NAME: The brief says to read '<input>', but there is no such file, so I am guessing: <guess>`, plus if `data/<input>` exists: `NAME: (There is a file called '<input>' inside the folder data. Its path is data/<input>)`.
  - Goal (lower-cased) contains `word` → count words (`wc -w`); contains `line` → lines; else `NAME: I cannot tell from the brief whether to count words or lines, so I am guessing: lines`.
  - Prints `NAME: I am counting the <words|lines> in <file>`; `swarm read NAME <file>`; `sleep ${PAUSE:-1}`.
  - Expected output (lower-cased) matching `*number*|*digit*|*figure*|*count*|*total*|*[0-9]*` → writes just the count; else prints `NAME: I cannot tell from the brief that the answer should be just a number, so I am writing a few sentences.` and writes `I had a look at the file called <file> as you asked. It was quite interesting to read. I counted the <what> in it and I believe there are <count> of them. I hope this is the sort of thing you were looking for.`
  - `swarm result NAME ANSWER`; `swarm finish NAME`.

#### B.10 The sample (`sample/`)

- `notes.txt` (4 lines):

  ```
  The backup started at nine and finished without trouble.
  An error appeared when the second disk was read.
  The team restarted the job and it ran to the end, although one more error was written to the log during the final check of the files.
  Nothing else was reported that day.
  ```
- `briefs/worker-1.txt`: `Goal: count how many lines in notes.txt mention the word "error".` / `Input: the file notes.txt in this folder.` / `Expected output: one line with the number, and nothing else.`
- `briefs/worker-2.txt`: `Goal: find the longest line in notes.txt.` / `Input: the file notes.txt in this folder.` / `Expected output: one line with the line number and its length, and nothing else.`
- `plan.json`: the no-shape plan shown in B.7 (passes `swarm check`).
- `sample-run.sh`: `cd` to its folder; `pause=${PAUSE:-2}`; temp work dir removed on exit; `swarm new sample --replace`; `export SWARM_RUN=sample`; spawn `lead --orchestrator --budget 300`; `status lead working`; sleep; spawn `worker-1` and `worker-2` with `--parent lead --budget 200`; brief each with its brief file; `status lead waiting`; then both subagents in parallel (`&` and `wait`), each: `status working`, `read notes.txt`, sleep, run its job into a file, `result`, `finish`. worker-1's job is `grep -c "error" notes.txt`; worker-2's is an `awk` that prints the number and length of the longest line. Then `status lead working`, sleep, `finish lead`, prints `The sample run is finished.` The run has 17 events (checked by `rocky9.sh`). In the viewer: one orchestrator starts two subagents, sends each a brief, gets two results back.

#### B.11 Shared lab helpers (`labs/check-lib.sh`)

Sourced by each lab's `check.sh` (which first `cd`s to its own folder). If `swarm` is not on `PATH`: `The swarm command was not found. Install the lab kit first: ~/swarm-labkit/install.sh` (exit 1).

- `ok TEXT` → prints `[done]   TEXT`; `todo TEXT` → prints `[to do]  TEXT` and counts it.
- `wrote FILE N` → file exists with at least N words. `has_dots FILE` → file contains `...`.
- `check_note FILE WHAT HOW`: if it still has `...` → todo `FILE still has the ... from the example. Write it again with your own words in place of the dots. HOW`; else if ≥ 4 words → ok `You wrote WHAT in FILE.`; else todo `Write WHAT in FILE, in at least four words of your own. HOW`.
- `has_run RUN` → `swarm show RUN --plain` succeeds. `run_seconds RUN` → column 4 of the `run` line. `agent_fact RUN AGENT budget|held|status` → columns 4/5/6 of that agent's line (empty if no such agent). `run_file RUN` → `${SWARM_RUNS:-$HOME/swarm-runs}/RUN.jsonl`.
- `finish_check`: blank line, then with no todos `All done. This lab is finished.` (exit 0); one todo `1 step left. Do it, then run ./check.sh again.`; more `N steps left. Do the first one, then run ./check.sh again.` (exit 1).

Every lab README has the sections `## Predict`, `## Do and watch`, `## Explain`, `## Check your work`, `## What to take away` (tested), plus "Before you start" (start `swarm serve`, open the viewer, choose **Watch your current run live**, `cd ~/swarm-labkit/labs/<lab>`). Learners write `predict.txt` and `explain.txt` with `echo "..." > file`. Lab scripts pause `${PAUSE:-1}` seconds between steps; `PAUSE=0` makes them fast (the tests use `PAUSE=0` and `WORK_SECONDS=1`).

#### B.12 The labs

Lab data is generated deterministically by `tools/make_lab_data.py` (rules given per lab below so the files can be recreated exactly).

##### Lab 1: Overflow (`labs/01-overflow`, lesson 1 "Why subagents")

- **Goal**: see one agent overflow its context window, and a team avoid it. Practises running scripts and reading output.
- **Files**: `data/log-1.txt` … `log-5.txt`: 50 lines of 6 words each (300 words). Line i of file n: clock `"{8+n}:{i:02d}"`, folder `FOLDERS[(i+n) % 5]` with `FOLDERS = (photos, invoices, reports, letters, drawings)`; error lines `"<clock> ERROR backup of <folder> failed"` at lines `{1: (3, 9, 14), 2: (40,), 3: (), 4: (12, 33), 5: (25,)}`, other lines `"<clock> INFO backup of <folder> finished"`. 7 errors in all; three are near the start of file 1 on purpose. `solo.sh`, `team.sh`, `check.sh`, `README.md`.
- **`solo.sh`**: run `lab1-solo`; `spawn solo --budget 1000`; `status working`; for each log prints `solo is reading <file> (300 words)`, `swarm read`, sleep. The remembered words are the last 1,000 words of all files (`tr -s '[:space:]' '\n' | tail -n 1000`); answer = count of the word `ERROR` in them (4); truth = 7. Finishes `--failed` if wrong. Prints `swarm show`, then `solo read 1500 words but can only hold 1000, so it forgot the first 500 words it read.`, `solo's answer:    4 errors`, `The true answer:  7 errors`. Table line: `solo 1500 1000 error OVER BUDGET by 500`.
- **`team.sh`**: run `lab1-team`; `spawn lead --orchestrator --budget 1000`; `status lead working`; for each file n: `spawn worker-n --parent lead --budget 1000`, writes `work/brief-n.txt` = `Count the lines in data/log-n.txt that contain the word ERROR. Reply with the number only.` (15 words), `swarm brief`, prints `worker-n is reading <file> (300 words)`, runs `agents/count-errors.sh worker-n <file> work/answer-n.txt`, sums. Lead finishes ok if total = truth. Prints table and `The team's answer:  7 errors` / `The true answer:    7 errors`. Each worker holds 315; lead holds 5; total 1,580 (vs 1,500 solo). No OVER BUDGET.
- **Viewer**: solo's ring fills with each file and overflows after the fourth; in the team no ring gets near full.
- **check.sh** steps: predict.txt; `lab1-solo` exists and solo held > budget (else `The single agent has not run yet. Run: ./solo.sh` / `...looks unfinished...`); `lab1-team` exists and lead status `done`; explain.txt.

##### Lab 2: Write the brief (`labs/02-brief`, lesson 2 "The brief")

- **Goal**: the lead needs the number of words in `data/meeting-notes.txt` as a bare number. Send a vague brief, then write a good one. Practises editing with `vi` and file paths (the README contains a "Using vi" box: arrow keys, `A` to append, `Esc`, `:wq`, `:q!`, `u`).
- **Files**: `brief-vague.txt` = `Have a look at the notes and tell me about them.`; `brief.txt` = three empty labels `Goal:` / `Input:` / `Expected output:`; `data/meeting-notes.txt` (10 lines, 85 words; text in `make_lab_data.py`: "Meeting notes, Tuesday / The team met to plan the move to the new office. / Ana will order the boxes and labels this week. / Ben will ask the building manager about the lift. / Everyone packs their own desk by Friday afternoon. / The movers arrive on Saturday at eight in the morning. / Computers and screens travel in the padded crates only. / Carla checks that the network works before Monday. / The old office keys go back to reception on Monday. / Next meeting is on Thursday to check progress."); `data/draft-notes.txt` ("Draft notes, do not use / Maybe we move in spring. / Ask someone about boxes. / Lift? / Keys.", 5 lines, 16 words; sorts first, so it is what a guessing worker picks).
- **`run.sh BRIEF`**: no argument → `Say which brief to send. For example: ./run.sh brief-vague.txt` (exit 1); missing file → `There is no file called '<x>' in this folder. Check the spelling. The briefs here are:` + `ls brief*.txt` (exit 1). Run name `lab2-vague` for `brief-vague.txt`, else `lab2-mine`. `spawn lead --orchestrator --budget 300`; `status lead working`; sleep; `spawn worker --parent lead --budget 300`; `brief worker BRIEF`; `status lead waiting`; `agents/brief-worker.sh worker BRIEF work/answer.txt`. Prints `The worker's answer:  <a>` / `What the lead needed: 85 (the number of words in data/meeting-notes.txt, and nothing else)`; if equal, `finish lead` and `The answer is exactly what the lead needed.`; else `finish lead --failed`, `That is not what the lead needed. The worker only knows what the brief told it.` and `Read the worker's lines above: they say what it counted, in which file, and what it had to guess.`
- **Expected**: the vague brief makes the worker guess twice (`so I am guessing` file and lines), write sentences, and read `data/draft-notes.txt`. A good brief (e.g. `Goal: count the words`, `Input: data/meeting-notes.txt`, `Expected output: one number`) gives `85`.
- **check.sh**: predict.txt; `lab2-vague` exists; each of the three labels has text after it in `brief.txt`; if the Input path does not exist: `Your brief says to read '<x>', but there is no such file. List the files with: ls data`; `lab2-mine` lead status `done` (else a todo explaining what the lead needs); explain.txt.

##### Lab 3: Return the summary (`labs/03-summary`, lesson 3 "Context isolation")

- **Goal**: a subagent's 8,000 words of work stay in its own context; only what it returns reaches the lead. Practises `wc`, `head`, `tail`, `>`.
- **Scripts**: `make-report.sh` runs `agents/reporter.sh work/report.txt` and prints `The worker has written its report to work/report.txt` (records nothing). `return.sh full|summary` (else prints usage and exits 1); needs `work/report.txt` (`There is no report yet. Make it first: ./make-report.sh`) and the chosen file (`There is no file called work/summary.txt yet. Make it first (see step 8 in README.md).`). Run `lab3-<choice>`: `spawn lead --orchestrator --budget 1000`; `status lead working`; `spawn worker --parent lead --budget 10000`; brief `Check every file in the archive and tell me what you find.` (12 words) from a pipe; `status lead waiting`; `status worker working`; `read worker work/report.txt`; sleep; `result worker <file> --raw <words in report>`; `finish worker`; lead finishes `--failed` if the sent file has > 1000 words. Prints `The worker sent back <file>. Lines: N. Words: M.`, the table, and `The lead has room for 1000 words and was sent M, so it lost most of the report and could not finish its job.` or `..., so it finished its job with room to spare.`
- **Learner steps**: `wc -l`/`wc -w` (2000 lines, 8018 words), `head -n 5`, `tail -n 1`, `./return.sh full`, `tail -n 1 work/report.txt > work/summary.txt`, `./return.sh summary`.
- **Expected**: full: `lead 8018 1000 error OVER BUDGET by 7018`, `worker 8030 10000 done`. Summary: `lead 13 1000 done`, `Lines: 1. Words: 13.`
- **Viewer**: the full report travels back as a big block and overflows the lead's ring; the summary block shrinks on its way back (the `rawTokens` "sums up" picture).
- **check.sh**: predict; report exists; `lab3-full` lead over budget; summary file: more than 3 lines → `not much of a summary`; fewer than 4 words → almost empty; lacks `problems found` → `... use tail, not head ...`; `lab3-summary` lead within budget; explain.

##### Lab 4: Serial versus parallel (`labs/04-parallel`, lesson 4 "Fan-out and fan-in")

- **Goal**: three 4-second workers in serial vs in parallel. Practises `&`, `wait`, `time`.
- **Scripts**: `serial.sh` and `parallel.sh` are identical at first except comments; run name is `lab4-$(basename "$0" .sh)`. `spawn lead --orchestrator` (default budget 500); for worker-1..3: `spawn --parent lead`, brief `Do your part of the job and tell me when it is done.` from a pipe; `status lead waiting`; then three lines `"$kit/agents/slow-worker.sh" worker-N`; `swarm finish lead`; `echo "The script has reached its end."`. `parallel.sh` carries a `YOUR JOB` comment asking to add ` &` to each worker line and a `wait` line after them.
- **Expected**: serial `real` about 12 s plus startup; parallel about 4 s. In the viewer only one worker works at a time in serial; all three at once in parallel.
- **check.sh**: predict; `lab4-serial` exists (prints its seconds); for `lab4-parallel`: no `"agent_finished","agent":"lead"` line in the run file → stopped early (`cp serial.sh parallel.sh` advice); fewer than 4 `done` agents or the lead's finish line comes before the last `result_returned` → `Add a line that says only: wait`; parallel seconds < 0.7 × serial seconds → ok; else `took about as long as serial.sh ... Check that each of the three worker lines ends with a space and an &`; explain.

##### Lab 5: Rewire the shape (`labs/05-shape`, lesson 5 "Pipeline or orchestrator")

- **Goal**: the same three stages as a pipeline and then under an orchestrator. Practises pipes and editing a plan file.
- **Data**: `data/server-log.txt`, 120 lines, 491 words. Line i (0-based): clock `"{10 + i//60}:{i%60:02d}"`; if `i % 6 == 4` or `i == 119`, `"<clock> ERROR <kind>"` (kinds popped from the end of `order`), else `"<clock> INFO <INFO[i % 4]>"` with `INFO = (request served, page loaded, user signed in, file saved)`. Errors: `timeout` ×9, `disk full` ×6, `login failed` ×4, `bad address` ×2 (21), arranged as `errors = [each kind repeated count times]`, `order = [errors[(i*8) % 21] for i in range(21)]`.
- **`pipeline.json`**:

  ```json
  {
    "run": "lab5-pipeline",
    "shape": "pipeline",
    "input": "data/server-log.txt",
    "agents": [
      {"name": "finder", "budget": 600, "command": "grep -o 'ERROR.*'"},
      {"name": "counter", "budget": 100, "command": "sort | uniq -c | sort -rn"},
      {"name": "reporter", "budget": 100, "command": "head -n 3"}
    ]
  }
  ```
- **Learner steps**: run the pipe by hand (`grep -o 'ERROR.*' data/server-log.txt | sort | uniq -c | sort -rn | head -n 3`), `swarm check pipeline.json`, `swarm run pipeline.json`, `swarm show lab5-pipeline`; then `cp pipeline.json orchestrator.json`, edit in `vi` (run `lab5-orchestrator`, shape `orchestrator`, add `{"name": "lead", "orchestrator": true, "budget": 100},` first), `swarm check orchestrator.json`, `swarm run orchestrator.json`, `swarm show lab5-orchestrator`.
- **Expected**: final output ends with the hand-made report (`9 ERROR timeout`, `6 ERROR disk full`, `4 ERROR login failed`). Pipeline: finder reads 491 words and produces 54; reporter holds 15 (`reporter 15 100 done`). Orchestrator: lead holds 80 (`lead 80 100 done`); later workers hold a little more because the lead sends the 11-word default brief plus the result so far.
- **Viewer**: pipeline: three agents in a row, each result travels along the row; orchestrator: lead in the middle, briefs out and results back.
- **check.sh**: predict; `lab5-pipeline` must have exactly 3 `done` agents and no `lead` (else `The run lab5-pipeline is no longer the pipeline of three agents...`); `orchestrator.json` exists, passes `swarm check`, contains `"lab5-orchestrator"`, contains `"shape": "orchestrator"`; `lab5-orchestrator` lead `done` and 4 agents `done`; explain.

##### Lab 6: Pass the baton (`labs/06-baton`, lesson 6 "Peer swarms and handoffs")

- **Goal**: three peers with a file baton; then break the one-baton rule. Practises `[ -e FILE ]`, `mv`, `cp`.
- **`peer.sh NAME NEXT`**: two turns; each: wait `until [ -e work/baton/NAME ]` (sleep 0.2); `step = lines in work/steps.txt + 1`; `swarm status NAME working`; `sleep ${WORK_SECONDS:-2}`; append `step <s> done by NAME (its turn <t>)` to `work/steps.txt`; `swarm status NAME idle`; `echo "Step <s> is done. It is your turn." | swarm message NAME NEXT -`; `mv work/baton/NAME work/baton/NEXT`; `swarm handoff NEXT --from NAME`.
- **`run.sh rule|broken`** (`broken` uses `./peer-broken.sh`; missing → `There is no peer-broken.sh yet. Make it first: cp peer.sh peer-broken.sh`). Run `lab6-<arg>`; recreate `work/baton`; empty `work/steps.txt`; spawn `peer-1`, `peer-2`, `peer-3` (no parent); start `bash SCRIPT peer-1 peer-2 &`, `peer-2 peer-3 &`, `peer-3 peer-1 &`; `touch work/baton/peer-1`; `swarm handoff peer-1` (no `--from`). Poll every 0.1 s, tracking the most batons seen; if a peer exits non-zero, kill all, finish all three `--failed`, print `A peer stopped with an error, so the run was stopped. Read the error above.` and `It is most likely a slip in <script>. To start again from a fresh copy, run: cp peer.sh peer-broken.sh`, exit 1. Otherwise finish all three, copy to `work/steps-<arg>.txt`, print the steps, `Most batons at one moment: N`, `Steps done twice:          <list or none>`, `Steps never done:          <list or none>`.
- **Learner edit**: `cp peer.sh peer-broken.sh`, change `mv` to `cp` on the baton line.
- **Expected**: rule: steps 1–6 by peer-1, peer-2, peer-3, peer-1, peer-2, peer-3; most batons 1; `ls work/baton` shows `peer-1`. Broken (as tested): most batons 2 or 3; steps done twice `2 4`; never done `3 5`; no error printed.
- **Viewer**: three peers in a row, a halo for the baton, one peer working at a time, each handoff with a short message. Broken: the picture still draws one baton, but two peers work at once.
- **check.sh**: predict; rule run with 6 distinct steps; `peer-broken.sh` exists and no longer has `mv "work/baton`; broken run not errored (peer-1 status `error` → slip advice); broken run exists; broken run did not get all 6 steps; explain.

##### Lab 7: The race (`labs/07-race`, lesson 7 "Shared memory")

- **Goal**: two writers garble a shared file; a lock fixes it. Practises `>>` and `flock`.
- **`write-line.sh NAME NUMBER`**: `printf '%s finding %s: ' NAME NUMBER >> work/notes.txt`; `sleep 0.3`; `printf 'checked and fine\n' >> work/notes.txt`.
- **`writer.sh NAME`**: `status NAME working`; for 1..5: `./write-line.sh NAME n`, `swarm note NAME findings`; `finish NAME`.
- **`run.sh race|locked`** (`locked` uses `./writer-locked.sh`; missing → `There is no writer-locked.sh yet. Make it first: cp writer.sh writer-locked.sh`). Run `lab7-<arg>`; empty `work/notes.txt`; `spawn lead --orchestrator`; worker-1 and worker-2 with parent lead, each briefed `Write your five findings in the shared notes file.`; `status lead waiting`; `bash SCRIPT worker-1 &`, `sleep 0.15`, `bash SCRIPT worker-2 &`, `wait`. Whole lines = lines matching exactly `worker-[12] finding [1-5]: checked and fine`. If fewer than 10: `swarm conflict worker-1 worker-2 findings`. `status lead working`; `swarm recall lead findings work/notes.txt`; finish lead (failed if < 10). Copies to `work/notes-<arg>.txt`; prints the notes, `Whole lines: N of 10`, and either `The workers wrote nothing at all, so they stopped with an error. Read the error above.` + `It is most likely a slip in <script>.` (empty file) or `The two workers wrote at the same moment and their lines got mixed up.`
- **Learner edit**: `cp writer.sh writer-locked.sh`, change the line to `flock work/notes.lock ./write-line.sh "$name" "$number"`.
- **Expected**: race: `Whole lines: <0–9> of 10`, a `conflict` event, `lead <n> 500 error`. Locked: `Whole lines: 10 of 10`, no conflict.
- **Viewer**: the disc below the team is shared memory; each write drops onto it; in the race the writes are shown colliding at the end.
- **check.sh**: predict; race run exists and is not all 10 whole (all 10 → `writer.sh` was changed); `writer-locked.sh` exists and contains `flock`; locked run exists; locked lead status not `idle`/`waiting`; 10 whole lines; explain.

##### Lab 8: Break it, then fix it (`labs/08-failure`, lesson 8 "Failure and verification")

- **Goal**: see a visible failure (exit codes), retry it, then catch a silent wrong answer with a checker. Practises `chmod`, exit codes, `for` loops.
- **Data**: `data/amounts.txt`: 15 lines `120 45 80 15 200 60 95 30 110 75 50 140 25 90 65` (sum 1200; first ten sum 830).
- **`worker.sh NAME TRY`** (`set -uo pipefail`): `status working`; `read NAME data/amounts.txt`; sleep; tries 1–2: prints `worker: the adding tool is busy, so I cannot do the job` to stderr, exit 1; try 3: sums only the first 10 lines (830) into `work/answer.txt`; try 4+: the correct sum. Then `swarm result NAME work/answer.txt`, exit 0.
- **`checker.sh [NAME]`** (default `checker`; `set -uo pipefail`): `swarm spawn NAME --parent lead` (errors ignored, so it joins once); `brief NAME work/answer.txt`; `status working`; `read NAME data/amounts.txt`; sleep; adds the amounts with a `while read` loop; right → `The answer <a> is right.` (tee to `work/check.txt`), `result`, `finish`, exit 0; wrong → `The answer <a> is wrong.`, `result`, `status NAME idle`, exit 1.
- **`team-start.sh`** (learners copy it to `my-team.sh`; deliberately no `set -e`): needs a run-name argument (`Give the run a name, for example:  ./my-team.sh once`); run `lab8-<arg>`; removes `work/answer.txt`; `spawn lead --orchestrator`; `spawn worker --parent lead`; brief `Add up the amounts in data/amounts.txt and send me the total.` (written to `work/brief.txt`); `status lead waiting`. Function `try_worker N`: if N > 1, `swarm retry worker $((N-1)) work/brief.txt`; run `./worker.sh worker N`; on non-zero prints `Try N: worker.sh stopped with exit code C.`, `swarm fail worker`, removes the answer; else `Try N: worker.sh finished with exit code 0 and sent back <answer>.`; returns the code. Under a `YOUR JOB` comment: `try_worker 1`. Then `status lead working`; with an answer: finish worker and lead, print `The team's answer: <a>`; else `finish lead --failed`, `The team has no answer.`
- **Learner steps and expected outcomes**:
  1. `cp team-start.sh my-team.sh`; `chmod -x worker.sh`; `./my-team.sh denied` → `Permission denied`, `Try 1: worker.sh stopped with exit code 126.`; `./worker.sh worker 1; echo $?` → 126. Viewer: the worker flashes red and breaks apart.
  2. `chmod +x worker.sh`; `./my-team.sh once` → `Try 1: worker.sh stopped with exit code 1.`, `The team has no answer.`
  3. Replace `try_worker 1` with
     ```bash
     for try in 1 2 3 4 5; do
       try_worker "$try" && break
     done
     ```
     `./my-team.sh retry` → `Try 3: worker.sh finished with exit code 0 and sent back 830.`, `The team's answer: 830` (wrong; `awk '{ sum += $1 } END { print sum }' data/amounts.txt` gives 1200). Viewer: a retry counter on the worker.
  4. Middle line becomes `try_worker "$try" && ./checker.sh checker && break`; `./my-team.sh checked` → `The answer 830 is wrong.`, then `The answer 1200 is right.`, `The team's answer: 1200`; checker `done` with budget 500. Viewer: a checker joins after the third try.
  5. `swarm show lab8-retry` and `swarm show lab8-checked` to compare totals.
- **check.sh** (uses `count RUN TYPE` = number of lines with `"type":"TYPE"` in the run file): my-team.sh exists and `bash -n` passes (else advice about the `done` line); `lab8-denied` has a failure and no `context_changed`; worker.sh executable again; `lab8-once` has a `context_changed`, exactly 1 failure and 0 retries; `lab8-retry` has retries (0 retries with >1 failure → `every try was called try 1`), and a `result_returned`; `lab8-checked` has a checker, and checker and lead are `done`; explain.

##### Lab 9: Count the cost (`labs/09-cost`, lesson 9 "Cost, and when not to")

- **Goal**: compare tokens and correctness for one agent vs a team on a small and a large job.
- **Data**: `data/small.txt` (20 lines, 120 words; line i `7:{i:02d}`, folder `FOLDERS[i % 5]`, errors at lines 4 and 11); `data/big-1.txt` … `big-5.txt` identical to lab 1's logs.
- **`run.sh small|large solo|team`** (else usage, exit 1). Run `lab9-<job>-<who>`; budget 1000; truth = ERROR lines.
  - solo: `spawn solo --budget 1000`, `status working`, `read` each file, answer = ERRORs in the last 1000 words, finish (failed if wrong).
  - team: `spawn lead --orchestrator --budget 1000`, `status lead working`; jobs = `small.txt` twice (one counts, one checks) or the five big files; for each, `spawn worker-N --parent lead --budget 1000` and brief `Count the lines that contain ERROR in <file> and send me the number.`; `status lead waiting`; all `agents/count-errors.sh` in parallel then `wait`; `status lead working`; answer = first answer (small) or the sum (large); `finish lead`.
  - Prints the table, `Answer: <a> errors.   True answer: <t> errors.`, and writes/prints `<job> <who>: <total> tokens, answer right|WRONG` to `work/<job>-<who>.txt`.
- **`compare.sh`**: prints the four `work/*.txt` lines in order small-solo, small-team, large-solo, large-team, or `<job> <who>: not run yet`.
- **Expected**: `small solo: 120 tokens, answer right`; `small team: 268 tokens, answer right`; `large solo: 1500 tokens, answer WRONG`; `large team: 1570 tokens, answer right`.
- **Learner writes** `decision.txt`: `small: solo` and `large: team`.
- **Viewer**: the token meter at the top shows the whole run's total; the solo agent's ring overflows on the large job.
- **check.sh**: predict; all four runs exist (lists the missing ones as `./run.sh small solo, then ...`); `decision.txt` lines starting `small:` and `large:` (case-insensitive) each say solo or team; small must be solo, large must be team; explain.

##### Capstone: Design a swarm (`labs/capstone`, all nine lessons)

- **Job**: `data/orders.txt` has 40 orders `order-NN <item> <count> <status>`; report how many items are in the late orders. Data rule: item `ITEMS[i % 5]` with `ITEMS = (chairs, desks, lamps, shelves, screens)`; late orders `{3: 4, 7: 12, 12: 6, 18: 2, 21: 9, 26: 5, 33: 8, 38: 4}` (sum 50); others count `(i*7) % 11 + 1` and status `sent` if `i % 3` else `packed`. 160 words.
- **Tools** (`tools/`): `find-late.sh` (`grep -w 'late'`), `add-items.sh` (`awk '{ sum += $3 } END { print sum + 0 }'`), `write-report.sh` (`read -r total; echo "Late orders hold $total items in all."`), `check-report.sh` (cd to the lab, sums the late items with a `while read` loop, exit 0 with `The report is right: <n> items.` if the report contains the number as a word, else `The report is wrong. It should say <n> items.` exit 1).
- **`plan-start.json`**:

  ```json
  {
    "run": "capstone",
    "shape": "...",
    "input": "data/orders.txt",
    "agents": [
      {"name": "...", "budget": 100, "command": "...", "brief": "briefs/....txt"}
    ],
    "verify": {"name": "checker", "budget": 100, "command": "..."}
  }
  ```
- **Learner steps**: write `predict.txt` (shape and reason), size budgets (e.g. `tools/find-late.sh < data/orders.txt | wc -w`), `cp plan-start.json plan.json`, fill it in, write `briefs/<agent>.txt` with `Goal:`/`Input:`/`Expected output:`, `swarm check plan.json`, `swarm run plan.json`, `swarm show`, write `present.txt` in vi. An optional "Going further" section suggests replacing one tool with a real command-line AI agent if the instructor has one, keeping the verify step.
- **A passing plan** (from the tests): pipeline of `finder` (200, `tools/find-late.sh`), `adder` (60, `tools/add-items.sh`), `writer` (30, `tools/write-report.sh`), each with a brief, plus verify `checker` (100, `tools/check-report.sh`). Output includes `Late orders hold 50 items in all.` and `checker checked the result: The report is right: 50 items.` An orchestrator version with `lead` budget 100 also passes. Finder with budget 100 → `finder was given 176 words but its budget is 100. A real agent would have lost the oldest 76 of them.` Tools in the wrong order → the run fails (exit 1).
- **check.sh** (in order): predict; plan.json exists; no `"..."` left (names the first line); `swarm check` passes; has `"shape"`; at least 2 working agents (agents with `command`, found with an inline `python3` JSON read; one → `only one working agent`); has `"verify"`; verify uses `check-report.sh`; every working agent has a brief file with no `...` and lines `Goal:`, `Input:`, `Expected output:` each followed by text; the run (name read from plan.json) exists; every agent `done`; no agent over budget (`<agent> held <n> tokens but its budget is <b>`); present.txt.

#### B.13 Notebooks (`notebooks/`)

- **Purpose**: coded versions of each lab, an optional extra needing Jupyter (`requirements.txt` lists only `notebook`, installed from the class package mirror with `python3 -m pip install --user -r ~/swarm-labkit/notebooks/requirements.txt`). Open with `cd ~/swarm-labkit/notebooks` then `python3 -m notebook`; forward ports 8000 and 8888 if remote (`ssh -L 8000:localhost:8000 -L 8888:localhost:8888 your-name@lab-machine`).
- **Generation** (`tools/make_notebooks.py`): each `notebooks/src/NN_name.py` becomes `notebooks/NN-name.ipynb` (underscores → hyphens). The source is split on `# %%`; a block whose header is `[markdown]` becomes a markdown cell with `# ` stripped from each line (or leading `#`s stripped), any other block a code cell (`execution_count: null`, `outputs: []`). Leading/trailing blank lines of a block are trimmed; each line but the last keeps its `\n`. Notebook JSON: `{"cells": [...], "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}, "language_info": {"name": "python"}}, "nbformat": 4, "nbformat_minor": 5}` with cell ids `cell-0`, `cell-1`, …; written with `json.dumps(indent=1, ensure_ascii=False) + "\n"`. `--check` exits 1 and prints `Out of date: <names> - run tools/make_notebooks.py` if any notebook differs.
- Sources: `01_overflow` … `09_cost`, `10_capstone`. Each follows the lab's beats (Predict / Do and watch / Explain / Try it yourself / What to take away), uses its own run names (`nb1-solo`, `nb1-team`, `nb2-vague`, `nb2-mine`, `nb3-full`, `nb3-summary`, `nb4-serial`, `nb4-parallel`, `nb5-pipeline`, `nb5-orchestrator`, `nb6-rule`, `nb6-broken`, `nb7-race`, `nb7-locked`, `nb8-once`, `nb8-retry`, `nb8-checked`, `nb9-<job>-<who>`, `nb-capstone`) so lab runs are never overwritten, and calls `show_viewer(run)` after each run. Notebook 1 defines its own small `Agent` class with a `deque(maxlen=budget)` context; 4, 6 and 7 use threads (`ThreadPoolExecutor`, `threading`, `threading.Lock`); 5 and 10 use `Stage`/`Check` with `run_pipeline`/`run_orchestrator`. The capstone notebook's starting team deliberately lacks the adder stage, so its check fails until the learner adds `Stage("adder", 50, add_items, "...")`.
- **`swarmlab.py`** provides:
  - `KIT` (parent of the notebooks folder), `LABS = KIT/"labs"`, puts `KIT/lib` on `sys.path` and imports `swarmkit.runs` (so notebooks record runs with the same code as `swarm`).
  - `PORT = int($SWARM_PORT or 8000)`, `VIEWER = "http://localhost:<port>/"`; `viewer_is_running()` (direct `urllib` request with no proxy, 2 s timeout).
  - `show_viewer(run, height=620)`: if the viewer is not running, prints `The viewer is not running. In a terminal, run:  swarm serve\nThen run this cell again. (Looked at <url>)` and returns None; else an `IPython.display.IFrame` of `<VIEWER>?run=<run>&play=1`, width 100%.
  - `show_table(run)`: like `swarm show` (columns 12/8/8, `OVER BUDGET by N`, `Tokens used by the whole run: N`).
  - `pause(seconds=1.0)`: sleeps `seconds * float($PAUSE or 1)`.
  - `class Agent(run, name, budget=500, parent=None, orchestrator=False)`: context `deque(maxlen=budget)`, spawns on creation; methods `take(text)` (no record), `remembers()`, `read(text)`, `status(value)`, `brief(worker, text)`, `send_result(to, text, raw=None)`, `message(to, text)`, `finish(ok=True)`.
  - `DEFAULT_BRIEF = "Do your part of the job and send me the result."`; `Stage(name, budget, work, brief=DEFAULT_BRIEF)`; `Check(name, budget, test)` where `test` returns `(passed, verdict)`.
  - `run_pipeline(run, data, stages, check=None)` and `run_orchestrator(run, data, lead_budget, stages, check=None)`: record the same events as `swarm run` (pipeline agents read a non-default brief into their context; orchestrator sends brief, or brief + result so far to later workers), print per-stage lines (`<name> read the input (<n> words) and produced <m> words.`, `<name> was passed <n> words by <prev> and produced <m> words.`, `<name> was given <n> words and returned <m> words to the lead.`, `<checker> checked the result: <verdict>`), and return `(passed, result)`.

#### B.14 Developer tools (`tools/`)

- `tools/make_lab_data.py`: writes all lab data files deterministically (rules above); asserts amounts sum to 1200 and late items to 50. Run `python3 tools/make_lab_data.py`.
- `tools/make_notebooks.py`: see B.13.

#### B.15 Tests (`tests/`)

Run from `labkit/`: `python3 -m unittest discover -s . -t . -p 'test_*.py'`. `helpers.py` puts `lib` on `sys.path`; `RunsFolderTest` gives each test its own temporary `SWARM_RUNS` and clears `SWARM_RUN`.

- **`test_runs.py`**: a token is a word (`"find the  bug\nin\tfile a\n"` → 6); new run becomes current; `SWARM_RUN` overrides; no run says `swarm new`; existing run not wiped without `--replace` (message mentions `--replace`), and `--replace` empties it; bad names (`my run`, `../etc`, ``, `-x`, 41 chars) and `current` refused; **the full sequence of 21 recording calls produces exactly `contract.jsonl`** (ignoring `ts`, which must be a float); brief/result `--from`/`--to`; validation messages (`already in run`, `Spawn it first`, `above 0`, `not a status`) with nothing appended; other events' mistakes; a hand-edited bad line does not stop recording; runs listed newest first with event counts and `current`; the real command records the README examples (brief 5 tokens, result from stdin 2 tokens); a mistake is one `swarm: There is no run yet.` line with exit 1 and no traceback; 12 concurrent commands give 13 whole lines.
- **`test_server.py`** (server on port 0 with a temp site): binds 127.0.0.1 by default, 0.0.0.0 with all interfaces; serves `/`; 404 for `/../../etc/passwd`, `/api/runs/..%2f..%2fetc/events`, `/api/other`; lists runs; unknown run 404 with `no run called`; streams old events then new ones (`text/event-stream`); restarting a run sends `reset` then new events; `current` follows the last run started (no reset on the first, reset on the switch); a half-written line waits until whole.
- **`test_show.py`**: summarise sums (lead held 2/budget 100/idle; w1 held 63/budget 50/done; total 65; 7 events); failed agent shows `error`; table regexes including `OVER BUDGET by 13` and `65 tokens`; `--plain` lines; current run default; unknown run exit 1 with `no run called 'nope'`.
- **`test_plan.py`**: early end (`Line 11: the plan ends too early...`), `True` explained; good plan summary; sample plan good; every problem matches `^Line \d+: .+ Fix: .+`; correct line numbers; missing comma (Line 5), extra comma; misspelt key suggestion; brief longer than budget (`4 words`, `budget of 3`); parent must be listed first; odd shapes never crash; brackets inside strings keep lines right; missing file.
- **`test_run.py`**: pipeline and orchestrator numbers (B.8), failing command, verify pass/fail, plan with problems or no shape not run (and no run created); shape-rule messages; shape needs input and run name; verify messages.
- **`test_labs.py`**: copies `bin lib agents labs` to a temp kit (excluding learner files), puts its `bin` on `PATH`, sets `PAUSE=0`, `WORK_SECONDS=1`, and walks every lab like a learner, asserting the first `[to do]` line at each stage and the outputs quoted in B.12, ending with `All done.` and exit 0. `EveryLab` checks the ten lab folder names, the five README headings, and that `check.sh`, `*.sh` and `tools/*.sh` are executable.
- **`test_notebooks.py`**: every notebook matches its source (`make_notebooks.py --check`) and every source has a notebook; runs each notebook's code cells in a fresh Python with `SWARM_PORT=1` (so the viewer is "not running"), `PAUSE=0`, `WORK_SECONDS=0.3`, standard library only, and checks the same numbers as the shell labs (e.g. lab 5 `finder read the input (491 words) and produced 54 words.`, `reporter was passed 15 words by counter and produced 11 words.`; lab 8 `The team's answer: None`, `The team's answer: 830   The right answer: 1200`; lab 9 the four cost lines; capstone wrong then right after adding the adder, and as an orchestrator).
- **`rocky9.sh`** (needs Docker and the built tarball): runs `rockylinux:9` with `--network none`, user 1000, a tmpfs home; unpacks, installs, `swarm --version`, `swarm check` on the sample plan, starts `swarm serve` in the background, runs the sample with `PAUSE=0`, `swarm runs`, then with Python checks the page contains `<div id="root">`, `/api/runs` lists exactly `sample` with 17 events, and the `current` stream yields 17 events starting `agent_spawned` and ending `agent_finished`; then runs the unit tests on that Python and prints `ROCKY 9 CHECK PASSED`.

#### B.16 The shared contract file (`labkit/tests/contract.jsonl`)

21 lines, one of every event type the kit can record, including optional fields both present and absent:

```json
{"ts":100.0,"type":"agent_spawned","agent":"lead","budget":400,"orchestrator":true}
{"ts":100.1,"type":"agent_spawned","agent":"w1","budget":200,"parent":"lead"}
{"ts":100.2,"type":"brief_sent","from":"lead","to":"w1","tokens":6}
{"ts":100.3,"type":"agent_status_changed","agent":"w1","status":"working"}
{"ts":100.4,"type":"context_changed","agent":"w1","delta":3}
{"ts":100.5,"type":"result_returned","from":"w1","to":"lead","tokens":2,"rawTokens":300}
{"ts":100.6,"type":"agent_finished","agent":"w1"}
{"ts":100.7,"type":"agent_finished","agent":"lead","ok":false}
{"ts":100.8,"type":"agent_spawned","agent":"peer","budget":500}
{"ts":100.9,"type":"message_sent","from":"w1","to":"peer","tokens":4}
{"ts":101.0,"type":"handoff","to":"w1"}
{"ts":101.1,"type":"handoff","to":"peer","from":"w1"}
{"ts":101.2,"type":"memory_write","agent":"w1","key":"findings"}
{"ts":101.3,"type":"memory_read","agent":"peer","key":"findings","tokens":3}
{"ts":101.4,"type":"memory_read","agent":"peer","key":"findings"}
{"ts":101.5,"type":"conflict","agents":["w1","peer"],"key":"findings"}
{"ts":101.6,"type":"failure","agent":"w1"}
{"ts":101.7,"type":"retry","agent":"w1","attempt":1,"tokens":6}
{"ts":101.8,"type":"retry","agent":"w1","attempt":2}
{"ts":101.9,"type":"tool_call","agent":"peer","tool":"search","tokens":2}
{"ts":102.0,"type":"tool_call","agent":"peer","tool":"search"}
```

How each side uses it:

- **Kit side** (`test_runs.py::test_events_use_the_viewers_field_names`): makes these exact calls — `spawn lead (orchestrator, 400)`, `spawn w1 (parent lead, 200)`, `brief w1 "find the bug in file a"`, `status w1 working`, `read w1 "one two three"`, `result w1 "done it" raw=300`, `finish w1`, `finish lead ok=False`, `spawn peer (500)`, `message w1→peer "have you seen this"`, `handoff w1`, `handoff peer from w1`, `note w1 findings`, `recall peer findings "three words here"`, `recall peer findings`, `conflict w1 peer findings`, `fail w1`, `retry w1 1 "find the bug in file a"`, `retry w1 2`, `tool peer search "two words"`, `tool peer search` — and asserts the recorded lines equal the contract lines with `ts` removed (key order matters only in the file; equality is by value). This pins field names, which optional fields are written when, and the word counts.
- **Viewer side** (`live.test.ts`): every contract line must parse; the first 8 lines form a small complete team used for script tests; the whole file must produce a valid, fully drawn script (baton, memory conflict, tools, retries). It is imported directly from the kit's folder (`?raw`), so neither side can change the format without the other's tests failing.

#### B.17 Things to keep identical when rebuilding

- The run file is append-only JSONL; a restart is a new file replacing the old one (new inode), never truncation.
- `current` is reserved and means "the last run started" in both the server and the viewer.
- Name regex `^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$` is the same in `runs.py` and `stream.ts`.
- Default budget 500 in both `runs.py` and `layout.ts`.
- Token counting is whitespace word count everywhere; `swarm show` totals and the viewer's token meter follow the same receive/read rules.
- The viewer uses relative URLs (`api/runs`, `api/runs/NAME/events`) and a relative build base, so it works from whatever folder and port `swarm serve` uses.

#### B.18 Open points

Everything above was read from the code, the READMEs and the tests. Three points were not checked further:

- UNVERIFIED: the visual effects listed under "Viewer" for each lab come from the lab READMEs. They were not checked in a running browser.
- UNVERIFIED: the lab 6 broken-run figures (steps `2 4` done twice, `3 5` never done, 2 or 3 batons at once) depend on timing. They are what `test_labs.py` asserts, but no run on a Rocky 9 machine was seen.
- RESOLVED: how `actionLaps` laps are derived and drawn is specified in section 3 (laps.ts) and section 2 (Loop).

## 7. Build, test, delivery and documentation

### Building the viewer

```bash
cd visualizer
npm ci            # or npm install from the class/enterprise registry mirror
npm test          # vitest run
npm run build     # tsc --noEmit && vite build  -> visualizer/dist/
npm run dev       # local development server
```

- `vite.config.ts`: `base: './'` (relative paths, so the site works from any
  folder `swarm serve` serves), `plugins: [react()]`, and vitest settings
  `test: { environment: 'node', include: ['src/**/*.test.ts'] }`. All tests are
  pure TypeScript run in Node; none render React or WebGL.
- The build output is `dist/index.html`, one CSS file and one JavaScript
  bundle under `dist/assets/`. Vite warns that the bundle is over 500 kB
  (three.js); this is expected and harmless.

### Test inventory (acceptance criteria)

The viewer has 22 test files and 370 tests. Sections 2 to 6 list what each
pins. Counts per file, as a target for the rebuild:

| File | Tests | What it guards |
|---|---|---|
| lessons/lessons.test.ts | 100 | every lesson: validation, caption rules, step length, forms per lesson, laps per lesson, intro specifics |
| theme/palette.test.ts | 66 | each pair of hues stays apart (ΔE ≥ 15) for normal, protan, deutan, tritan vision; each hue has contrast ≥ 3 on the background |
| timeline/sceneAt.test.ts | 46 | the scene state at given times, including the harness/intro behaviour |
| live/live.test.ts | 30 | run-file parsing, pacing, layout, scriptFromRun, streaming, the shared contract file |
| timeline/playback.test.ts | 20 | play/pause/seek/speed/step; same scene however a time is reached |
| timeline/validate.test.ts | 17 | each script check and its message |
| scene/sceneLayout.test.ts | 11 | positions of tools, memory, packets |
| ui/settingsStore.test.ts | 8 | low-effects setting, automatic switch persistence |
| scene/harnessFrame.test.ts | 8 | harness ring geometry, stations, shelf spots |
| scene/sceneLabels.test.ts | 7 | which labels exist and where |
| timeline/forms.test.ts | 6 | forms introduced by events |
| timeline/camera.test.ts | 6 | camera easing between steps |
| scene/labels/separateLabels.test.ts | 6 | labels never overlap |
| ui/thumbnail.test.ts | 5 | landing-page lesson maps |
| ui/frameRate.test.ts | 5 | automatic low-effects switch |
| ui/describe.test.ts | 5 | tooltip wording |
| timeline/reducedMotion.test.ts | 5 | calm scene and still camera |
| timeline/laps.test.ts | 5 | derived loop laps |
| timeline/emphasis.test.ts | 4 | dimming |
| scene/screenBars.test.ts | 4 | screen text as bars |
| lessons/find.test.ts | 4 | `?lesson=` lookup |
| timeline/steps.test.ts | 2 | step lookup |

The lab kit has 87 `unittest` tests: test_labs.py (22), test_notebooks.py
(14), test_plan.py (13), test_runs.py (15), test_run.py (9), test_server.py (9),
test_show.py (5). Run with:

```bash
cd labkit
python3 -m unittest discover -s tests -t .
```

`labkit/tests/rocky9.sh` (needs Docker) installs the built tarball in a clean
`rockylinux:9` container with `--network none` and a non-root user, the way a
learner would, and runs the checks. `labkit/tests/contract.jsonl` is a shared
example run read by both the kit's tests and the viewer's `live.test.ts`; it
keeps the two sides agreeing on the event format.

`tools/test_txt_transfer.py` has 8 tests for the transfer tool:
`python3 -m unittest discover -s tools`.

### Packaging the lab kit

`labkit/build.sh` (developers only; needs Node for the viewer):

1. Builds the viewer (`npm ci && npm run build`) unless `SKIP_VIEWER_BUILD=1`.
2. Copies `bin`, `lib`, `agents`, `labs`, `sample`, `install.sh`, `README.md`
   into a staging folder `swarm-labkit/`, and `visualizer/dist` as
   `swarm-labkit/site`.
3. Copies the built notebooks (`*.ipynb`, `swarmlab.py`, `README.md`,
   `requirements.txt`) into `swarm-labkit/notebooks/`.
4. Removes `__pycache__` and anything a developer made while trying the labs
   (`work`, `predict.txt`, `explain.txt`, `orchestrator.json`,
   `peer-broken.sh`, `writer-locked.sh`, `my-team.sh`, `decision.txt`,
   `present.txt`, `labs/capstone/plan.json`, `labs/capstone/briefs`).
5. Marks the scripts executable and writes a reproducible tarball
   (`tar --sort=name --owner=0 --group=0 --numeric-owner -czf`) to
   `labkit/dist/swarm-labkit.tar.gz`.

Learners install with `tar -xzf swarm-labkit.tar.gz -C ~` then
`~/swarm-labkit/install.sh` (section 6).

### Review preview (optional)

`.github/workflows/pages.yml` builds and tests the viewer on every push to
`main` (Node 22, `npm ci`, `npm test`, `npm run build`) and publishes
`visualizer/dist` to GitHub Pages as a preview for reviewers. Learners never
use it. On an enterprise system, any static file host (or `swarm serve`)
does the same job.

### Documentation to carry across

These files are plain Markdown and are part of the course, not only of the
code. Transfer them as they are if the route allows text; they are also good
input for the rebuilding agent:

- `docs/instructor-guide.md`: before the class, timings, how to run a lesson,
  teaching the introduction (with the mapping handout table), how every lab
  works, answers to every predict question, common mistakes, questions
  learners ask, known limits.
- `docs/learner-setup.md`: what you need, install the kit, start the viewer,
  try the sample, using the viewer, doing a lab, editing files with vi, if
  something goes wrong.
- `docs/audit.md`: each design principle checked against each lesson and lab,
  with notes on what is still imperfect.
- `labkit/README.md` and each `labkit/labs/*/README.md`: the learner-facing
  lab instructions.

### Transfer tool

`tools/txt_transfer.py` converts a folder to `.txt` files and back
(`convert [DEST] [--src DIR] [--text-only]`, `revert SRC [DEST]`). Every
stored name has one dot, before `txt`; text is copied unchanged; binaries are
base64 (or left out with `--text-only`); `TXT_MANIFEST.txt` records path,
mode and SHA-256 so `revert` restores the exact folder or writes nothing.
Where a transfer route blocks source code itself, rebuild from this
specification instead.

## 8. Open questions

These points could not be settled from the source alone. Decide each one, keep
the decision in the theme or the lesson script, and record it in
`REBUILD-NOTES.md`.

1. **Error shell in reduced motion (section 2).** With reduced motion the scene
   clock is frozen at `timings.stillAt` (0.6 s). That falls after the "on" part
   of the error flicker (0.9 s × 0.6 = 0.54 s), so the error shell is drawn at
   `look.opacity.errorDim` (0.35) with no rotation. It is unclear whether that
   was intended or whether it should show at full strength. The error state is
   still marked by its warning icon either way.
2. **Dependency versions (section 4).** The versions in "Technology" are copied
   from `package.json`. Use whatever the enterprise registry offers. Section 1
   explains which APIs the code relies on, so older majors work with small
   changes.
3. **Duplicate agent names in the token meter (section 4).** The meter's list
   uses agent names as React keys. No lesson or lab has two agents with the same
   name, but a learner's lab run could. Keying by agent id avoids the problem.
4. **Lab visuals (section 6).** What each lab "looks like in the viewer" comes
   from the lab READMEs, not from watching a browser. Check by running each lab
   once.
5. **Lab 6 broken-run numbers (section 6).** Some steps done twice, others
   never, and 2 or 3 batons at once: these depend on timing. They match what
   `test_labs.py` asserts.
