/**
 * Every colour in the visualizer. Components never write a colour literal.
 *
 * The six semantic hues are based on the Okabe-Ito set, which stays
 * distinguishable for the common kinds of colour-blindness. palette.test.ts
 * checks this. Colour is never the only cue: each hue is paired with a shape,
 * icon or motion elsewhere in the theme.
 */
export const hues = {
  /** Agents, their tethers and their context rings. */
  agent: '#78C6FF',
  /** Results and summaries travelling back up, and the done check mark. */
  result: '#12A678',
  /** Round messages between peers. */
  peer: '#D98BB9',
  /** The baton halo: who is in charge now. */
  baton: '#F0E442',
  /** Context ring nearly full. */
  warn: '#E69F00',
  /** Error, overflow, conflict and failure. */
  error: '#FF4B33',
} as const;

export type HueName = keyof typeof hues;

export const neutrals = {
  background: '#070B14',
  fog: '#070B14',
  /** Briefs are neutral: the document shape carries the meaning. */
  brief: '#E8EEF7',
  /** Tools stay visually quiet. */
  tool: '#7C8799',
  toolBeam: '#9AA6B8',
  memory: '#1B2A44',
  memoryRim: '#8FA3C4',
  /** The frame of a harness: quiet, because it is the setting, not an actor. */
  harness: '#B8C4D9',
  /** Whoever calls a harness: a person or a schedule. Neutral, because it is outside the system. */
  caller: '#D7DEEA',
  /** Skills on a harness shelf: quiet cards, told apart from briefs by shape. */
  skill: '#B8C4D9',
  ringTrack: '#2A3550',
  text: '#F2F5FA',
  textMuted: '#9AA7BD',
  panel: 'rgba(12, 18, 32, 0.82)',
  panelBorder: 'rgba(143, 163, 196, 0.28)',
  white: '#FFFFFF',
} as const;

export const palette = { ...hues, ...neutrals } as const;
export type ColourName = keyof typeof palette;
