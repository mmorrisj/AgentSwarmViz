import { useMemo, useRef, type ReactNode } from 'react';
import { useCovered } from './useCovered';
import { useStore } from 'zustand';
import type { LessonScript } from '../lessons/types';
import { LabelOverlay } from '../scene/labels/LabelOverlay';
import { LabelProjector } from '../scene/labels/LabelProjector';
import { SceneClock } from '../scene/SceneClock';
import { sceneLabels, sceneObstacles } from '../scene/sceneLabels';
import { SceneView } from '../scene/SceneView';
import { DEFAULT_POSE, Stage } from '../scene/Stage';
import { cameraAt } from '../timeline/camera';
import { emphasisAt } from '../timeline/emphasis';
import { formsSeen } from '../timeline/forms';
import { createPlayback } from '../timeline/playback';
import { sceneAt } from '../timeline/sceneAt';
import { usePlaybackClock } from '../timeline/usePlaybackClock';
import { CaptionPanel } from './CaptionPanel';
import { Legend } from './Legend';
import { TakeawayCard } from './TakeawayCard';
import { TokenMeter } from './TokenMeter';
import { Tooltip } from './Tooltip';
import { Transport } from './Transport';
import { useLessonKeys } from './useLessonKeys';
import { ViewControls } from './ViewControls';

/** `?t=12.5` starts at that time and `?play=1` starts playing. Handy for checking one moment. */
function startFromAddress(playback: ReturnType<typeof createPlayback>): void {
  const params = new URLSearchParams(window.location.search);
  const t = Number(params.get('t'));
  if (Number.isFinite(t) && t > 0) playback.getState().seek(t);
  if (params.get('play') === '1') playback.getState().play();
}

/**
 * Plays one lesson. Everything on screen (scene, camera, dimming, caption,
 * legend, meter) is worked out from the script and the current time, so the
 * caption and the scene cannot fall out of step with each other.
 */
export function LessonPlayer({
  script,
  picker,
  next,
}: {
  script: LessonScript;
  /** A control for choosing another lesson, shown under the title. */
  picker?: ReactNode;
  /** Where the takeaway card's "next" link goes. */
  next?: { title: string; href: string };
}) {
  const playback = useMemo(() => {
    const store = createPlayback(script);
    startFromAddress(store);
    return store;
  }, [script]);
  usePlaybackClock(playback);
  useLessonKeys(playback);

  const time = useStore(playback, (s) => s.time);
  const stepIndex = useStore(playback, (s) => s.stepIndex);
  const { steps, layout, events } = script;

  const scene = useMemo(() => sceneAt(script, time), [script, time]);
  const emphasis = (agent: string) => emphasisAt(steps, time, agent);
  const labels = sceneLabels(scene, layout, emphasis);
  const obstacles = useMemo(() => sceneObstacles(scene), [scene]);
  const forms = formsSeen(events, time);
  const pose = cameraAt(steps, time, DEFAULT_POSE);
  const finished = time >= script.duration;
  const meter = scene.agents.map((a) => ({ name: a.name, tokens: scene.tokens.byAgent[a.id] ?? 0 }));

  const side = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const covered = useCovered(side, dock);
  const overlay = useRef<HTMLDivElement>(null);
  const clock = useRef(time);
  clock.current = time;

  return (
    <div className="stage">
      <Stage pose={pose} covered={covered}>
        <SceneClock.Provider value={clock}>
          <SceneView scene={scene} layout={layout} emphasis={emphasis} />
        </SceneClock.Provider>
        <LabelProjector labels={labels} obstacles={obstacles} overlay={overlay} />
      </Stage>
      <LabelOverlay labels={labels} ref={overlay} />

      <div className="side" ref={side}>
        <header className="panel title-panel">
          <h1>{script.title}</h1>
          <p>{script.principle}</p>
          {picker}
          <ViewControls />
        </header>
        <Legend forms={forms} />
      </div>
      {/* The meter appears with the first tokens, like any other form. */}
      {forms.includes('cost') && <TokenMeter agents={meter} />}

      <div className="dock" ref={dock}>
        {finished ? (
          <TakeawayCard takeaway={script.takeaway} lab={script.lab} next={next} onReplay={() => playback.getState().play()} />
        ) : (
          <CaptionPanel step={steps[stepIndex]} index={stepIndex} count={steps.length} />
        )}
        <Transport playback={playback} steps={steps} />
      </div>
      <Tooltip />
    </div>
  );
}
