import { describe, expect, it } from 'vitest';
import { everyEvent } from '../lessons/everyEvent';
import { createPlayback, questionNow } from './playback';
import { sceneAt } from './sceneAt';

const TARGET = 13.25; // mid-retry: a packet is in flight and a ring has filled
const FRAME = 1 / 64; // a frame length that adds up exactly, so times can be compared with ===
const fresh = () => createPlayback(everyEvent);
const sceneOf = (p: ReturnType<typeof createPlayback>) => sceneAt(everyEvent, p.getState().time);

/** Advance by whole frames until `seconds` of real time have passed. */
function run(p: ReturnType<typeof createPlayback>, seconds: number, frame = FRAME) {
  for (let i = 0; i < Math.round(seconds / frame); i++) p.getState().tick(frame);
}

describe('the scene at a given time', () => {
  const expected = sceneAt(everyEvent, TARGET);

  it('is the same when reached by playing from the start', () => {
    const p = fresh();
    p.getState().play();
    run(p, TARGET);
    expect(p.getState().time).toBe(TARGET);
    expect(sceneOf(p)).toEqual(expected);
  });

  it('is the same when reached by seeking straight there', () => {
    const p = fresh();
    p.getState().seek(TARGET);
    expect(sceneOf(p)).toEqual(expected);
  });

  it('is the same when reached by playing to the end and scrubbing backward', () => {
    const p = fresh();
    p.getState().play();
    run(p, everyEvent.duration + 1);
    for (let t = everyEvent.duration; t >= TARGET; t -= 0.25) p.getState().seek(t);
    expect(p.getState().time).toBe(TARGET);
    expect(sceneOf(p)).toEqual(expected);
  });

  it('is the same when reached at double speed, or in uneven frames', () => {
    const fast = fresh();
    fast.getState().setSpeed(2);
    fast.getState().play();
    run(fast, TARGET / 2);
    expect(sceneOf(fast)).toEqual(expected);

    const uneven = fresh();
    uneven.getState().play();
    run(uneven, 5, 1 / 8);
    run(uneven, TARGET - 5, 1 / 32);
    expect(sceneOf(uneven)).toEqual(expected);
  });

  it('is the same after jumping around first', () => {
    const p = fresh();
    for (const t of [27, 3, 18.2, 0, 11.5, 24, TARGET]) {
      p.getState().seek(t);
      sceneOf(p);
    }
    expect(sceneOf(p)).toEqual(expected);
  });

  it('is the same at every quarter second, forwards and then backwards', () => {
    const times = Array.from({ length: everyEvent.duration * 4 + 1 }, (_, i) => i / 4);
    const forwards = times.map((t) => sceneAt(everyEvent, t));
    const backwards = [...times].reverse().map((t) => sceneAt(everyEvent, t)).reverse();
    expect(backwards).toEqual(forwards);
  });
});

