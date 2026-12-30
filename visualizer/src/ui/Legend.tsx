import { useLayoutEffect, useRef, useState } from 'react';
import type { FormId } from '../timeline/forms';
import { FORM_TEXT, PULSE_TEXT } from './formText';
import { LegendIcon } from './LegendIcon';

/**
 * Explains only the visual forms that have appeared so far. It grows as the lesson introduces more.
 * When the full list is too tall for the window it shows names only, with each cue as a hover hint,
 * so no form is ever out of sight below the edge.
 */
export function Legend({ forms, pulses = false }: { forms: readonly FormId[]; pulses?: boolean }) {
  const text = (form: FormId) => (pulses ? PULSE_TEXT[form] : undefined) ?? FORM_TEXT[form];
  const panel = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const shown = forms.join();
  useLayoutEffect(() => {
    const fit = () => {
      const el = panel.current;
      if (!el) return;
      // Measure the full list, then choose. Both happen before the browser paints, so nothing flickers.
      el.classList.remove('legend-compact');
      const tooTall = el.scrollHeight > el.clientHeight + 1;
      el.classList.toggle('legend-compact', tooTall);
      setCompact(tooTall);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [shown, pulses]);
  if (forms.length === 0) return null;
  return (
    <aside ref={panel} className={compact ? 'panel legend legend-compact' : 'panel legend'} aria-label="Legend">
      <h2>Legend</h2>
      {compact && <p className="legend-hint">Point at a name to see what it means.</p>}
      <ul>
        {forms.map((form) => (
          <li key={form} title={compact ? text(form).cue : undefined}>
            <LegendIcon form={form} />
            <span>
              <strong>{text(form).name}</strong>
              <span className="legend-cue">{text(form).cue}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
