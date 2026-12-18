import { describe, expect, it } from 'vitest';
import { screenBars } from './screenBars';

const line = (who: 'caller' | 'agent', text: string, shown = text.length) => ({ who, text, shown });

describe('the harness screen as bars', () => {
  it('draws one bar per word, wrapping at the row width', () => {
    const bars = screenBars([line('caller', 'aaa bb cccc')], 7, 10);
    expect(bars).toEqual([
      { row: 0, from: 0, length: 3, who: 'caller' },
      { row: 0, from: 4, length: 2, who: 'caller' },
      { row: 1, from: 0, length: 4, who: 'caller' },
    ]);
  });

  it('grows a word as it is typed, and draws nothing not yet typed', () => {
    expect(screenBars([line('caller', 'aaa bbb', 5)], 20, 10)).toEqual([
      { row: 0, from: 0, length: 3, who: 'caller' },
      { row: 0, from: 4, length: 1, who: 'caller' },
    ]);
    expect(screenBars([line('caller', 'aaa', 0)], 20, 10)).toEqual([]);
  });

  it('leaves a blank row between messages', () => {
    const bars = screenBars([line('caller', 'hi'), line('agent', 'yes')], 20, 10);
    expect(bars.map((b) => [b.row, b.who])).toEqual([[0, 'caller'], [2, 'agent']]);
  });

  it('scrolls older rows away once the screen is full, keeping the newest', () => {
    const long = Array.from({ length: 12 }, (_, i) => `w${i}`).join(' ');
    const bars = screenBars([line('agent', long)], 2, 4);
    expect(Math.max(...bars.map((b) => b.row))).toBe(3);
    expect(Math.min(...bars.map((b) => b.row))).toBe(0);
    expect(bars).toHaveLength(4);
  });
});
