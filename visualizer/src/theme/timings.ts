/** Every duration, in seconds. Motion only ever shows state or an event. */
export const timings = {
  /** Working: one slow turn of the inner swirl. */
  swirlPeriod: 4.5,
  /** Waiting: one outline pulse. */
  waitPulsePeriod: 2.4,
  /** Error: gap between jagged flickers. */
  errorFlickerPeriod: 0.9,
  errorFlickerOn: 0.6,
} as const;
