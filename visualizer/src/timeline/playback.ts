import { createStore, type StoreApi } from 'zustand/vanilla';
import type { LessonScript, Prediction, Step } from '../lessons/types';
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
  /** What the learner predicted, by step: the number of the option they chose. Kept until the lesson starts over, and nowhere else. */
  guesses: Readonly<Record<number, number>>;
  /** Play was running when a question stopped the lesson, so a guess carries on playing. */
  carryOn: boolean;
  /** Answer the question being asked, and play on to see what happens. */
  guess: (option: number) => void;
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

/** The last moment of a step, just before the next one begins. The final step runs to the end of the script. */
const endOfStep = (steps: readonly Step[], index: number, duration: number) => (steps[index + 1] ? steps[index + 1].at - timings.stepEnd : duration);

/** The question being asked now, if any: the lesson has stopped at the end of a step that has one, and it has not been answered. */
export function questionNow(steps: readonly Step[], { time, playing, stepIndex, guesses, duration }: Pick<Playback, 'time' | 'playing' | 'stepIndex' | 'guesses' | 'duration'>): Prediction | undefined {
  const predict = steps[stepIndex]?.predict;
  return predict && !playing && guesses[stepIndex] === undefined && time >= endOfStep(steps, stepIndex, duration) ? predict : undefined;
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

    const endOf = (index: number) => endOfStep(steps, index, duration);
    /** When the next question comes up. One already answered, or passed over at this moment, does not stop the lesson. */
    const nextQuestion = () => {
      if (!playSteps) return Infinity;
      const { time, guesses } = get();
      const index = steps.findIndex((s, i) => s.predict && guesses[i] === undefined && endOf(i) > time);
      return index < 0 ? Infinity : endOf(index);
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
      guesses: {},
      carryOn: false,
      guess: (option) => {
        const { stepIndex, guesses, carryOn } = get();
        if (!playSteps || !questionNow(steps, get())?.options[option]) return;
        set({ guesses: { ...guesses, [stepIndex]: option } });
        playStep(stepIndex + 1);
        if (carryOn) set({ stopAt: null });
      },
      hasNext: () => (playSteps ? get().time < duration : get().stepIndex < steps.length - 1),

      play: () => {
        // Pressing play at the end starts again, rather than doing nothing.
        if (get().time >= duration) {
          goTo(0);
          set({ guesses: {} });
        }
        set({ playing: true, stopAt: null });
      },
      pause: () => set({ playing: false, stopAt: null }),
      toggle: () => (get().playing ? get().pause() : get().play()),
      seek: (time) => {
        set({ stopAt: null, carryOn: false });
        goTo(time);
      },
      tick: (seconds) => {
        const { playing, time, speed, boost, stopAt } = get();
        if (!playing || !(seconds > 0)) return;
        const end = Math.min(stopAt ?? duration, nextQuestion());
        goTo(Math.min(end, time + seconds * speed * boost));
        if (get().time >= end) set({ playing: false, stopAt: null, carryOn: stopAt === null });
      },
      setSpeed: (speed) => {
        if (speeds.includes(speed)) set({ speed });
      },
      setBoost: (boost) => {
        if (boost >= 1 && boost !== get().boost) set({ boost });
      },
      restart: () => {
        set({ stopAt: null, guesses: {} });
        goTo(0);
      },
      nextStep: () => {
        const { stepIndex, time, playing } = get();
        const next = steps[stepIndex + 1];
        if (!playSteps) {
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
