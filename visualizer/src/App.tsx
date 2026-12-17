import { everyEvent } from './lessons/everyEvent';
import { findLesson, lessonAfter } from './lessons/find';
import { lessons } from './lessons/index';
import { LessonPicker, lessonAddress } from './ui/LessonPicker';
import { LessonPlayer } from './ui/LessonPlayer';
import { NoWebGL, webglAvailable } from './ui/NoWebGL';
import { StyleTilePage } from './ui/StyleTilePage';

const canDraw = webglAvailable();
const params = new URLSearchParams(window.location.search);
const view = params.get('view');
const lesson = findLesson(lessons, params.get('lesson'));
const next = lessonAfter(lessons, lesson.id);

/** `?lesson=2` opens a lesson. `?view=tile` shows the style tile and `?view=events` the every-event test script. */
export function App() {
  if (!canDraw) return <NoWebGL />;
  if (view === 'tile') return <StyleTilePage />;
  if (view === 'events') return <LessonPlayer script={everyEvent} />;
  return (
    <LessonPlayer
      script={lesson}
      picker={<LessonPicker lessons={lessons} current={lesson.id} />}
      next={next && { title: next.title, href: lessonAddress(next.id) }}
    />
  );
}
