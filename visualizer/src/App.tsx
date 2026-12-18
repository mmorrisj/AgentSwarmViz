import { everyEvent } from './lessons/everyEvent';
import { findLesson, lessonAfter } from './lessons/find';
import { lessons } from './lessons/index';
import { RECORDED_SESSION } from './live/recordedSession';
import { RunPlayer } from './live/RunPlayer';
import { LandingPage } from './ui/LandingPage';
import { LessonPicker, lessonAddress } from './ui/LessonPicker';
import { LessonPlayer } from './ui/LessonPlayer';
import { NoWebGL, webglAvailable } from './ui/NoWebGL';
import { StyleTilePage } from './ui/StyleTilePage';

const canDraw = webglAvailable();
const params = new URLSearchParams(window.location.search);
const view = params.get('view');
const asked = params.get('lesson');
const run = params.get('run');
// `&pace=real` replays a run at the times it was recorded, for a recorded real session.
const pace = params.get('pace') === 'real' ? 'real' : 'watch';
const lesson = findLesson(lessons, asked);
const next = lessonAfter(lessons, lesson.id);

/** With nothing in the address, the landing page. `?lesson=2` opens a lesson and `?run=name` a lab run. `?view=tile` shows the style tile, `?view=events` the every-event test script, and `?view=claude-session` a recorded real Claude Code session. */
export function App() {
  // The landing page is plain text and pictures, so it works even where the 3D scene cannot.
  if (view === null && asked === null && run === null) return <LandingPage lessons={lessons} />;
  if (!canDraw) return <NoWebGL />;
  if (run !== null) return <RunPlayer name={run} pace={pace} />;
  if (view === 'tile') return <StyleTilePage />;
  // It opens slowed down, so learners can follow each step first; they can switch to real time.
  if (view === RECORDED_SESSION.name) return <RunPlayer name={RECORDED_SESSION.name} pace={pace} recorded={RECORDED_SESSION} />;
  if (view === 'events') return <LessonPlayer script={everyEvent} />;
  return (
    <LessonPlayer
      script={lesson}
      picker={<LessonPicker lessons={lessons} current={lesson.id} />}
      next={next && { title: next.title, href: lessonAddress(next.id) }}
    />
  );
}
