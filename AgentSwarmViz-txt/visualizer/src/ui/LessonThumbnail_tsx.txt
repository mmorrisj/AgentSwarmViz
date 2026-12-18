import type { LessonScript } from '../lessons/types';
import { sizes } from '../theme';
import { thumbnailOf } from './thumbnail';

/** A small map of a lesson's layout. Decorative: the card's text says what the lesson is. */
export function LessonThumbnail({ script }: { script: LessonScript }) {
  const { width, height, memoryHeight } = sizes.thumbnail;
  const thumb = thumbnailOf(script, { width, height });
  return (
    <svg className="thumb" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {thumb.memory && <ellipse className="thumb-memory" cx={width / 2} cy={height - memoryHeight} rx={width / 3} ry={memoryHeight / 2} />}
      {thumb.lines.map((l, i) => (
        <line key={i} className="thumb-line" {...l} />
      ))}
      {thumb.dots.map((d) => (
        <circle key={d.id} className="thumb-dot" cx={d.x} cy={d.y} r={d.r} />
      ))}
    </svg>
  );
}
