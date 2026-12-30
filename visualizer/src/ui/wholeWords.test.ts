import { describe, expect, it } from 'vitest';
import { wholeWords } from './wholeWords';

describe('wholeWords', () => {
  it('sets apart each word with a hyphen, so that a name such as subagent-2 is never split over two lines', () => {
    expect(wholeWords('while subagent-2 only reads. main uses delete-folder.')).toEqual([
      { text: 'while ', whole: false },
      { text: 'subagent-2', whole: true },
      { text: ' only reads. main uses ', whole: false },
      { text: 'delete-folder.', whole: true },
    ]);
  });

  it('keeps every character of the text', () => {
    for (const text of ['', 'no names here', 'a-b', 'x - y', 'Subagent-1 owns it']) expect(wholeWords(text).map((p) => p.text).join('')).toBe(text);
  });
});
