/**
 * How a run went, as the lab kit measured it. The sums are made in one place only,
 * `labkit/lib/swarmkit/report.py`, so this panel and `swarm report` cannot disagree.
 */
export interface RunReport {
  /** From the first event to the last. */
  seconds: number;
  calls: number;
  /** Each kind of problem once, most frequent first. */
  problems: readonly { text: string; count: number }[];
  /** Times in milliseconds. Null when the run holds none for this tool. */
  tools: readonly { name: string; calls: number; failed: number; denied: number; typical: number | null; slowest: number | null }[];
  /** `busy` is how long the agent worked, in seconds. */
  agents: readonly { name: string; calls: number; problems: number; busy: number }[];
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isTime = (v: unknown) => v === null || isCount(v);

function rows(value: unknown, counts: readonly string[], times: readonly string[] = []): boolean {
  return Array.isArray(value) && value.every((row) => typeof row === 'object' && row !== null && typeof row.name === 'string' && counts.every((k) => isCount(row[k])) && times.every((k) => isTime(row[k])));
}

/** Reads the lab kit's answer. Null for anything else, such as an older lab kit that has no reports. */
export function reportFrom(body: unknown): RunReport | null {
  if (typeof body !== 'object' || body === null) return null;
  const { seconds, calls, problems, tools, agents } = body as Record<string, unknown>;
  if (!isCount(seconds) || !isCount(calls)) return null;
  if (!rows(tools, ['calls', 'failed', 'denied'], ['typical', 'slowest']) || !rows(agents, ['calls', 'problems', 'busy'])) return null;
  if (!Array.isArray(problems) || !problems.every((p) => Array.isArray(p) && typeof p[0] === 'string' && isCount(p[1]))) return null;
  return { seconds, calls, problems: problems.map(([text, count]) => ({ text, count })), tools: tools as RunReport['tools'], agents: agents as RunReport['agents'] };
}

/** A length of time as a person would say it, worded as `swarm report` words it. */
export function span(seconds: number | null): string {
  if (seconds === null) return '-';
  if (seconds === 0) return '0 s';
  if (seconds < 0.1) return `${Math.round(seconds * 1000)} ms`;
  if (seconds < 9.995) return `${(Math.round(seconds * 100) / 100).toFixed(2)} s`;
  if (seconds < 59.95) return `${(Math.round(seconds * 10) / 10).toFixed(1)} s`;
  const whole = Math.round(seconds);
  if (whole < 3600) return `${Math.floor(whole / 60)} min ${whole % 60} s`;
  return `${Math.floor(whole / 3600)} h ${Math.floor((whole % 3600) / 60)} min`;
}
