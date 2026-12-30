import { useEffect, useRef, useState } from 'react';
import { toolTag } from '../scene/sceneLabels';
import { timings } from '../theme';
import { reportFrom, span, type RunReport } from './report';
import type { RunEvent } from './runEvents';

/** 'loading' until the lab kit answers, and null if it has no report to give. */
type Found = RunReport | 'loading' | null;

/** Asks the lab kit for the run's report while the panel is open, and again as the run grows. */
function useReport(name: string, open: boolean, events: readonly RunEvent[], recorded?: RunReport): Found {
  const [found, setFound] = useState<Found>('loading');
  useEffect(() => {
    if (!open || recorded) return undefined;
    let wanted = true;
    const timer = window.setTimeout(() => {
      fetch(`api/runs/${encodeURIComponent(name)}/report`)
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => wanted && setFound(reportFrom(body)))
        .catch(() => wanted && setFound(null));
    }, timings.live.report * 1000);
    return () => {
      wanted = false;
      window.clearTimeout(timer);
    };
  }, [name, open, events, recorded]);
  return recorded ?? found;
}

const plural = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;

function Bar({ share, kind }: { share: number; kind: 'tool' | 'agent' }) {
  return (
    <div className={`meter-bar report-bar-${kind}`} aria-hidden="true">
      <span style={{ width: `${share * 100}%` }} />
    </div>
  );
}

const Wrong = ({ n }: { n: number }) => <td className={n > 0 ? 'report-wrong' : undefined}>{n}</td>;

function Report({ report, harness }: { report: RunReport; /** Recorded from a harness, which counts waiting as working. */ harness: boolean }) {
  const { seconds, calls, problems, tools, agents } = report;
  if (agents.length === 0) return <p>Nothing has been recorded in this run yet.</p>;
  const total = problems.reduce((n, p) => n + p.count, 0);
  const slowest = Math.max(0, ...tools.map((t) => t.slowest ?? 0));
  const busiest = Math.max(0, ...agents.map((a) => a.busy));
  const share = (value: number, most: number) => (most > 0 ? value / most : 0);
  return (
    <>
      <p className="report-sum">
        {span(seconds)} · {plural(calls, 'tool call')} · <span className={total > 0 ? 'report-wrong' : undefined}>{plural(total, 'problem')}</span>
      </p>
      {total > 0 && (
        <ul className="report-problems">
          {problems.map((p) => (
            <li key={p.text}>
              <span className="report-wrong">{p.count.toLocaleString('en-US')} ×</span> {p.text}
            </li>
          ))}
        </ul>
      )}
      {tools.length > 0 && (
        <table>
          <caption>Tools</caption>
          <thead>
            <tr><th scope="col">Tool</th><th scope="col">Calls</th><th scope="col">Failed</th><th scope="col">Not allowed</th><th scope="col">Typical</th><th scope="col">Slowest</th></tr>
          </thead>
          <tbody>
            {tools.map((t) => (
              <tr key={t.name}>
                <th scope="row">{toolTag(t.name)}</th>
                <td>{t.calls.toLocaleString('en-US')}</td>
                <Wrong n={t.failed} />
                <Wrong n={t.denied} />
                <td>{span(t.typical === null ? null : t.typical / 1000)}</td>
                <td>{span(t.slowest === null ? null : t.slowest / 1000)}{t.slowest !== null && <Bar kind="tool" share={share(t.slowest, slowest)} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {tools.length > 0 && slowest === 0 && <p>This run holds no times for its tools. Sessions recorded from Claude Code with this version have them.</p>}
      <table>
        <caption>Agents</caption>
        <thead>
          <tr><th scope="col">Agent</th><th scope="col">Tool calls</th><th scope="col">Problems</th><th scope="col">Working</th></tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a.name}>
              <th scope="row">{a.name}</th>
              <td>{a.calls.toLocaleString('en-US')}</td>
              <Wrong n={a.problems} />
              <td>{span(a.busy)}<Bar kind="agent" share={share(a.busy, busiest)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>{harness ? 'Working time includes waiting for you to allow a tool, and an agent waiting for its subagent.' : 'Working time leaves out the time an agent spends waiting for another agent.'}</p>
    </>
  );
}

/**
 * A button that opens how the run went: what failed, which tools were slow and how long each agent
 * worked. It is about the whole run so far, not the moment the picture shows.
 */
export function ReportButton({ name, events, recorded }: { name: string; events: readonly RunEvent[]; /** For a run built into the page. */ recorded?: RunReport }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const found = useReport(name, open, events, recorded);
  return (
    <>
      <button type="button" className="toggle report-open" aria-haspopup="dialog" onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
        Report
      </button>
      {/* Escape closes it, as in any dialog. A click on the dialog itself, not its contents, is a click outside. */}
      <dialog
        ref={dialog}
        className="report"
        aria-labelledby="report-title"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="panel report-body">
          <div className="report-head">
            <h2 id="report-title">How the run went</h2>
            <button type="button" className="toggle" onClick={() => dialog.current?.close()}>Close</button>
          </div>
          <p>The whole run so far, whichever moment the picture shows.</p>
          {found === 'loading' ? <p>Loading.</p> : found === null ? <p>The report could not be loaded. Check that swarm serve is still running, and that the lab kit is up to date.</p> : <Report report={found} harness={events.some((e) => e.body.type === 'harness_started')} />}
        </div>
      </dialog>
    </>
  );
}
