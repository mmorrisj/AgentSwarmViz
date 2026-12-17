/**
 * Shape detail: outlines, proportions and mesh smoothness. These decide how
 * each form is drawn, as opposed to sizes.ts, which decides how big it is.
 */
type Point = readonly [number, number];

export const shapes = {
  /** How many flat faces make up each curved surface. Higher is smoother. */
  detail: { swirlTube: 8, swirlArc: 40, batonTube: 12, batonRing: 72, iconCircle: 32, iconDot: 16, coin: 24, arrow: 12, peerPacket: 24, peerArc: 32, overflowDash: 8 },
  /** Small lift between flat layers so they never flicker against each other. */
  layer: 0.002,
  agent: {
    swirlTilts: [[Math.PI / 2.6, 0, 0], [Math.PI / 1.7, Math.PI / 2, 0.6]] as const,
    /** The error shell turns by this much (radians) on each flicker. */
    errorTurn: [1.3, 2.1] as const,
    /** Where the state icon sits, as multiples of the agent radius and icon lift. */
    iconAcross: 0.85,
    iconUp: 0.5,
  },
  icon: {
    check: [[-0.5, 0], [-0.1, -0.4], [0.5, 0.3], [0.35, 0.45], [-0.1, -0.05], [-0.35, 0.15]] as readonly Point[],
    triangle: [[0, 0.55], [-0.6, -0.45], [0.6, -0.45]] as readonly Point[],
    backing: 0.82,
    rim: 0.95,
    checkScale: 0.95,
    warningScale: 1.2,
    barWidth: 0.13,
    barHeight: 0.4,
    barY: 0.05,
    dotRadius: 0.08,
    dotY: -0.3,
  },
  ring: { dashFill: 0.55, dashesPerStep: 2 },
  baton: { rayOffset: 0.9 },
  brief: { rows: [-1, 0, 1] as const, rowSpacing: 0.2, rowDrop: 0.05, rowHeight: 0.07 },
  result: { tilt: [0.5, 0.7, 0] as const, sideFactor: 1.5 },
  coin: { thickness: 0.4 },
  shard: { innerSpread: 0.45, heightSpread: 0.45, heightSteps: 3, sizeStep: 0.5, spin: 2 },
  peerArc: { dash: 0.18, gap: 0.12, trailShare: 0.5 },
  trail: { widthFactor: 2 },
  /** The retry badge's circular arrow, as SVG paths on a 24-unit grid. */
  retryIcon: { size: 13, box: '0 0 24 24', arc: 'M12 5a7 7 0 1 1-6.6 4.7', head: 'M12 1.2 7.4 5l4.6 3.8z', stroke: 2.6 },
  leaderDot: 2.5,
} as const;
