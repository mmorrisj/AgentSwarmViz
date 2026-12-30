import { useMemo, useRef, type ReactNode } from 'react';
import { playedEvents } from '../timeline/laps';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import type { Layout, Step, TimelineEvent } from '../lessons/types';
import { LabelOverlay } from '../scene/labels/LabelOverlay';
import { LabelProjector } from '../scene/labels/LabelProjector';
import { SceneClock } from '../scene/SceneClock';
import { sceneLabels, sceneObstacles, stepTags } from '../scene/sceneLabels';
import { stepIndexAt } from '../timeline/steps';
import { SceneView } from '../scene/SceneView';
import { DEFAULT_POSE, Stage } from '../scene/Stage';
import { timings } from '../theme';
import { cameraAt } from '../timeline/camera';
import { calmPose, calmScene } from '../timeline/reducedMotion';
import { emphasisAt, withoutHidden } from '../timeline/emphasis';
import { formsSeen } from '../timeline/forms';
import type { Playback } from '../timeline/playback';
import { sceneAt } from '../timeline/sceneAt';
import { Legend } from './Legend';
import { TokenMeter } from './TokenMeter';
import { Tooltip } from './Tooltip';
import { Transport } from './Transport';
import { useCovered } from './useCovered';
import { useReducedMotion } from './useReducedMotion';
import { ViewControls } from './ViewControls';

/**
 * The page a lesson and a lab run share: the scene, the title column with the
 * legend, the token meter, the caption at the top and the controls at the bottom.
 * Everything on screen is worked out from the script and the current time, so
 * the caption and the scene cannot fall out of step with each other.
 */
export function PlayerFrame({
  script,
  playback,
  heading,
  card,
  noun,
  aside,
}: {
  script: { layout: Layout; events: readonly TimelineEvent[]; steps: readonly Step[] };
  playback: StoreApi<Playback>;
  /** The title and whatever goes under it, above the view controls. */
  heading: ReactNode;
  /** The caption, or whatever takes its place, above the transport. */
  card: ReactNode;
  /** What one step is called in the transport. */
  noun?: string;
  /** Shown at the right edge, under the token meter. */
  aside?: ReactNode;
}) {
  const time = useStore(playback, (s) => s.time);
  const playing = useStore(playback, (s) => s.playing);
  const { steps, layout } = script;

  const calm = useReducedMotion();
  const emphasis = (agent: string) => emphasisAt(steps, time, agent);
  const scene = useMemo(() => {
    const seen = withoutHidden(sceneAt(script, time), (agent) => emphasisAt(steps, time, agent));
    return calm ? calmScene(seen) : seen;
  }, [script, steps, time, calm]);
  const labels = [...sceneLabels(scene, layout, emphasis), ...stepTags(scene, steps[stepIndexAt(steps, time)]?.tags)];
  const obstacles = useMemo(() => sceneObstacles(scene), [scene]);
  const forms = formsSeen(playedEvents(script), time);
  const still = useMemo(() => calmPose(layout), [layout]);
  const pose = calm ? still : cameraAt(steps, time, DEFAULT_POSE);
  // Every agent on screen, and every agent that has spent tokens: a team that has finished and gone still cost what it cost.
  const onScreen = new Set(scene.agents.map((a) => a.id));
  const meter = layout.agents
    .filter((a) => onScreen.has(a.id) || a.id in scene.tokens.byAgent)
    .map((a) => ({ name: a.name, tokens: scene.tokens.byAgent[a.id] ?? 0 }));

  const side = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  // Only a run fills the right edge from top to bottom. A lesson has just the small meter in the corner.
  const edge = useRef<HTMLDivElement>(null);
  const covered = useCovered(side, head, dock, edge);
  const overlay = useRef<HTMLDivElement>(null);
  // The loops that show a state (swirl, pulse, flicker) run on this clock. In reduced motion it stands still.
  const clock = useRef(time);
  clock.current = calm ? timings.stillAt : time;

  return (
    <div className={calm ? 'stage calm' : 'stage'}>
      <Stage pose={pose} covered={covered} still={!playing}>
        <SceneClock.Provider value={clock}>
          <SceneView scene={scene} layout={layout} emphasis={emphasis} />
        </SceneClock.Provider>
        <LabelProjector labels={labels} obstacles={obstacles} overlay={overlay} />
      </Stage>
      <LabelOverlay labels={labels} ref={overlay} />

      <div className="side" ref={side}>
        <header className="panel title-panel">
          {heading}
          <ViewControls calm={calm} />
        </header>
        <Legend forms={forms} pulses={layout.pulses} />
      </div>
      {/* The right edge: the meter, which appears with the first tokens like any other form, and anything else the page adds. */}
      <div className="right" ref={aside ? edge : undefined}>
        {forms.includes('cost') && <TokenMeter agents={meter} />}
        {aside}
      </div>

      {/* What is happening now, at the top where the eye starts. */}
      <div className="headline" ref={head}>
        {card}
      </div>
      <div className="dock" ref={dock}>
        <Transport playback={playback} steps={steps} noun={noun} />
      </div>
      <Tooltip />
    </div>
  );
}
