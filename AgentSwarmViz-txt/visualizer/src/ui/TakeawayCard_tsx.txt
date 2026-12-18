import { HOME_ADDRESS } from './LessonPicker';

/** Shown when a lesson ends: the one-sentence takeaway and where to go next. */
export function TakeawayCard({
  takeaway,
  lab,
  next,
  onReplay,
}: {
  takeaway: string;
  lab?: string;
  next?: { title: string; href: string };
  onReplay: () => void;
}) {
  return (
    <section className="panel takeaway" aria-live="polite">
      <div className="caption-step">Takeaway</div>
      <div className="caption-body">
        <p className="takeaway-text">{takeaway}</p>
        {lab && (
          <p className="caption-notice">
            <strong>Next, in your terminal:</strong> {lab}
          </p>
        )}
      </div>
      <div className="takeaway-actions">
        <button type="button" className="toggle" onClick={onReplay}>
          Watch again
        </button>
        {next ? (
          <a className="toggle toggle-main" href={next.href}>
            Next: {next.title}
          </a>
        ) : (
          <a className="toggle toggle-main" href={HOME_ADDRESS}>
            Back to all lessons
          </a>
        )}
      </div>
    </section>
  );
}
