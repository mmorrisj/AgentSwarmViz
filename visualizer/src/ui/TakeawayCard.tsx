/** Shown when a lesson ends: the one-sentence takeaway and where to go next. */
export function TakeawayCard({ takeaway, lab, onReplay }: { takeaway: string; lab?: string; onReplay: () => void }) {
  return (
    <section className="panel takeaway" aria-live="polite">
      <div className="caption-step">Takeaway</div>
      <p className="takeaway-text">{takeaway}</p>
      {lab && (
        <p className="caption-notice">
          <strong>Next, in your terminal:</strong> {lab}
        </p>
      )}
      <button type="button" className="toggle" onClick={onReplay}>
        Watch again
      </button>
    </section>
  );
}
