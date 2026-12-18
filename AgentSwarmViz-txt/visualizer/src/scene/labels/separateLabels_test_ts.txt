import { describe, expect, it } from 'vitest';
import { anyOverlap, separateLabels, type LabelBox } from './separateLabels';

const bounds = { width: 800, height: 600 };
const box = (id: string, x: number, y: number, w = 100, h = 30): LabelBox => ({ id, x, y, w, h });

describe('separateLabels', () => {
  it('separates two overlapping labels', () => {
    const out = separateLabels([box('a', 100, 100), box('b', 120, 110)], bounds);
    expect(anyOverlap(out)).toBe(false);
  });

  it('separates labels sitting exactly on top of each other', () => {
    const out = separateLabels([box('a', 300, 300), box('b', 300, 300), box('c', 300, 300)], bounds);
    expect(anyOverlap(out)).toBe(false);
  });

  it('leaves labels that do not overlap where they are', () => {
    const input = [box('a', 100, 100), box('b', 400, 300)];
    expect(separateLabels(input, bounds)).toEqual(input);
  });

  it('keeps every label on screen', () => {
    const out = separateLabels([box('a', -50, -20), box('b', 780, 590), box('c', 770, 585)], bounds);
    for (const b of out) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(bounds.width);
      expect(b.y + b.h).toBeLessThanOrEqual(bounds.height);
    }
    expect(anyOverlap(out)).toBe(false);
  });

  it('moves other labels around a fixed one', () => {
    const fixed = { ...box('name', 100, 100), fixed: true };
    const out = separateLabels([fixed, box('note', 110, 105)], bounds);
    expect(out[0]).toEqual(fixed);
    expect(anyOverlap(out)).toBe(false);
  });

  it('gives the same answer every time, without changing its input', () => {
    const input = [box('a', 100, 100), box('b', 120, 110), box('c', 90, 120)];
    const copy = structuredClone(input);
    expect(separateLabels(input, bounds)).toEqual(separateLabels(input, bounds));
    expect(input).toEqual(copy);
  });
});
