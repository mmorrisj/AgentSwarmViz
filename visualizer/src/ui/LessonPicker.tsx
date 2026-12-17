import type { LessonScript } from '../lessons/types';

/** The address that opens a lesson. */
export const lessonAddress = (id: string) => `?lesson=${id}`;

/** A plain list for moving between lessons. The landing page will replace it as the main way in. */
export function LessonPicker({ lessons, current }: { lessons: readonly LessonScript[]; current: string }) {
  return (
    <label className="picker">
      <span>Lesson</span>
      <select value={current} onChange={(e) => window.location.assign(lessonAddress(e.target.value))}>
        {lessons.map((l) => (
          <option key={l.id} value={l.id}>
            {l.title}
          </option>
        ))}
      </select>
    </label>
  );
}
