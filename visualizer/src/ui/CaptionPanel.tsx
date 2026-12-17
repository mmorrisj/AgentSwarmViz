import type { Step } from '../lessons/types';

/** The caption for the current step, and what to notice in it. Screen readers hear each new caption. */
export function CaptionPanel({ step, index, count }: { step: Step | undefined; index: number; count: number }) {
  if (!step) return null;
  return (
    <section className="panel caption" aria-live="polite">
      <div className="caption-step">
        Step {index + 1} of {count}
      </div>
      <p className="caption-text">{step.caption}</p>
      {step.notice && (
        <p className="caption-notice">
          <strong>What to notice:</strong> {step.notice}
        </p>
      )}
    </section>
  );
}
