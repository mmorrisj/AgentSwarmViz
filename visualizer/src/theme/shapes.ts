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
  /** A compaction: how far in the ring squeezes at most (a share of its radius), and how bright its outline gets. */
  compact: { squeeze: 0.22, outline: 0.9 },
  baton: { rayOffset: 0.9 },
  brief: { rows: [-1, 0, 1] as const, rowSpacing: 0.2, rowDrop: 0.05, rowHeight: 0.07 },
  result: { tilt: [0.5, 0.7, 0] as const, sideFactor: 1.5 },
  coin: { thickness: 0.4 },
  shard: { innerSpread: 0.45, heightSpread: 0.45, heightSteps: 3, sizeStep: 0.5, spin: 2 },
  peerArc: { dash: 0.18, gap: 0.12, trailShare: 0.5, /** How far back along the arc (0 to 1) a message's streak begins. */ trailBack: 0.12 },
  /**
   * A call to a tool on a harness's tool ring, as a round trip: the call travels up for the first
   * share of the time, the tool runs for the next, and the result comes back down for the rest.
   */
  toolRound: { up: 0.38, run: 0.24, resultScale: 0.7, callScale: 0.75, runGlow: 1.6, /** The spot on the machine where a running tool does its work, as a share of a tool's size. */ machineGlow: 0.8 },
  /**
   * A tool call at the gate. An allowed call is a normal round trip, and the gate lights for `lit` of
   * its time as it passes. The other times are shares of the whole call at which each part ends.
   * Asked: the call reaches the `gate`, the question reaches the person (`asked`), they make up their
   * mind (`decided`), the answer is back (`answered`), the call goes on to the `tool`, which has `run`,
   * and the result returns. Its tool bursts over `ripple` of the time, and the sign turns to a check
   * mark for `lit` after the answer. Refused: the call reaches the `gate`, is held there until `held`,
   * and the reason goes back to the agent. `arc` is the lit part of the ring, in degrees.
   */
  gate: {
    arc: 40,
    arcSegments: 24,
    lit: 0.16,
    ask: { gate: 0.1, asked: 0.24, decided: 0.46, answered: 0.58, tool: 0.68, run: 0.8, lit: 0.1, ripple: 0.2 },
    refuse: { gate: 0.22, held: 0.6 },
    /** The question mark: its hook's radius and thickness, stem and dot, as shares of the sign. */
    question: { hook: 0.3, thick: 0.13, hookY: 0.2, stemY: -0.2, stem: 0.2, dotY: -0.55, dot: 0.1 },
    /** The no-entry bar, as shares of the sign. */
    bar: { width: 1.3, height: 0.36 },
  },
  /**
   * A pulse along a line (runs at real speed): the lit segment sweeps from sender to receiver over
   * the first `sweep` share of the time and is `length` of the line long; from `land` on, the
   * packet's own shape shows at the receiver and fades, so the kind is never told by colour alone.
   * `samples` is how many points draw the lit segment.
   */
  pulse: { sweep: 0.55, length: 0.45, land: 0.45, samples: 24 },
  /**
   * A ring of a harness is hit (a call reaches a tool, or a request or answer passes the screen): over
   * `share` of the hitting event's time the ring pulses once, swelling to `bright` times its width and
   * back. The tool that was hit also bursts: `burst.echoes` flat rings spread out round it one after
   * another, each `burst.echoGap` of the ripple behind the one before, from radius `burst.from` to
   * `burst.to` (scene units), drawn `burst.width` times the ring's width with `burst.segments` sides.
   */
  ripple: {
    share: 0.7,
    bright: 3.5,
    burst: { echoes: 3, echoGap: 0.22, from: 0.2, to: 1.0, width: 1.6, segments: 48 },
    /**
     * Low-effects mode has no bloom and no antialiasing, where wide see-through lines speckle. So
     * there the pulse is drawn as solid tubes, which look as thick from any angle. Thicknesses are
     * tube radii in scene units at the pulse's peak: a bright `core`, and a soft `halo` round it at
     * `haloOpacity` standing in for the glow. Each burst ring is a `burst` tube.
     */
    noBloom: { core: 0.085, halo: 0.24, haloOpacity: 0.35, burst: 0.04, tubeSides: 8 },
  },
  trail: { /** On a route with a corner, how far back along it (0 to 1) a packet's streak starts. */ routeBack: 0.06, widthFactor: 2 },
  /** The retry badge's circular arrow, as SVG paths on a 24-unit grid. */
  retryIcon: { size: 13, box: '0 0 24 24', arc: 'M12 5a7 7 0 1 1-6.6 4.7', head: 'M12 1.2 7.4 5l4.6 3.8z', stroke: 2.6 },
  leaderDot: 2.5,
  /** Conflict: the two writes meet by `meetAt` of the way through, then the clash grows. */
  conflict: { lift: 0.9, /** The clash happens this far towards the front of the disc (share of its radius), clear of the agent above. */ forward: 0.5, meetAt: 0.6, burstFrom: 0.55, burstGrow: 0.2, tilePose: 0.85 },
  /**
   * A tool call that failed: red pieces burst from the tool, `scale` times the size of a broken packet's.
   * They start `from` of the way out, and stay solid until `fadeFrom` of the time has passed.
   */
  toolFailure: { scale: 2.8, from: 0.35, fadeFrom: 0.5, calmSpread: 0.6 },
  /** Failure: the packet travels this far towards the parent, then breaks. */
  failure: { breakAt: 0.4, travelShare: 0.45, lift: 0.9, /** How far apart the pieces sit when they are drawn still, in reduced motion. */ calmSpread: 0.6 },
  badge: { packetLift: 0.45, agentCorner: 1.15 },
  /** Memory entries rest on the disc, spaced round its inner part. */
  entry: { ringShare: 0.3, turn: 2.4, markLift: 0.35, markScale: 0.5 },
  /** An agent's name tag appears once it has grown in this far. */
  nameAppearsAt: 0.5,
} as const;
