import type { LessonScript } from './types';

/** A lesson's number, from its title ("Lesson 2: ..."), or undefined for one without a number. */
export function lessonNumber(lesson: LessonScript): number | undefined {
  const match = /^Lesson (\d+): /.exec(lesson.title);
  return match ? Number(match[1]) : undefined;
}

/**
 * The lesson an address asks for: by id ("the-brief") or by the number in its
 * title ("2" is Lesson 2, wherever it sits in the list). Anything else, or
 * nothing, gives the first lesson.
 */
export function findLesson(lessons: readonly LessonScript[], asked: string | null): LessonScript {
  const byId = lessons.find((l) => l.id === asked);
  if (byId) return byId;
  const n = asked === null || asked.trim() === '' ? NaN : Number(asked);
  return (Number.isInteger(n) ? lessons.find((l) => lessonNumber(l) === n) : undefined) ?? lessons[0];
}

/** The lesson after this one, if there is one. */
export function lessonAfter(lessons: readonly LessonScript[], id: string): LessonScript | undefined {
  const i = lessons.findIndex((l) => l.id === id);
  return i < 0 ? undefined : lessons[i + 1];
}