describe('playback controls', () => {
  it('starts paused at the beginning, at normal speed', () => {
    expect(fresh().getState()).toMatchObject({ time: 0, playing: false, speed: 1, stepIndex: 0 });
  });

  it('does not move while paused', () => {
    const p = fresh();
    run(p, 3);
    expect(p.getState().time).toBe(0);
  });

  it('stops at the end and pauses itself', () => {
    const p = fresh();
    p.getState().play();
    run(p, everyEvent.duration + 5);
    expect(p.getState()).toMatchObject({ time: everyEvent.duration, playing: false });
  });

  it('starts again from the beginning when play is pressed at the end', () => {
    const p = fresh();
    p.getState().seek(everyEvent.duration);
    p.getState().play();
    expect(p.getState()).toMatchObject({ time: 0, playing: true });
  });

  it('keeps seeks inside the script', () => {
    const p = fresh();
    p.getState().seek(-4);
    expect(p.getState().time).toBe(0);
    p.getState().seek(1000);
    expect(p.getState().time).toBe(everyEvent.duration);
  });

  it('tracks the current step as time moves', () => {
    const p = fresh();
    p.getState().seek(10);
    expect(p.getState().stepIndex).toBe(1);
  });

  it('moves to the start of the next step, and stays on the last one', () => {
    const p = fresh();
    p.getState().nextStep();
    expect(p.getState()).toMatchObject({ time: 9, stepIndex: 1 });
    p.getState().seek(20);
    p.getState().nextStep();
    expect(p.getState()).toMatchObject({ time: 20, stepIndex: 3 });
  });

  it('goes back to the start of this step, or to the previous step if already there', () => {
    const p = fresh();
    p.getState().seek(12);
    p.getState().previousStep();
    expect(p.getState().time).toBe(9);
    p.getState().previousStep();
    expect(p.getState().time).toBe(0);
    p.getState().previousStep();
    expect(p.getState().time).toBe(0);
  });

  it('goes back one more step each time it is pressed while playing, though each step has just begun to play', () => {
    const p = fresh();
    p.getState().seek(17);
    const third = p.getState().stepIndex;
    p.getState().play();
    p.getState().previousStep();
    expect(p.getState().stepIndex).toBe(third);
    run(p, 1);
    p.getState().previousStep();
    expect(p.getState()).toMatchObject({ stepIndex: third - 1, time: everyEvent.steps[third - 1].at, playing: true });
    // Well into a step, it still goes back to the start of that step first.
    run(p, 4);
    p.getState().previousStep();
    expect(p.getState().time).toBe(everyEvent.steps[third - 1].at);
  });

  it('restart goes to the beginning and keeps playing or paused as it was', () => {
    const p = fresh();
    p.getState().seek(12);
    p.getState().restart();
    expect(p.getState()).toMatchObject({ time: 0, playing: false, stepIndex: 0 });
  });

  it('toggles between playing and paused', () => {
    const p = fresh();
    p.getState().toggle();
    expect(p.getState().playing).toBe(true);
    p.getState().toggle();
    expect(p.getState().playing).toBe(false);
  });

  it('only accepts the speeds on offer', () => {
    const p = fresh();
    p.getState().setSpeed(7);
    expect(p.getState().speed).toBe(1);
    p.getState().setSpeed(0.5);
    expect(p.getState().speed).toBe(0.5);
  });

  it('plays faster by the boost on top of the chosen speed, and refuses a boost below 1', () => {
    const p = fresh();
    p.getState().setSpeed(0.5);
    p.getState().setBoost(3);
    p.getState().setBoost(0.2);
    expect(p.getState().boost).toBe(3);
    p.getState().play();
    p.getState().tick(0.1);
    expect(p.getState().time).toBeCloseTo(0.15);
  });

  it('ignores a frame that reports a negative or broken length', () => {
    const p = fresh();
    p.getState().seek(5);
    p.getState().play();
    p.getState().tick(-1);
    p.getState().tick(Number.NaN);
    expect(p.getState().time).toBe(5);
  });

  it('can grow while a lab run is still being recorded, keeping its place', () => {
    const step = (id: string, at: number) => ({ id, at, caption: 'c.' });
    const p = createPlayback({ duration: 4, steps: [step('a', 0), step('b', 2)] });
    p.getState().play();
    run(p, 10);
    expect(p.getState().time).toBe(4);
    expect(p.getState().playing).toBe(false);

    p.getState().extend({ duration: 9, steps: [step('a', 0), step('b', 2), step('c', 3.5), step('d', 6)] });
    expect(p.getState().time).toBe(4);
    expect(p.getState().duration).toBe(9);
    expect(p.getState().stepIndex).toBe(2);
    // Play now carries on from here, because the end has moved away.
    p.getState().play();
    run(p, 2);
    expect(p.getState().time).toBe(6);
    p.getState().nextStep();
    expect(p.getState().time).toBe(6);
    p.getState().previousStep();
    expect(p.getState().time).toBe(3.5);
  });

  it('comes back inside a run that was started again and is now shorter', () => {
    const p = createPlayback({ duration: 8, steps: [] });
    p.getState().seek(7);
    p.getState().extend({ duration: 0, steps: [] });
    expect(p.getState().time).toBe(0);
  });
});

