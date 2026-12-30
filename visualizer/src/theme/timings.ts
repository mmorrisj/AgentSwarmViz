/** Every duration, in seconds. Motion only ever shows state or an event. */
export const timings = {
  /**
   * Laps of the agent loop added before each action, in lessons that ask for them: how long
   * before the action a lap starts, the shortest lap worth drawing, and how soon after an
   * agent appears its first lap may start.
   */
  lap: { lead: 2.4, shortest: 0.8, afterSpawn: 0.4 },
  /**
   * A run replayed at real speed draws briefs, results and messages as a pulse along their line,
   * not a packet travelling: this is how long one takes, so it keeps up with a real session.
   */
  pulse: { travel: 0.9 },
  /** Working: one slow turn of the inner swirl. */
  swirlPeriod: 4.5,
  /** Waiting: one outline pulse. */
  waitPulsePeriod: 2.4,
  /** The one moment the state loops are drawn at when reduced motion is on: the swirl is turned enough to read as a swirl, and the waiting outline is still strong. */
  stillAt: 0.6,
  /** Error: gap between jagged flickers. */
  errorFlickerPeriod: 0.9,
  errorFlickerOn: 0.6,
  /** How long each travelling event takes unless the script says otherwise. */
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
    tool_failed: 1.8,
    retry: 1.6,
    request_received: 1.8,
    answer_sent: 1.8,
    skill_loaded: 1.6,
    agent_turn: 4,
    tools_granted: 3.5,
  },
  /** A tool call that a gate says it allowed: longer than a plain call, so the gate can be seen to light as it passes. */
  allowedCall: 3,
  /** How long an agent takes to grow in when it is spawned. */
  spawn: 0.5,
  /** The harness's screen: how fast a request is typed and an answer streams in, in characters per second. */
  screen: { typing: 22, streaming: 45 },
  /** How long a harness frame takes to fade in when its program starts, or out when it stops. */
  harnessFade: 1.2,
  /** How long a context ring takes to fill after tokens arrive. */
  contextFill: 0.6,
  /** A compaction: the ring squeezes and drains to the new size, slowly enough to see. */
  compact: 1.8,
  /** The longest one frame may count for, so a paused tab does not leap ahead when it returns. */
  maxFrame: 0.25,
  /** How long the camera takes to glide to a new step's view. */
  cameraMove: 1.4,
  /** How long agents take to dim or brighten when a step changes what it is about. */
  dimFade: 0.6,
  /**
   * Automatic low-effects: switch when frames stay below `below` per second for
   * `forSeconds`, not counting the first `settle` seconds or any single frame
   * longer than `ignoreAbove` (a hidden tab coming back).
   */
  lowFps: { below: 20, forSeconds: 3, settle: 2, ignoreAbove: 1 },
  /**
   * Lab runs. Real scripts record events milliseconds or minutes apart, so the
   * viewer re-spaces them: never closer than `stagger`, never further than
   * `maxGap`, starting `leadIn` after the run opens.
   */
  live: {
    stagger: 1.2,
    maxGap: 3,
    leadIn: 0.5,
    /** How long new lines are gathered before the scene is redrawn. */
    batch: 0.05,
    /** How long the open report waits after new events before it is asked for again, so a burst asks once. */
    report: 0.2,
    /** Watching a live run, a quiet stretch longer than this before new events is skipped, landing `leadIn` before them. */
    idleSkip: 2,
    /** A run that already exists may arrive in several pieces. For this long after the first, each one still moves the start to the newest event. */
    opening: 1,
    /**
     * Watching a live run, once the newest event is more than `start` seconds ahead, play `rate`
     * times faster until it is less than `stop` seconds ahead.
     */
    catchUp: { start: 4, stop: 0.5, rate: 3 },
  },
  /** The scrubber moves in steps of this many seconds. */
  scrubStep: 0.02,
  /** Next in a lesson stops this long before the next step begins, so the caption that just played still shows, in seconds. */
  stepEnd: 0.01,
  /** While playing, Previous goes to the step before if this one began less than this many seconds ago. Otherwise it could never get past it. */
  previousGrace: 2,
  /** Playback speeds offered to the learner. The second is the default. */
  speeds: [0.5, 1, 1.5, 2],
  defaultSpeed: 1,
  /** The tool tally: how long a tool's row stays lit after it is called. */
  tally: { lit: 1.2 },
} as const;
