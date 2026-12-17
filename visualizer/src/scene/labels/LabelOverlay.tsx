import type { Ref } from 'react';
import type { SceneLabel } from './types';

/** Circular arrow, drawn here so it does not depend on which fonts the learner's machine has. */
function RetryIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
      <path d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M12 1.2 7.4 5l4.6 3.8z" fill="currentColor" />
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
          .filter((l) => l.kind === 'note')
          .map((l) => (
            <g key={l.id} data-leader={l.id}>
              <line />
              <circle r="2.5" />
            </g>
          ))}
      </svg>
      {labels.map((l) => (
        <div key={l.id} className={`label label-${l.kind}`} data-label={l.id}>
          {l.kind === 'badge' && <RetryIcon />}
          <span className="label-text">{l.text}</span>
          {l.hint && <span className="label-hint">{l.hint}</span>}
        </div>
      ))}
    </div>
  );
}
