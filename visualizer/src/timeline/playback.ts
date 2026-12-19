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
  nextStep: () => void;
  previousStep: () => void;
  /** Swap in a longer version of the same script, keeping the place. Used while a lab run is still growing. */
  extend: (script: Pick<LessonScript, 'duration' | 'steps'>) => void;
}

/**
 * Playback for one script. It holds only a clock and a few switches. The
 * scene itself is never stored: it is worked out from `time`, so there is
 * nothing here that could drift out of step with it.
 */
export function createPlayback(script: Pick<LessonScript, 'duration' | 'steps'>): StoreApi<Playback> {
  let { duration, steps } = script;
  const speeds: readonly number[] = timings.speeds;

  return createStore<Playback>((set, get) => {
    const goTo = (time: number) => {
      const clamped = Math.min(duration, Math.max(0, time));
      set({ time: clamped, stepIndex: stepIndexAt(steps, clamped) });
    };

    return {
      time: 0,
      playing: false,
      speed: timings.defaultSpeed,
      boost: 1,
      stepIndex: 0,
      duration,

      play: () => {
        // Pressing play at the end starts again, rather than doing nothing.
        if (get().time >= duration) goTo(0);
        set({ playing: true });
      },
      pause: () => set({ playing: false }),
      toggle: () => (get().playing ? get().pause() : get().play()),
      seek: goTo,
      tick: (seconds) => {
        const { playing, time, speed, boost } = get();
        if (!playing || !(seconds > 0)) return;
        goTo(time + seconds * speed * boost);
        if (get().time >= duration) set({ playing: false });
      },
      setSpeed: (speed) => {
        if (speeds.includes(speed)) set({ speed });
      },
      setBoost: (boost) => {
        if (boost >= 1 && boost !== get().boost) set({ boost });
      },
      restart: () => goTo(0),
      nextStep: () => {
        const next = steps[get().stepIndex + 1];
        if (next) goTo(next.at);
      },
      extend: (longer) => {
        ({ duration, steps } = longer);
        set({ duration });
        goTo(get().time);
      },
      previousStep: () => {
        const { stepIndex, time } = get();
        const current = steps[stepIndex];
        if (!current) return goTo(0);
        // Part-way through a step, go back to its start. Already there, go to the one before.
        if (time > current.at) return goTo(current.at);
        goTo(steps[Math.max(0, stepIndex - 1)].at);
      },
    };
  });
}
