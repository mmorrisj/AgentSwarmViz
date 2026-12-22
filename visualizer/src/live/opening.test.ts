import { describe, expect, it } from 'vitest';
import { timings } from '../theme';
import { joinAt, openingPace, stillGoing } from './opening';
import { RECORDED_SESSIONS } from './recordedSession';
import type { RunEvent } from './runEvents';

const { leadIn, catchUp } = timings.live;
const finished = RECORDED_SESSIONS[0].events;
const going = finished.slice(0, -1);
const last = finished[finished.length - 1];
const lab: RunEvent[] = finished.filter((e) => e.body.type !== 'harness_started');

describe('stillGoing', () => {
  it('is true for a session until its main agent finishes, even after a subagent has', () => {
    expect(last.body).toMatchObject({ type: 'agent_finished', agent: 'main' });
    expect(going.some((e) => e.body.type === 'agent_finished')).toBe(true);
    expect(stillGoing(going)).toBe(true);
    expect(stillGoing(finished)).toBe(false);
  });

  it('is true again once a finished session is resumed', () => {
    const resumed: RunEvent = { ts: last.ts + 60, body: { type: 'agent_status_changed', agent: 'main', status: 'idle', resumed: true } };
    expect(stillGoing([...finished, resumed])).toBe(true);
  });

  it('is never true for a lab run, finished or not', () => {
    expect(stillGoing(lab.slice(0, -1))).toBe(false);
    expect(stillGoing([])).toBe(false);
  });
});

describe('openingPace', () => {
  it('is real time only for a session still going', () => {
    expect(openingPace(going)).toBe('real');
    expect(openingPace(finished)).toBe('watch');
    expect(openingPace(lab)).toBe('watch');
  });
});

describe('joinAt', () => {
  const times = [1, 5, 100];
  it('lands just before the newest event of a session still going', () => {
    expect(joinAt(going, times, 0)).toBeCloseTo(100 - leadIn);
  });

  it('plays from the start for a lab run, a finished session, or one that has only just begun', () => {
    expect(joinAt(lab, times, 0)).toBeNull();
    expect(joinAt(finished, times, 0)).toBeNull();
    expect(joinAt(going, [leadIn, catchUp.start], 0)).toBeNull();
  });
});
