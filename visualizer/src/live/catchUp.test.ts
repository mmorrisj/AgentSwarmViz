import { describe, expect, it } from 'vitest';
import { timings } from '../theme';
import { backlog, chasing, idleSkip } from './catchUp';

const { leadIn, idleSkip: quiet, catchUp } = timings.live;

describe('idleSkip', () => {
  it('jumps to just before new events after a quiet stretch', () => {
    expect(idleSkip([1, 2, 40], 2.5)).toBeCloseTo(40 - leadIn);
  });

  it('does not jump over a short gap, or when nothing new is ahead', () => {
    expect(idleSkip([1, 2, 2.5 + quiet], 2.5)).toBeNull();
    expect(idleSkip([1, 2], 2.5)).toBeNull();
    expect(idleSkip([], 0)).toBeNull();
  });
});

describe('backlog', () => {
  it('measures to the start of the newest event', () => {
    expect(backlog([1, 5, 12], 4)).toBe(8);
    expect(backlog([1, 5], 9)).toBe(0);
    expect(backlog([], 3)).toBe(0);
  });
});

describe('chasing', () => {
  const far = catchUp.start + 1;
  it('starts only when new events leave the playhead far behind', () => {
    expect(chasing({ was: false, following: true, grew: true, behind: far })).toBe(true);
    expect(chasing({ was: false, following: true, grew: false, behind: far })).toBe(false);
    expect(chasing({ was: false, following: true, grew: true, behind: catchUp.start })).toBe(false);
  });

  it('keeps going until nearly caught up', () => {
    expect(chasing({ was: true, following: true, grew: false, behind: catchUp.stop + 0.1 })).toBe(true);
    expect(chasing({ was: true, following: true, grew: false, behind: catchUp.stop })).toBe(false);
  });

  it('stops as soon as the learner pauses or goes back', () => {
    expect(chasing({ was: true, following: false, grew: true, behind: far })).toBe(false);
  });
});
