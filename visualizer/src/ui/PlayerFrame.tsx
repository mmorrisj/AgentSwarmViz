import { useMemo, useRef, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import type { Layout, Step, TimelineEvent } from '../lessons/types';
import { LabelOverlay } from '../scene/labels/LabelOverlay';
import { LabelProjector } from '../scene/labels/LabelProjector';
import { SceneClock } from '../scene/SceneClock';
import { sceneLabels, sceneObstacles } from '../scene/sceneLabels';
import { SceneView } from '../scene/SceneView';
import { DEFAULT_POSE, Stage } from '../scene/Stage';
import { cameraAt } from '../timeline/camera';
import { emphasisAt } from '../timeline/emphasis';
import { formsSeen } from '../timeline/forms';
import type { Playback } from '../timeline/playback';
import { sceneAt } from '../timeline/sceneAt';
import { Legend } from './Legend';
import { TokenMeter } from './TokenMeter';
import { Tooltip } from './Tooltip';
import { Transport } from './Transport';
import { useCovered } from './useCovered';
import { ViewControls } from './ViewControls';

/**
 * The page a lesson and a lab run share: the scene, the title column with the
 * legend, the token meter, and the caption and controls along the bottom.
 * Everything on screen is worked out from the script and the current time, so
 * the caption and the scene cannot fall out of step with each other.
 */
export function PlayerFrame({
  script,
  playback,
  heading,
  card,
  noun,
}: {
  script: { layout: Layout; events: readonly TimelineEvent[]; steps: readonly Step[] };
  playback: StoreApi<Playback>;
  /** The title and whatever goes under it, above the view controls. */
  heading: ReactNode;
  /** The caption, or whatever takes its place, above the transport. */
  card: ReactNode;
  /** What one step is called in the transport. */
  noun?: string;
}) {
  const time = useStore(playback, (s) => s.time);
  const { steps, layout, events } = script;

  const scene = useMemo(() => sceneAt(script, time), [script, time]);
  const emphasis = (agent: string) => emphasisAt(steps, time, agent);
  const labels = sceneLabels(scene, layout, emphasis);
  const obstacles = useMemo(() => sceneObstacles(scene), [scene]);
  const forms = formsSeen(events, time);
  const pose = cameraAt(steps, time, DEFAULT_POSE);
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
          {heading}
          <ViewControls />
        </header>
        <Legend forms={forms} />
      </div>
      {/* The meter appears with the first tokens, like any other form. */}
      {forms.includes('cost') && <TokenMeter agents={meter} />}

      <div className="dock" ref={dock}>
        {card}
        <Transport playback={playback} steps={steps} noun={noun} />
      </div>
      <Tooltip />
    </div>
  );
}
