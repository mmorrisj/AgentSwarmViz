import type { Step } from '../lessons/types';

/** The caption for the current step, and what to notice in it. Screen readers hear each new caption. */
export function CaptionPanel({ step, index, count, noun = 'Step', instant = false }: { step: Step | undefined; index: number; count: number; /** What one step is called: a lab run has events. */ noun?: string; /** Change at once, with no rising in: at real speed, events come faster than a caption could rise. */ instant?: boolean }) {
  if (!step) return null;
  return (
    <section className="panel caption" aria-live="polite">
      <div className="caption-step">
        {noun} {index + 1} of {count}
      </div>
      {/* A new key for each step, so each caption arrives with its own short title-style entrance. */}
      <div className={instant ? "caption-body caption-instant" : "caption-body"} key={index}>
        <p className="caption-text">{step.caption}</p>
        {step.notice && (
          <p className="caption-notice">
            <strong>What to notice:</strong> {step.notice}
          </p>
        )}
      </div>
    </section>
  );
}
