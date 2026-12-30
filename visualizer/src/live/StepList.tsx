import { useEffect, useRef } from 'react';
import type { RunStep } from './runSteps';

/**
 * The run so far, numbered like the events in the caption, in a narrow panel at the right edge. It shows only the steps
 * that have happened, so it can be read at any speed without giving away what comes next. The
 * current step is marked and kept in view; choosing a step goes back to it.
 */
export function StepList({ steps, time, calm, onSeek }: { steps: readonly RunStep[]; time: number; calm: boolean; onSeek: (at: number) => void }) {
  const shown = steps.filter((step) => step.at <= time + 1e-6);
  const current = shown.length - 1;
  const box = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = box.current;
    const item = list?.children[current] as HTMLElement | undefined;
    if (!list || !item) return;
    // Keep the current step in view inside the list itself, never scrolling the page.
    const top = item.offsetTop - list.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: bottom - list.clientHeight, behavior: calm ? 'auto' : 'smooth' });
    }
  }, [current, calm]);

  if (steps.length === 0) return null;
  return (
    <nav className="panel step-list" aria-label="Steps of this run">
      <h2>Steps</h2>
      <ol ref={box}>
        {shown.map((step, i) => (
          <li key={step.first}>
            <button type="button" className={[i === current && 'step-now', step.wrong && 'step-wrong'].filter(Boolean).join(' ') || undefined} aria-current={i === current ? 'step' : undefined} onClick={() => onSeek(step.at)}>
              <span className="step-n">{step.wrong ? '✕' : step.first === step.last ? `${step.first}.` : `${step.first}–${step.last}.`}</span>
              <span className="step-text">{step.text}</span>
              <span className="step-time">+{step.recorded.toFixed(2)} s</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
