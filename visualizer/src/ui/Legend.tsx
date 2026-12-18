import type { FormId } from '../timeline/forms';
import { FORM_TEXT, PULSE_TEXT } from './formText';
import { LegendIcon } from './LegendIcon';

/** Explains only the visual forms that have appeared so far. It grows as the lesson introduces more. */
export function Legend({ forms, pulses = false }: { forms: readonly FormId[]; pulses?: boolean }) {
  const text = (form: FormId) => (pulses ? PULSE_TEXT[form] : undefined) ?? FORM_TEXT[form];
  if (forms.length === 0) return null;
  return (
    <aside className="panel legend" aria-label="Legend">
      <h2>Legend</h2>
      <ul>
        {forms.map((form) => (
          <li key={form}>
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
