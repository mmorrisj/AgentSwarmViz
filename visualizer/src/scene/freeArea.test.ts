import { describe, expect, it } from 'vitest';
import { freeArea } from './freeArea';

describe('freeArea', () => {
  it('is what the panels leave uncovered on every side', () => {
    expect(freeArea(1440, 900, { left: 300, right: 290, top: 100, bottom: 120 })).toEqual({ width: 850, height: 680 });
  });

  it('is never empty, however small the window', () => {
    expect(freeArea(400, 200, { left: 300, right: 290, top: 100, bottom: 120 })).toEqual({ width: 1, height: 1 });
  });
});
