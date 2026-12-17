import type { LessonScript } from '../lessons/types';

/** The address that opens a lesson. */
export const lessonAddress = (id: string) => `?lesson=${id}`;

/** The address of the landing page. */
export const HOME_ADDRESS = '?';

/** A plain list for moving between lessons, with a link back to the landing page. */
export function LessonPicker({ lessons, current }: { lessons: readonly LessonScript[]; current: string }) {
  return (
    <label className="picker">
      <span className="picker-row">
        Lesson
        <a className="quiet-link" href={HOME_ADDRESS}>
          All lessons
        </a>
      </span>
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
