import { everyEvent } from './lessons/everyEvent';
import { placeholder } from './lessons/placeholder';
import { LessonPlayer } from './ui/LessonPlayer';
import { NoWebGL, webglAvailable } from './ui/NoWebGL';
import { StyleTilePage } from './ui/StyleTilePage';

const canDraw = webglAvailable();
const view = new URLSearchParams(window.location.search).get('view');

/** `?view=tile` shows the style tile and `?view=events` the every-event test script. */
export function App() {
  if (!canDraw) return <NoWebGL />;
  if (view === 'tile') return <StyleTilePage />;
  return <LessonPlayer script={view === 'events' ? everyEvent : placeholder} />;
}
