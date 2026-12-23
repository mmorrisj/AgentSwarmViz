import type { TimelineEvent } from '../lessons/types';
import { toolTag } from '../scene/sceneLabels';
import { sizes } from '../theme';
import { toolTally, type TallyRow } from './toolTally';

const plural = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** "2 failed · 1 not allowed", or nothing when all went well. */
const wrong = ({ failed, denied }: { failed: number; denied: number }) =>
  [failed > 0 && `${failed.toLocaleString('en-US')} failed`, denied > 0 && `${denied.toLocaleString('en-US')} not allowed`].filter(Boolean).join(' · ');

function Row({ row, largest, extra = false }: { row: TallyRow; largest: number; extra?: boolean }) {
  const split = row.byAgent.map((a) => `${a.agent} ${a.count}`).join(' · ');
  return (
    <li className={`tally-row${row.lit ? ' tally-lit' : ''}${extra ? ' tally-extra' : ''}`} title={split}>
      <span className="tally-name">{toolTag(row.tool)}</span>
      <span className="tally-count">{wrong(row) && <span className="tally-wrong">{wrong(row)}</span>}{row.count.toLocaleString('en-US')}</span>
      <div className="meter-bar tally-bar">
        <span style={{ width: `${(row.count / largest) * 100}%` }} />
      </div>
      <span className="tally-split">by {split}</span>
    </li>
  );
}

/**
 * A running count of the tools the run has used so far, one bar per tool. The tool just called
 * is lit. Hover or focus shows who called each tool, and any tools past the first few.
 */
export function ToolTally({ events, time }: { events: readonly TimelineEvent[]; time: number }) {
  const { total, rows } = toolTally(events, time);
  if (!events.some((e) => e.type === 'tool_call' || e.type === 'tool_failed')) return null;
  const largest = Math.max(1, ...rows.map((r) => r.count));
  const shown = rows.slice(0, sizes.tally.rows);
  const more = rows.slice(sizes.tally.rows);
  return (
    <section className="panel tally" tabIndex={0} aria-label="Tools used so far">
      <div className="tally-head">
        <span className="meter-title">Tools used</span>
        <span className="tally-total">{plural(total, 'call')}</span>
      </div>
      {rows.length === 0 ? (
        <div className="meter-hint">No tools yet.</div>
      ) : (
        <ul className="tally-rows">
          {shown.map((row) => (
            <Row key={row.tool} row={row} largest={largest} />
          ))}
          {more.map((row) => (
            <Row key={row.tool} row={row} largest={largest} extra />
          ))}
        </ul>
      )}
      {more.length > 0 && <div className="meter-hint tally-more">+{plural(more.length, 'more tool')}</div>}
    </section>
  );
}
