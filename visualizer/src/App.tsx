import { useRef } from 'react';
import { LabelOverlay } from './scene/labels/LabelOverlay';
import { LabelProjector } from './scene/labels/LabelProjector';
import { Stage } from './scene/Stage';
import { StyleTile } from './scene/tile/StyleTile';
import { tile, tileLabels, tileObstacles } from './scene/tile/tileLayout';
import { EffectsToggle } from './ui/EffectsToggle';
import { NoWebGL, webglAvailable } from './ui/NoWebGL';
import { TokenMeter } from './ui/TokenMeter';

const canDraw = webglAvailable();
const meterOpen = new URLSearchParams(window.location.search).get('meter') === 'open';

export function App() {
  const overlay = useRef<HTMLDivElement>(null);
  if (!canDraw) return <NoWebGL />;

  return (
    <div className="stage">
      <Stage>
        <StyleTile />
        <LabelProjector labels={tileLabels} obstacles={tileObstacles} overlay={overlay} />
      </Stage>
      <LabelOverlay labels={tileLabels} ref={overlay} />
      <header className="panel title-panel">
        <h1>Style tile: every visual form</h1>
        <p>Drag to look around. Scroll to zoom.</p>
        <EffectsToggle />
      </header>
      <TokenMeter agents={tile.tokens} open={meterOpen} />
    </div>
  );
}
