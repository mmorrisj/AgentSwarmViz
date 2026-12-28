import { describe, expect, it } from 'vitest';
import { shapes } from '../theme';
import { PULSE_TEXT } from '../ui/formText';
import { pulseAt } from './pulseAt';

describe('a pulse along a line', () => {
  it('starts at the sender with nothing lit and nothing landed', () => {
    expect(pulseAt(0)).toEqual({ tail: 0, head: 0, mark: 0 });
  });

  it('sweeps from sender to receiver, its back following behind its front', () => {
    const k = shapes.pulse;
    const early = pulseAt(k.sweep * 0.3);
    const late = pulseAt(k.sweep * 0.9);
    expect(early.head).toBeCloseTo(0.3);
    expect(early.tail).toBe(0);
    expect(late.head).toBeCloseTo(0.9);
    expect(late.tail).toBeCloseTo(0.9 - k.length);
    expect(pulseAt(k.sweep).head).toBe(1);
  });

  it('runs off the end of the line and is gone before the pulse is over', () => {
    const k = shapes.pulse;
    const gone = pulseAt(k.sweep * (1 + k.length));
    expect(gone.head - gone.tail).toBeCloseTo(0);
    expect(pulseAt(1).head - pulseAt(1).tail).toBe(0);
  });

  it('shows the packet at the receiver once, rising and fading, as it lands', () => {
    const k = shapes.pulse;
    expect(pulseAt(k.land * 0.99).mark).toBe(0);
    expect(pulseAt((k.land + 1) / 2).mark).toBeCloseTo(1);
    expect(pulseAt(1).mark).toBeCloseTo(0);
  });

  it('is never told apart by colour alone: the legend names the shape each pulse ends in', () => {
    expect(PULSE_TEXT.brief?.cue).toContain('document');
    expect(PULSE_TEXT.result?.cue).toContain('block');
    expect(PULSE_TEXT.message?.cue).toContain('round packet');
  });
});
