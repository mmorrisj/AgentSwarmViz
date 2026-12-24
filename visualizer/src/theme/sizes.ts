/** Every size in scene units (one unit is roughly a subagent's diameter and a half). */
export const sizes = {
  agent: {
    radius: 0.42,
    orchestratorRadius: 0.68,
    segments: 48,
    /** Soft shell around the sphere that reads as glow, even with bloom off. */
    haloScale: 1.28,
    swirlRadiusFactor: 0.62,
    swirlTube: 0.035,
    swirlArc: Math.PI * 1.1,
    outlineScale: 1.42,
    outlineWidth: 0.025,
    iconSize: 0.34,
    iconLift: 0.5,
    errorSpikes: 9,
    errorSpikeDepth: 0.22,
    coreFactor: 0.6,
    nameDrop: 0.16,
    waitPulseFrom: 1.04,
  },
  ring: {
    /** Ring radius as a multiple of its agent's radius. */
    radiusFactor: 1.75,
    width: 0.075,
    trackWidth: 0.03,
    segments: 96,
    /** Overflow spills onto a second, outer ring. */
    overflowGap: 0.1,
    overflowDash: 12,
    /** Share of the ring that counts as nearly full. A tick marks this point. */
    warnAt: 0.8,
    tickLength: 0.16,
    tickWidth: 0.035,
    /** How far past full the overflow arc can show. */
    maxOverflow: 0.5,
  },
  tether: { width: 1.4, peerArcLift: 1.5, peerArcWidth: 1.2 },
  packet: {
    briefWidth: 0.3,
    briefHeight: 0.4,
    briefDepth: 0.04,
    briefFold: 0.1,
    briefLineInset: 0.05,
    resultRadius: 0.17,
    resultLargeRadius: 0.36,
    /** A result of this many tokens, or more, is drawn at the large size. */
    largeAtTokens: 400,
    peerRadius: 0.16,
    writeSize: 0.2,
    arrowLength: 0.24,
    arrowRadius: 0.1,
    arrowGap: 0.3,
    trailLength: 0.9,
    shardCount: 7,
    shardSize: 0.11,
    shardSpread: 0.42,
  },
  summarising: { steps: 4, spacing: 0.72 },
  baton: { radiusFactor: 2.5, tube: 0.05, rayCount: 8, rayLength: 0.22, rayWidth: 0.06, lift: 0.0 },
  tool: { /** How far outside its agent a tool sits. */ reach: 1.9, /** Degrees between tools called by the same agent. */ fanStep: 22, /** Direction (degrees) used when the centre agent calls a tool. */ centreAngle: 250, size: 0.2, beamWidth: 0.9, orbitWidth: 0.5, orbitSegments: 128, /** The longest name shown beside a tool that is not on its harness's ring. */ tagChars: 18 },
  memory: { /** How far below the centre the disc sits. */ drop: 2.7, /** How far out from the middle a write lands, as a share of the radius. */ landing: 0.6, radius: 2.3, height: 0.12, rimTube: 0.03, grooves: 3, segments: 96 },
  conflict: { burstRadius: 0.34, burstPoints: 8, burstInner: 0.45, gap: 0.2 },
  retry: { badgeRadius: 0.2 },
  /** The small lesson maps on the landing page, in pixels. `maxScale` is pixels per scene unit. */
  thumbnail: { width: 160, height: 100, agent: 6, orchestrator: 10, pad: 6, maxScale: 13, memoryHeight: 10 },
  /**
   * Rule-based layout for lab runs. Agents with no parent stand in a row.
   * Subagents stand on a ring around their parent, in fixed places that never
   * move when more join: left and right of the front first, then round the sides.
   */
  live: {
    rootSpacing: 4.5,
    ringRadius: 4.8,
    /** A ring around a subagent is smaller, so a team's own subagents stay close to it. */
    innerRingScale: 0.6,
    perRing: 8,
    /** Degrees between neighbouring places on a ring. */
    slotAngle: 45,
    /** Each further ring is this much wider than the first. */
    ringStep: 0.75,
    /** The camera stands back by `base` plus a share of how wide and deep the team is. */
    camera: { min: 9, base: 6.5, perWidth: 0.8, perDepth: 1.1 },
    /** Above this many events, the transport shows a count in place of one dot per event. */
    maxDots: 12,
    /** Shared memory sits this far below the centre in a lab run: low enough to show in front of the ring of subagents, not across it. */
    memoryDrop: 4.1,
    /**
     * A run recorded from a real harness (Claude Code) draws the harness stack: a fixed frame this far
     * out from the first agent in every direction, so it never grows or moves as subagents join, and a
     * camera at least this far back, lifted to show the caller at the top.
     */
    harnessReach: 6.6,
    stackDistance: 20,
    /** The screen shows a request or answer as bars of the right length, never the words: at most this many characters. */
    requestChars: 44,
    answerChars: 88,
  },
  /** The frame round the agents a harness runs: how far it reaches past them, and how far below their centres it lies. */
  /**
   * A harness drawn as a stack: the agents on the floor, its tools and skills on a layer above them,
   * and the harness itself as a slab on top. `tools` and `slab` are heights above the agents' centres.
   */
  harness: { pad: 1.6, drop: 1.1, corner: 0.6, cornerSegments: 8, lineWidth: 1.3, tools: 2.6, slab: 5.0, /** The rings' radius, as a share of the half the footprint that is narrower. */ ringShare: 0.78, ringWidth: 2.2, ringSegments: 128, /** How far a tool's spoke reaches out past the tool ring. */ spoke: 0.9, /** The arc (degrees) round the back of the tool ring that tools spread over. */ arc: 220, /** Where each ring's name sits: its angle (degrees, 90 is the front) and how far outside the ring. */ labelAngle: 40, labelOut: 0.6, /** The machine under it all: the height of its dashed ring, under the agents, and its dashes. */ machine: -1.1, machineDash: 0.3, machineGap: 0.22 },
  /**
   * The gate, between the agents and their tools: its height above the agents, the gap between its two
   * thin rings, how thick its lit part is, the size of the sign that says what it decided, and how far
   * above the call that sign floats.
   */
  gate: { y: 1.3, band: 0.16, width: 1.8, lit: 0.05, sign: 0.36, signLift: 0.5, question: 0.3 },
  /** The shelf of tools and skills along the back of a harness frame. */
  shelf: { inset: 1.2, /** How far behind the middle of the layer the row of tools stands. */ back: -0.4, /** How far the tools float above their layer. */ lift: 0.35, cardWidth: 0.42, cardHeight: 0.56, ribbon: 0.12, litScale: 1.5, /** Where a shelf item's name starts, in pixels at the reference height: just above it. */ labelOffset: [0, -34] as const },
  /** Links from an agent up to the tools it may use, shown while its tools are granted. */
  access: { width: 1.1, dash: 0.16, gap: 0.12 },
  /**
   * The caller's screen on the slab: rows of thin bars that stand for text. `perRow` characters fit
   * across, `rows` rows fit from back to front. `width` and `margin` are in scene units.
   */
  screen: { width: 3.4, depth: 2.4, lift: 0.01, perRow: 22, rows: 6, barDepth: 0.13, backingOpacity: 0.6 },
  /** Whoever calls a harness: a person or a schedule, standing at the top of the stack. */
  caller: { /** How high above the harness ring the caller stands, and how far behind the screen's middle. */ above: 2.0, back: 0.6, head: 0.26, body: 0.3, bodyHeight: 0.75, clock: 0.42, /** Inner edge of the clock's rim, as a share of its radius. */ rim: 0.82, hand: 0.05, detail: 24 },
  /** A pulse along a line, in a run at real speed: the lit core's width and its soft glow's, in pixels, and the bright head's radius. */
  pulse: { width: 6, halo: 16, head: 0.13 },
  /** The agent loop: a track round the agent, and the marker that goes round it once per turn. */
  loop: { radiusFactor: 1.7, marker: 0.16, markerDetail: 16, width: 1.1, segments: 96, dash: 0.18, gap: 0.14 },
  ground: { y: -3.3 },
  /** The tool tally panel: how many tools it lists before folding the rest under "more". */
  tally: { rows: 6 },
  label: { gap: 6, margin: 10, nameGap: 4, maxPasses: 60, /** Where a step's tag on an agent starts, in pixels at the reference height: above it. */ tagOffset: [0, -70] as const, /** Label offsets are authored for a window this tall, in pixels, and scale with it. */ referenceHeight: 1000 },
} as const;
