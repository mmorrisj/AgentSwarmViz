/** Every duration, in seconds. Motion only ever shows state or an event. */
export const timings = {
  /** Working: one slow turn of the inner swirl. */
  swirlPeriod: 4.5,
  /** Waiting: one outline pulse. */
  waitPulsePeriod: 2.4,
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
    retry: 1.6,
  },
  /** How long an agent takes to grow in when it is spawned. */
  spawn: 0.5,
  /** How long a context ring takes to fill after tokens arrive. */
  contextFill: 0.6,
  /** The longest one frame may count for, so a paused tab does not leap ahead when it returns. */
  maxFrame: 0.25,
  /** The scrubber moves in steps of this many seconds. */
  scrubStep: 0.02,
  /** Playback speeds offered to the learner. The second is the default. */
  speeds: [0.5, 1, 1.5, 2],
  defaultSpeed: 1,
} as const;
