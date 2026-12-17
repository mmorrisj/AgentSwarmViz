import { everyEvent } from './lessons/everyEvent';
import { LessonPlayer } from './ui/LessonPlayer';
import { NoWebGL, webglAvailable } from './ui/NoWebGL';
import { StyleTilePage } from './ui/StyleTilePage';

const canDraw = webglAvailable();
const view = new URLSearchParams(window.location.search).get('view');

export function App() {
  if (!canDraw) return <NoWebGL />;
  return view === 'tile' ? <StyleTilePage /> : <LessonPlayer script={everyEvent} />;
}
