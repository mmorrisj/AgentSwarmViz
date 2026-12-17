import { useMemo, useRef } from 'react';
import { useStore } from 'zustand';
import type { LessonScript } from '../lessons/types';
import { LabelOverlay } from '../scene/labels/LabelOverlay';
import { LabelProjector } from '../scene/labels/LabelProjector';
import { SceneClock } from '../scene/SceneClock';
import { sceneLabels, sceneObstacles } from '../scene/sceneLabels';
import { SceneView } from '../scene/SceneView';
import { Stage } from '../scene/Stage';
import { createPlayback } from '../timeline/playback';
import { sceneAt } from '../timeline/sceneAt';
import { usePlaybackClock } from '../timeline/usePlaybackClock';
import { EffectsToggle } from './EffectsToggle';
import { TokenMeter } from './TokenMeter';
import { Transport } from './Transport';

/** `?t=12.5` starts at that time and `?play=1` starts playing. Handy for checking one moment. */
function startFromAddress(playback: ReturnType<typeof createPlayback>): void {
  const params = new URLSearchParams(window.location.search);
  const t = Number(params.get('t'));
  if (Number.isFinite(t) && t > 0) playback.getState().seek(t);
  if (params.get('play') === '1') playback.getState().play();
}

/** Plays one script: the scene, its labels, the token meter and the transport bar. */
export function LessonPlayer({ script }: { script: LessonScript }) {
  const playback = useMemo(() => {
    const store = createPlayback(script);
    startFromAddress(store);
    return store;
  }, [script]);
  usePlaybackClock(playback);

  const time = useStore(playback, (s) => s.time);
  // The scene is worked out from the time on every frame; nothing about it is remembered.
  const scene = useMemo(() => sceneAt(script, time), [script, time]);
  const labels = useMemo(() => sceneLabels(scene, script.layout), [scene, script.layout]);
  const obstacles = useMemo(() => sceneObstacles(scene), [scene]);
  const meter = scene.agents.map((a) => ({ name: a.name, tokens: scene.tokens.byAgent[a.id] ?? 0 }));

  const overlay = useRef<HTMLDivElement>(null);
  const clock = useRef(time);
  clock.current = time;

  return (
    <div className="stage">
      <Stage>
        <SceneClock.Provider value={clock}>
          <SceneView scene={scene} layout={script.layout} />
        </SceneClock.Provider>
        <LabelProjector labels={labels} obstacles={obstacles} overlay={overlay} />
      </Stage>
      <LabelOverlay labels={labels} ref={overlay} />
      <header className="panel title-panel">
        <h1>{script.title}</h1>
        <p>{script.principle}</p>
        <EffectsToggle />
        <a className="quiet-link" href="?view=tile">
          See the style tile
        </a>
      </header>
      <TokenMeter agents={meter} />
      <Transport playback={playback} />
    </div>
  );
}
