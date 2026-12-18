# M1 style tile: short design

## Intent
The module teaches subagents and swarms through ten authored 3D lessons and
matching terminal labs. Everything later depends on one shared visual
language, so M1 exists to get that look reviewed and approved, in full and
low-effects modes, before any motion or lesson content is built on it.

## Goals
- Scaffold `visualizer/` (Vite, TypeScript, React, React Three Fiber, drei,
  `@react-three/postprocessing`, zustand, vitest) with the folder layout from
  the build spec.
- One static scene showing every visual form from the spec's visual-language
  table at once, each labelled.
- A low-effects toggle: no bloom, fog or shadows, simpler materials, pixel
  ratio 1. All content stays legible.
- Screenshots of both modes attached to the pull request.

## Non-goals
- Timeline, playback, lesson scripts, captions, legend, tooltips (M2 to M4).
- Automatic low-effects switching on low frame rate (M4).
- Anything in `labkit/`.

## Anti-goals
- Decorative motion. Only state-encoding loops run (working swirl, waiting
  pulse, error flicker). Packets are frozen mid-path.
- Colour as the only cue for any state.
- Magic numbers in components. Every colour, size and duration is in `theme/`.
- Network fetches at run time (fonts, CDN assets).

## Constraints
- No dependencies beyond the spec's list.
- Must render without a GPU (software WebGL) in low-effects mode.

## Approaches
1. **Tile first, hand-authored (chosen).** One component per visual form in
   `scene/`, placed by an authored layout file. Matches the milestone order
   and gets the look in front of the reviewer soonest. Components take plain
   props, so M3 can drive them from timeline state without rewrites.
2. **Timeline first, tile derived from a script.** Cleaner long term but
   delays the look review behind engine work, against the milestone order.
3. **2D mockup first.** Fast, but would not show bloom, fog, depth or
   low-effects behaviour, which is what the review is for.

## Design
- **Theme:** `theme/palette.ts` (five hues based on Okabe-Ito plus neutrals
  and the red reserved for error and overflow), `theme/sizes.ts`,
  `theme/timings.ts`, `theme/effects.ts` (settings for full and low modes).
- **Scene components** (`scene/`): Agent (with state), ContextRing, Tether,
  Packet (brief, result, peer message), Summarising, Baton, Tool, MemoryDisc
  (write, read), Conflict, FailureShatter, RetryBadge, Label.
- **Tile layout** (`scene/tile/`): orchestrator in the centre and larger;
  subagents on a ring around it showing idle, working, waiting, done, error;
  context rings at part-full, amber and overflow; memory disc below; tool on
  an outer orbit.
- **Labels:** DOM elements anchored to 3D points, with a small pass that
  nudges overlapping labels apart. Crisp in both modes, no font fetch.
- **Token meter:** a DOM overlay in the corner (static value in M1).
- **Low-effects:** a zustand flag; toggled from a button; switches the
  effects settings and material variants.
- **Tests:** palette hues stay distinguishable under simulated colour-blind
  vision; label overlap pass separates overlapping boxes.

## Left to the builder
Exact hue values, geometry detail, tile composition and camera angle, within
the rules above. Expect a round or two of look changes after review.
