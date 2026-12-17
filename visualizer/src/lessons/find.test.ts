import { describe, expect, it } from 'vitest';
import { findLesson, lessonAfter } from './find';
import { lessons } from './index';

describe('finding a lesson from the address', () => {
  it('finds a lesson by id or by number', () => {
    expect(findLesson(lessons, 'the-brief').id).toBe('the-brief');
    expect(findLesson(lessons, '3').id).toBe('context-isolation');
    expect(findLesson(lessons, '0').id).toBe('reading-the-picture');
  });

  it('falls back to the first lesson when the address asks for nothing or for nonsense', () => {
    for (const asked of [null, '', ' ', 'nope', '99', '-1', '1.5']) expect(findLesson(lessons, asked).id, String(asked)).toBe('reading-the-picture');
  });

  it('knows which lesson comes next, and that the last has none', () => {
    expect(lessonAfter(lessons, 'reading-the-picture')?.id).toBe('why-subagents');
    expect(lessonAfter(lessons, lessons[lessons.length - 1].id)).toBeUndefined();
    expect(lessonAfter(lessons, 'nope')).toBeUndefined();
  });
});
