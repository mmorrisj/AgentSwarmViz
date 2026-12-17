import type { LessonScript } from './types';

/**
 * The lesson an address asks for: by id ("the-brief") or by number ("2").
 * Anything else, or nothing, gives the first lesson.
 */
export function findLesson(lessons: readonly LessonScript[], asked: string | null): LessonScript {
  const byId = lessons.find((l) => l.id === asked);
  if (byId) return byId;
  const n = asked === null || asked.trim() === '' ? NaN : Number(asked);
  return (Number.isInteger(n) ? lessons[n] : undefined) ?? lessons[0];
}

/** The lesson after this one, if there is one. */
export function lessonAfter(lessons: readonly LessonScript[], id: string): LessonScript | undefined {
  const i = lessons.findIndex((l) => l.id === id);
  return i < 0 ? undefined : lessons[i + 1];
}
