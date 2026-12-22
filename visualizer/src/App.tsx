import { everyEvent } from './lessons/everyEvent';
import { findLesson, lessonAfter } from './lessons/find';
import { lessons } from './lessons/index';
import { RECORDED_SESSIONS } from './live/recordedSession';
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
// `&pace=real` replays a run at the times it was recorded and `&pace=watch` slows it down. With neither, the run decides.
const askedPace = params.get('pace');
const pace = askedPace === 'real' || askedPace === 'watch' ? askedPace : undefined;
const lesson = findLesson(lessons, asked);
const next = lessonAfter(lessons, lesson.id);

/** With nothing in the address, the landing page. `?lesson=2` opens a lesson and `?run=name` a lab run. `?view=tile` shows the style tile, `?view=events` the every-event test script, and `?view=claude-session` and `?view=claude-fanout` recorded real Claude Code sessions. */
export function App() {
  // The landing page is plain text and pictures, so it works even where the 3D scene cannot.
  if (view === null && asked === null && run === null) return <LandingPage lessons={lessons} />;
  if (!canDraw) return <NoWebGL />;
  if (run !== null) return <RunPlayer name={run} pace={pace} />;
  if (view === 'tile') return <StyleTilePage />;
  // It opens slowed down, so learners can follow each step first; they can switch to real time.
  const recorded = RECORDED_SESSIONS.find((s) => s.name === view);
  if (recorded) return <RunPlayer key={recorded.name} name={recorded.name} pace={pace} recorded={recorded} />;
  if (view === 'events') return <LessonPlayer script={everyEvent} />;
  return (
    <LessonPlayer
      script={lesson}
      picker={<LessonPicker lessons={lessons} current={lesson.id} />}
      next={next && { title: next.title, href: lessonAddress(next.id) }}
    />
  );
}
