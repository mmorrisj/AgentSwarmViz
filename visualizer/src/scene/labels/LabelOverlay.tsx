import type { Ref } from 'react';
import { shapes } from '../../theme';
import type { SceneLabel } from './types';

const icon = shapes.retryIcon;

/** Circular arrow, drawn here so it does not depend on which fonts the learner's machine has. */
function RetryIcon() {
  return (
    <svg viewBox={icon.box} width={icon.size} height={icon.size} aria-hidden="true">
      <path d={icon.arc} fill="none" stroke="currentColor" strokeWidth={icon.stroke} strokeLinecap="round" />
      <path d={icon.head} fill="currentColor" />
    </svg>
  );
}

/**
 * The text layer over the 3D scene. Plain HTML, so labels are crisp in every
 * mode. LabelProjector moves these elements each frame; this component only
 * creates them.
 */
export function LabelOverlay({ labels, ref }: { labels: readonly SceneLabel[]; ref: Ref<HTMLDivElement> }) {
  return (
    <div className="label-layer" ref={ref}>
      <svg className="leader-layer" aria-hidden="true">
        {labels
          .filter((l) => l.kind === 'note' || l.kind === 'shelf')
          .map((l) => (
            <g key={l.id} data-leader={l.id}>
              <line />
              <circle r={shapes.leaderDot} />
            </g>
          ))}
      </svg>
      {labels.map((l) => (
        <div key={l.id} className={`label label-${l.kind}`} data-label={l.id} style={l.dim === undefined ? undefined : { opacity: l.dim }}>
          {l.kind === 'badge' && <RetryIcon />}
          <span className="label-text">{l.text}</span>
          {l.lines?.map((line, i) => (
            <p key={i} className="screen-line">
              <strong>{line.who}</strong> {line.text.slice(0, line.shown)}
              {line.shown < line.text.length && <span className="screen-cursor" aria-hidden="true" />}
            </p>
          ))}
          {l.hint && <span className="label-hint">{l.hint}</span>}
        </div>
      ))}
    </div>
  );
}
