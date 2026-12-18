import { describe, expect, it } from 'vitest';
import { findLesson, lessonAfter } from './find';
import { lessons } from './index';

describe('finding a lesson from the address', () => {
  it('finds a lesson by id or by number', () => {
    expect(findLesson(lessons, 'the-brief').id).toBe('the-brief');
    expect(findLesson(lessons, '3').id).toBe('context-isolation');
    expect(findLesson(lessons, '0').id).toBe('reading-the-picture');
  });

  it('finds a numbered lesson by the number in its title, not its place in the list', () => {
    // The introductions sit between lessons 0 and 1 and have no number, so "1" is still Lesson 1.
    expect(findLesson(lessons, '1').id).toBe('why-subagents');
    expect(findLesson(lessons, '9').id).toBe('cost');
    expect(findLesson(lessons, 'orchestrators-and-subagents').id).toBe('orchestrators-and-subagents');
  });

  it('falls back to the first lesson when the address asks for nothing or for nonsense', () => {
    for (const asked of [null, '', ' ', 'nope', '99', '-1', '1.5']) expect(findLesson(lessons, asked).id, String(asked)).toBe('reading-the-picture');
  });

  it('knows which lesson comes next, and that the last has none', () => {
    expect(lessonAfter(lessons, 'reading-the-picture')?.id).toBe('the-agent-loop');
    expect(lessonAfter(lessons, 'the-agent-loop')?.id).toBe('orchestrators-and-subagents');
    expect(lessonAfter(lessons, 'orchestrators-and-subagents')?.id).toBe('why-subagents');
    expect(lessonAfter(lessons, lessons[lessons.length - 1].id)).toBeUndefined();
    expect(lessonAfter(lessons, 'nope')).toBeUndefined();
  });
});
