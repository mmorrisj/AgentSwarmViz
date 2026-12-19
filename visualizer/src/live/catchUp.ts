import { timings } from '../theme';

/**
 * Following a live run. Two things keep the picture close to what the harness is doing now:
 * a quiet stretch before new events is skipped, and a backlog is played faster until it is gone.
 * Both apply only while the learner is following the newest event: pausing or going back stops them.
 */

/**
 * Where to jump when new events arrive after a quiet stretch: just before the first event still to
 * come, if it is more than `idleSkip` away. Nothing lies between, so nothing is missed. Otherwise null.
 */
export function idleSkip(eventTimes: readonly number[], time: number): number | null {
  const next = eventTimes.find((t) => t > time + 1e-6);
  if (next === undefined || next - time <= timings.live.idleSkip) return null;
  return next - timings.live.leadIn;
}

/** How far the playhead is behind the start of the newest event, in seconds of the picture. */
export function backlog(eventTimes: readonly number[], time: number): number {
  return Math.max(0, (eventTimes[eventTimes.length - 1] ?? 0) - time);
}

/**
 * Whether to keep playing faster. It starts only when new events leave the playhead more than
 * `catchUp.start` behind, and runs until it is less than `catchUp.stop` behind, so it does not
 * flicker on and off. It never starts or carries on while the learner is not following.
 */
export function chasing(state: { was: boolean; following: boolean; grew: boolean; behind: number }): boolean {
  const { start, stop } = timings.live.catchUp;
  if (!state.following) return false;
  if (state.grew && state.behind > start) return true;
  return state.was && state.behind > stop;
}
