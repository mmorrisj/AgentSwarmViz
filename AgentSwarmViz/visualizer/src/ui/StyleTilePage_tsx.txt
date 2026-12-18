import { useRef } from 'react';
import { LabelOverlay } from '../scene/labels/LabelOverlay';
import { LabelProjector } from '../scene/labels/LabelProjector';
import { Stage } from '../scene/Stage';
import { StyleTile } from '../scene/tile/StyleTile';
import { tile, tileLabels, tileObstacles } from '../scene/tile/tileLayout';
import { SceneClock } from '../scene/SceneClock';
import { timings } from '../theme';
import { EffectsToggle } from './EffectsToggle';
import { useReducedMotion } from './useReducedMotion';

/** In reduced motion the loops that show a state stand still. */
const STILL = { current: timings.stillAt };
import { TokenMeter } from './TokenMeter';

const meterOpen = new URLSearchParams(window.location.search).get('meter') === 'open';

/** The style tile from milestone 1: every visual form at once, labelled. */
export function StyleTilePage() {
  const overlay = useRef<HTMLDivElement>(null);
  const calm = useReducedMotion();
  return (
    <div className="stage">
      <Stage>
        <SceneClock.Provider value={calm ? STILL : null}>
          <StyleTile />
        </SceneClock.Provider>
        <LabelProjector labels={tileLabels} obstacles={tileObstacles} overlay={overlay} />
      </Stage>
      <LabelOverlay labels={tileLabels} ref={overlay} />
      <header className="panel title-panel title-alone">
        <h1>Style tile: every visual form</h1>
        <p>Drag to look around. Scroll to zoom.</p>
        <EffectsToggle />
        <a className="quiet-link" href="?">
          Back to the lesson
        </a>
      </header>
      <TokenMeter agents={tile.tokens} open={meterOpen} />
    </div>
  );
}
