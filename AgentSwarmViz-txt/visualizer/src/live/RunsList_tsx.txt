import { useEffect, useState } from 'react';
import { CURRENT_RUN, runAddress, runsFromResponse, type RunSummary } from './stream';

/** null: not known yet, or this copy of the viewer is not being served by the lab kit. */
function useRuns(): RunSummary[] | null {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  useEffect(() => {
    let wanted = true;
    fetch('api/runs')
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (wanted && Array.isArray(body)) setRuns(runsFromResponse(body));
      })
      // No lab kit behind this page, which is normal when it is only showing the lessons.
      .catch(() => undefined);
    return () => {
      wanted = false;
    };
  }, []);
  return runs;
}

const when = (seconds: number) => new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** "My runs" on the landing page: every run the lab kit has recorded, newest first. */
export function RunsList() {
  const runs = useRuns();
  if (runs === null) {
    return (
      <p className="panel runs-empty">
        Nothing here yet. When you do the labs in your terminal, each run you make will appear here, drawn with the same pictures as the
        lessons.
      </p>
    );
  }
  return (
    <>
      <p className="runs-live">
        <a className="toggle" href={runAddress(CURRENT_RUN)}>
          Watch your current run live
        </a>
        <span>This always shows the run you started last, so you can leave it open while you work.</span>
      </p>
      {runs.length === 0 ? (
        <p className="panel runs-empty">
          No runs yet. In your terminal, start one with <code>swarm new my-run</code>, or try the sample that came with the lab kit.
        </p>
      ) : (
        <ol className="runs">
          {runs.map((run) => (
            <li key={run.name}>
              <a className="panel run" href={runAddress(run.name)}>
                <span className="card-name">{run.name}</span>
                <span className="card-label">
                  {run.events} {run.events === 1 ? 'event' : 'events'} · {when(run.modified)}
                  {run.current ? ' · current' : ''}
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
