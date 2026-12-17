interface TokenMeterProps {
  agents: ReadonlyArray<{ name: string; tokens: number }>;
  /** Keep the per-agent breakdown open (used for screenshots). */
  open?: boolean;
}

const format = (n: number) => n.toLocaleString('en-GB');

/** Cost: a running total of tokens, with a per-agent breakdown on hover or keyboard focus. */
export function TokenMeter({ agents, open = false }: TokenMeterProps) {
  const total = agents.reduce((sum, a) => sum + a.tokens, 0);
  const largest = Math.max(1, ...agents.map((a) => a.tokens));
  return (
    <section className={`panel meter${open ? ' open' : ''}`} tabIndex={0} aria-label="Token meter">
      <div className="meter-title">Cost: token meter</div>
      <div className="meter-total">
        {format(total)}
        <span className="meter-unit">tokens</span>
      </div>
      <div className="meter-hint">Hover to see each agent</div>
      <ul className="meter-rows">
        {agents.map((a) => (
          <li key={a.name} className="meter-row">
            <span>{a.name}</span>
            <span>{format(a.tokens)}</span>
            <div className="meter-bar">
              <span style={{ width: `${(a.tokens / largest) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
