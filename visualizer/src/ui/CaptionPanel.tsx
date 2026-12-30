import type { Step } from '../lessons/types';
import { wholeWords } from './wholeWords';

/** Text in which a name with a hyphen is never split over two lines. */
function Words({ text }: { text: string }) {
  return wholeWords(text).map((part, i) => (part.whole ? <span key={i} className="whole-word">{part.text}</span> : part.text));
}

/** The caption for the current step, and what to notice in it. Screen readers hear each new caption. */
export function CaptionPanel({ step, index, count, noun = 'Step', instant = false, task, phase }: {
  step: Step | undefined;
  index: number;
  count: number;
  /** What one step is called: a lab run has events. */
  noun?: string;
  /** Change at once, with no rising in: at real speed, events come faster than a caption could rise. */
  instant?: boolean;
  /** For a recorded session: what it was asked to do, shown above everything else and kept there. */
  task?: string;
  /** The approach at this step, such as Fan-out or In parallel, named beside the step number. */
  phase?: string;
}) {
  if (!step) return null;
  return (
    <section className="panel caption" aria-live="polite">
      {task && (
        <p className="caption-task">
          <strong>Task:</strong> {task}
        </p>
      )}
      <div className="caption-step">
        {noun} {index + 1} of {count}
        {phase && <span className="caption-phase"> · {phase}</span>}
      </div>
      {/* A new key for each step, so each caption arrives with its own short title-style entrance. */}
      <div className={instant ? "caption-body caption-instant" : "caption-body"} key={index}>
        <p className="caption-text"><Words text={step.caption} /></p>
        {step.notice && (
          <p className="caption-notice">
            <strong>{step.noticeLabel ?? 'What to notice'}:</strong> <Words text={step.notice} />
          </p>
        )}
      </div>
    </section>
  );
}
