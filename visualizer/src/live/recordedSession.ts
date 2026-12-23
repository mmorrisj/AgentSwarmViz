import fanoutReport from '../../../labkit/sample/claude-fanout/report.json';
import fanoutText from '../../../labkit/sample/claude-fanout/run.jsonl?raw';
import sessionReport from '../../../labkit/sample/claude-session/report.json';
import sessionText from '../../../labkit/sample/claude-session/run.jsonl?raw';
import { reportFrom, type RunReport } from './report';
import { parseRunLine, type RunEvent } from './runEvents';

/**
 * Real Claude Code sessions, recorded with `swarm bridge` and built into the viewer, so they can be
 * replayed where there is no lab kit behind the page (such as the review preview). A recording keeps
 * no text (only names, agent ids, tool names, timings and word counts), so each task is written here,
 * from what the session was asked to do.
 */
export interface RecordedSession {
  name: string;
  address: string;
  title: string;
  /** What the session was asked to do, in one plain sentence. */
  task: string;
  blurb: string;
  /** One sentence for its card on the landing page. */
  card: string;
  events: readonly RunEvent[];
  /** How it went, as `swarm report` measured it. */
  report: RunReport;
}

const parse = (text: string): readonly RunEvent[] => text.trim().split('\n').map(parseRunLine).flatMap((parsed) => (parsed.ok ? [parsed.event] : []));

const measured = (body: unknown): RunReport => {
  const report = reportFrom(body);
  if (!report) throw new Error('A recorded session has a report that cannot be read.');
  return report;
};

const NO_TEXT = 'The screen shows words as bars: the recording keeps no text.';

export const RECORDED_SESSIONS: readonly RecordedSession[] = [
  {
    name: 'claude-session',
    address: '?view=claude-session',
    title: 'A real Claude Code session',
    task: 'List the functions in the Python files and the headings in the Markdown files, using two helpers at once, then summarise.',
    blurb: `Recorded from Claude Code with swarm bridge and replayed at the speed it happened. Its main agent starts two subagents, which work at the same time on the same tools. ${NO_TEXT}`,
    card: 'The same pictures, drawn from a real Claude Code session: every layer of the harness, and two subagents working at once.',
    events: parse(sessionText),
    report: measured(sessionReport),
  },
  {
    name: 'claude-fanout',
    address: '?view=claude-fanout',
    title: 'A real fan-out and fan-in',
    task: 'Check four Python files with four helpers at once, one file each, then combine what they found into one table.',
    blurb: `Recorded from Claude Code with swarm bridge. The main agent fans the job out to four subagents in one go, they work in parallel, and their results fan back in before it answers. ${NO_TEXT}`,
    card: 'Four subagents started at once, one file each, working in parallel and reporting back to be combined.',
    events: parse(fanoutText),
    report: measured(fanoutReport),
  },
];

/** The first recorded session, kept under its old name. */
export const RECORDED_SESSION = RECORDED_SESSIONS[0];

/** How long a session took, in seconds, from its first event to its last. */
export const recordedSeconds = (events: readonly RunEvent[]) => (events.length < 2 ? 0 : events[events.length - 1].ts - events[0].ts);
