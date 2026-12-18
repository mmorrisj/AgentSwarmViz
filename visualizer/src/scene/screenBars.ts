/**
 * The harness's screen, drawn as text would look from a distance: each word a
 * thin bar, wrapped into rows, the newest row at the bottom and older rows
 * scrolling up and away. Pure, so it can be tested.
 */
import type { ScreenLine } from '../timeline/sceneState';

export interface ScreenBar {
  /** Row on the screen: 0 is the oldest still showing, at the top; the newest is at the bottom. */
  row: number;
  /** Where the word starts along its row, and how long it is, in characters. */
  from: number;
  length: number;
  who: ScreenLine['who'];
}

/**
 * The bars for a conversation, wrapped at `perRow` characters, keeping the
 * newest `rows` rows. A blank row separates one message from the next. Only
 * the characters that have appeared so far are drawn, so a word grows as it
 * is typed.
 */
export function screenBars(lines: readonly ScreenLine[], perRow: number, rows: number): ScreenBar[] {
  const bars: ScreenBar[] = [];
  let row = 0;
  let last = -1;
  for (const line of lines) {
    let col = 0;
    let budget = line.shown;
    for (const word of line.text.split(/\s+/).filter(Boolean)) {
      if (budget <= 0) break;
      if (col > 0 && col + word.length > perRow) {
        row += 1;
        col = 0;
      }
      const visible = Math.min(budget, word.length);
      bars.push({ row, from: col, length: visible, who: line.who });
      last = row;
      budget -= word.length + 1;
      col += word.length + 1;
    }
    row += 2;
  }
  // Scroll: keep only the newest rows, the latest at the front.
  const scroll = Math.max(0, last + 1 - rows);
  return bars.filter((b) => b.row >= scroll).map((b) => ({ ...b, row: b.row - scroll }));
}
