import { createStore, type StoreApi } from 'zustand/vanilla';
import type { LessonScript } from '../lessons/types';
import { timings } from '../theme';
import { stepIndexAt } from './steps';

export interface Playback {
  /** Seconds into the script. The scene is always sceneAt(script, time). */
  time: number;
  playing: boolean;
  speed: number;
  /** Extra speed on top of `speed`, set while a live run catches up with the newest event. */
  boost: number;
  stepIndex: number;
  duration: number;
  /** Where Next will stop, while it plays one step. Null when Play is running or nothing is. */
  stopAt: number | null;
  /** True if Next would do something. */
  hasNext: () => boolean;

  play: () => void;
  pause: () => void;
  toggle: () => void;
  /** Jump to a time. Kept within the script. */
  seek: (time: number) => void;
  /** Move forward by one frame of `seconds` real time, if playing. */
  tick: (seconds: number) => void;
  setSpeed: (speed: number) => void;
  setBoost: (boost: number) => void;
  restart: () => void;
  /** In a lesson, play one step and stop at its end. Otherwise move to the start of the next step. */
  nextStep: () => void;
  previousStep: () => void;
  /** Swap in a longer version of the same script, keeping the place. Used while a lab run is still growing. */
  extend: (script: Pick<LessonScript, 'duration' | 'steps'>) => void;
}

/**
 * Playback for one script. It holds only a clock and a few switches. The
 * scene itself is never stored: it is worked out from `time`, so there is
 * nothing here that could drift out of step with it.
 *
 * With `playSteps`, as in a lesson, Next plays a step and stops at its end, so a caption is never left
 * over a picture that has not happened yet. A lab run leaves it off: new events can arrive at any time.
 */
export function createPlayback(script: Pick<LessonScript, 'duration' | 'steps'>, { playSteps = false }: { playSteps?: boolean } = {}): StoreApi<Playback> {
  let { duration, steps } = script;
  const speeds: readonly number[] = timings.speeds;

  return createStore<Playback>((set, get) => {
    const goTo = (time: number) => {
      const clamped = Math.min(duration, Math.max(0, time));
      set({ time: clamped, stepIndex: stepIndexAt(steps, clamped) });
    };

    /** The last moment of a step. The final step runs to the end of the script. */
    const endOf = (index: number) => {
      const next = steps[index + 1];
      return next ? next.at - timings.stepEnd : duration;
    };
    /** Play the step at `index` from its start, and stop at its end. */
    const playStep = (index: number) => {
      goTo(steps[index].at);
      set({ playing: true, stopAt: endOf(index) });
    };

    return {
      time: 0,
      playing: false,
      speed: timings.defaultSpeed,
      boost: 1,
      stepIndex: 0,
      duration,
      stopAt: null,
      hasNext: () => (playSteps ? get().time < duration : get().stepIndex < steps.length - 1),

      play: () => {
        // Pressing play at the end starts again, rather than doing nothing.
        if (get().time >= duration) goTo(0);
        set({ playing: true, stopAt: null });
      },
      pause: () => set({ playing: false, stopAt: null }),
      toggle: () => (get().playing ? get().pause() : get().play()),
      seek: (time) => {
        set({ stopAt: null });
        goTo(time);
      },
      tick: (seconds) => {
        const { playing, time, speed, boost, stopAt } = get();
        if (!playing || !(seconds > 0)) return;
        const end = stopAt ?? duration;
        goTo(Math.min(end, time + seconds * speed * boost));
        if (get().time >= end) set({ playing: false, stopAt: null });
      },
      setSpeed: (speed) => {
        if (speeds.includes(speed)) set({ speed });
      },
      setBoost: (boost) => {
        if (boost >= 1 && boost !== get().boost) set({ boost });
      },
      restart: () => {
        set({ stopAt: null });
        goTo(0);
      },
      nextStep: () => {
        const { stepIndex, time, playing, stopAt } = get();
        const next = steps[stepIndex + 1];
        // Moving between steps, or skipping ahead while Play is running, which then carries on.
        if (!playSteps || (playing && stopAt === null)) {
          if (next) goTo(next.at);
          return;
        }
        if (steps.length === 0) return;
        // Waiting at the start of a step that has not played yet: play that one.
        if (!playing && time === steps[stepIndex].at) return playStep(stepIndex);
        if (next) return playStep(stepIndex + 1);
        goTo(duration);
        set({ playing: false, stopAt: null });
      },
      extend: (longer) => {
        ({ duration, steps } = longer);
        set({ duration });
        goTo(get().time);
      },
      previousStep: () => {
        const { stepIndex, time, stopAt, playing, speed, boost } = get();
        const current = steps[stepIndex];
        if (!current) return goTo(0);
        // Part-way through a step, go back to its start. Already there, or only just past it while playing, go to the one before.
        const grace = playing ? timings.previousGrace * speed * boost : 0;
        const target = time > current.at + grace ? stepIndex : Math.max(0, stepIndex - 1);
        goTo(steps[target].at);
        if (stopAt !== null) set({ stopAt: endOf(target) });
      },
    };
  });
}