describe('Next in a lesson', () => {
  const lesson = () => createPlayback(everyEvent, { playSteps: true });
  const { steps, duration } = everyEvent;
  const long = duration + 5;

  it('plays the step it opens on, and stops at its end with its caption still showing', () => {
    const p = lesson();
    p.getState().nextStep();
    expect(p.getState()).toMatchObject({ time: 0, stepIndex: 0, playing: true });
    run(p, long);
    expect(p.getState()).toMatchObject({ stepIndex: 0, playing: false });
    expect(steps[1].at - p.getState().time).toBeGreaterThan(0);
    expect(steps[1].at - p.getState().time).toBeLessThan(0.05);
  });

  it('then plays each step in turn, and the last one to the end of the lesson', () => {
    const p = lesson();
    steps.forEach((step, i) => {
      p.getState().nextStep();
      expect(p.getState(), step.id).toMatchObject({ time: step.at, stepIndex: i, playing: true });
      run(p, long);
      expect(p.getState(), step.id).toMatchObject({ stepIndex: i, playing: false });
    });
    expect(p.getState().time).toBe(duration);
  });

  it('skips to the next step when pressed again before the step has finished', () => {
    const p = lesson();
    p.getState().nextStep();
    run(p, 1);
    p.getState().nextStep();
    expect(p.getState()).toMatchObject({ time: steps[1].at, playing: true });
    run(p, long);
    expect(p.getState()).toMatchObject({ stepIndex: 1, playing: false });
  });

  it('goes to the end when pressed during the last step', () => {
    const p = lesson();
    p.getState().seek(steps[steps.length - 1].at + 0.5);
    p.getState().nextStep();
    expect(p.getState()).toMatchObject({ time: duration, playing: false });
  });

  it('stops at the end of the step it goes to, even when the lesson was playing with Play', () => {
    const p = lesson();
    p.getState().play();
    run(p, 3);
    p.getState().nextStep();
    expect(p.getState()).toMatchObject({ time: steps[1].at, stepIndex: 1, playing: true });
    run(p, duration);
    expect(p.getState()).toMatchObject({ stepIndex: 1, playing: false });
  });

  it('hands over to Play, which carries on past the end of the step', () => {
    const p = lesson();
    p.getState().nextStep();
    run(p, long);
    p.getState().play();
    run(p, long);
    expect(p.getState().time).toBe(duration);
  });

  it('plays the earlier step to its end after Previous', () => {
    const p = lesson();
    p.getState().seek(steps[2].at);
    p.getState().nextStep();
    p.getState().previousStep();
    expect(p.getState().stepIndex).toBe(1);
    run(p, long);
    expect(p.getState()).toMatchObject({ stepIndex: 1, playing: false });
  });
});

describe('a question at the end of a step', () => {
  const { steps, duration } = everyEvent;
  const asked = steps.map((s, i) => (i === 1 ? { ...s, predict: { question: 'What next?', options: ['one', 'two'], answer: 1 } } : s));
  const lesson = () => createPlayback({ duration, steps: asked }, { playSteps: true });
  const question = (p: ReturnType<typeof lesson>) => questionNow(asked, p.getState());
  const long = duration + 5;

  it('stops Play once the step has played, and not before', () => {
    const p = lesson();
    p.getState().play();
    run(p, steps[2].at - 1);
    expect(p.getState().playing).toBe(true);
    expect(question(p)).toBeUndefined();
    run(p, long);
    expect(p.getState()).toMatchObject({ playing: false, stepIndex: 1 });
    expect(question(p)?.question).toBe('What next?');
  });

  it('plays on to the end after a guess, if Play was running', () => {
    const p = lesson();
    p.getState().play();
    run(p, long);
    p.getState().guess(0);
    expect(p.getState()).toMatchObject({ time: steps[2].at, playing: true, guesses: { 1: 0 } });
    run(p, long);
    expect(p.getState().time).toBe(duration);
  });

  it('plays only the next step after a guess, if Next was used', () => {
    const p = lesson();
    p.getState().nextStep();
    run(p, long);
    p.getState().nextStep();
    run(p, long);
    expect(question(p)).toBeDefined();
    p.getState().guess(1);
    run(p, long);
    expect(p.getState()).toMatchObject({ stepIndex: 2, playing: false });
  });

  it('can be passed over with Play or Next, without a guess', () => {
    for (const skip of ['play', 'nextStep'] as const) {
      const p = lesson();
      p.getState().play();
      run(p, long);
      p.getState()[skip]();
      run(p, 1);
      expect(p.getState(), skip).toMatchObject({ stepIndex: 2, playing: true, guesses: {} });
    }
  });

  it('is asked once, and again after the lesson starts over', () => {
    const p = lesson();
    p.getState().play();
    run(p, long);
    p.getState().guess(0);
    p.getState().seek(steps[1].at);
    p.getState().play();
    run(p, long);
    expect(p.getState().time).toBe(duration);
    p.getState().play();
    expect(p.getState().guesses).toEqual({});
    run(p, long);
    expect(question(p)).toBeDefined();
    p.getState().guess(0);
    p.getState().restart();
    expect(p.getState().guesses).toEqual({});
  });

  it('ignores a guess when nothing is being asked, and never stops a lab run', () => {
    const p = lesson();
    p.getState().guess(1);
    expect(p.getState()).toMatchObject({ time: 0, playing: false, guesses: {} });
    const lab = createPlayback({ duration, steps: asked });
    lab.getState().play();
    run(lab, long);
    expect(lab.getState().time).toBe(duration);
  });
});
