# M1 Style Tile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A scaffolded visualizer with one static, labelled scene showing every visual form, in full and low-effects modes.

**Architecture:** Authored layout data (`scene/tile/tileLayout.ts`) feeds dumb scene components (one per visual form) that take plain props. All colours, sizes and durations come from `theme/`. Labels are DOM elements positioned by projecting 3D anchors, then separated by a pure function.

**Tech Stack:** Vite, TypeScript, React, React Three Fiber, drei, `@react-three/postprocessing`, zustand, vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-m1-style-tile-design.md`

## Global Constraints

- No dependencies beyond: vite, typescript, react, react-dom, three, @react-three/fiber, @react-three/drei, @react-three/postprocessing, zustand, vitest (plus their type packages and the Vite React plugin).
- All dependencies bundled. No CDN links, no run-time font or asset fetches.
- Every colour, size and duration comes from `src/theme/`. No magic numbers in components.
- Never colour alone: every state also differs by shape, icon or motion.
- Motion means something happened: only state loops (swirl, pulse, flicker) animate.
- Learner-facing text is plain language.

## Review Focus

- WebGL unavailable (remote desktop, old browser): show a plain-language message instead of a blank page.
- Narrow or short window: labels stay on screen and do not overlap.
- Software rendering with no GPU: low-effects mode stays legible.
- Orbiting the camera: labels follow their anchors without flicker; labels behind the camera hide.
- High pixel ratio in full mode is capped so laptops do not stall.

---

### Task 1: Scaffold, theme, palette test

**Files:** `visualizer/{package.json,tsconfig.json,vite.config.ts,index.html}`, `src/main.tsx`, `src/theme/{palette,sizes,timings,effects,index}.ts`, `src/theme/colourVision.ts`, `src/theme/palette.test.ts`, empty `src/{lessons,timeline,live}/`.

**Produces:** `palette` (named colours), `sizes`, `timings`, `effects: Record<'full'|'low', EffectsSettings>`; `simulate(hex, kind: 'protan'|'deutan'|'tritan'): Lab`, `deltaE(a: Lab, b: Lab): number`.

- [ ] Write `palette.test.ts`: for every pair of the semantic hues (`agent`, `result`, `peer`, `baton`, `warn`, `error`), under normal vision and each simulated kind, `deltaE >= MIN_HUE_DISTANCE`; every hue against `background` has contrast ratio >= 3.
- [ ] Run `npm test`, see it fail; implement theme and colour-vision helpers; see it pass.
- [ ] `npm run build` succeeds. Commit.

### Task 2: Label separation

**Files:** `src/scene/labels/separateLabels.ts`, `separateLabels.test.ts`.

**Produces:** `separateLabels(boxes: LabelBox[], bounds: {width:number;height:number}): LabelBox[]` where `LabelBox = {id:string; x:number; y:number; w:number; h:number}` (top-left origin). Deterministic, order-stable, keeps boxes inside bounds.

- [ ] Tests: two overlapping boxes come out non-overlapping; non-overlapping input is unchanged; output stays within bounds; same input gives same output.
- [ ] Implement; tests pass. Commit.

### Task 3: Scene components

**Files:** `src/scene/{Agent,ContextRing,Tether,Packet,Summarising,Baton,Tool,MemoryDisc,Conflict,FailureShatter,RetryBadge,Glow,Icons}.tsx`, `src/scene/labels/{LabelProjector,LabelOverlay}.tsx`, `src/ui/settingsStore.ts`.

**Produces:** components taking plain props (positions as `[x,y,z]` tuples, `state: AgentState`, `fill: number`), `useSettings` with `lowEffects` and `toggleLowEffects`.

- [ ] Implement each form per the spec's visual-language table, reading only from `theme/`.
- [ ] `npm run typecheck` passes. Commit.

### Task 4: Tile, modes, overlay UI

**Files:** `src/scene/tile/{tileLayout.ts,StyleTile.tsx}`, `src/ui/{EffectsToggle,TokenMeter,NoWebGL}.tsx`, `src/App.tsx`, `src/styles.css`.

- [ ] Compose the tile; add toggle (also `?low=1`), token meter with hover breakdown, WebGL fallback message.
- [ ] Screenshot both modes with headless Chromium at 1600x1000 and 1024x700; fix overlaps and legibility until clean.
- [ ] Commit.

### Task 5: Hand-off

- [ ] README with run instructions; screenshots in `docs/screenshots/`.
- [ ] `npm test`, `npm run typecheck`, `npm run build` all pass. Push; open draft pull request with screenshots.
