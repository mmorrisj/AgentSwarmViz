import type { FormId } from '../timeline/forms';
import { FORM_TEXT } from './formText';
import { LegendIcon } from './LegendIcon';

/** Explains only the visual forms that have appeared so far. It grows as the lesson introduces more. */
export function Legend({ forms }: { forms: readonly FormId[] }) {
  if (forms.length === 0) return null;
  return (
    <aside className="panel legend" aria-label="Legend">
      <h2>Legend</h2>
      <ul>
        {forms.map((form) => (
          <li key={form}>
            <LegendIcon form={form} />
            <span>
              <strong>{FORM_TEXT[form].name}</strong>
              <span className="legend-cue">{FORM_TEXT[form].cue}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
