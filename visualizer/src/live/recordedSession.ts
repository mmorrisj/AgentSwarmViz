import sessionText from '../../../labkit/sample/claude-session/run.jsonl?raw';
import { parseRunLine, type RunEvent } from './runEvents';

/**
 * A real Claude Code session, recorded with `swarm bridge` and built into the viewer, so it can be
 * replayed where there is no lab kit behind the page (such as the review preview). The recording
 * keeps no text: only names, agent ids, tool names, timings and word counts.
 */
export const RECORDED_SESSION = {
  name: 'claude-session',
  address: '?view=claude-session',
  title: 'A real Claude Code session',
  blurb:
    'Recorded from Claude Code with swarm bridge and replayed at the speed it happened. Its main agent starts two subagents, which work at the same time on the same tools. The screen shows words as bars: the recording keeps no text.',
  events: sessionText
    .trim()
    .split('\n')
    .map(parseRunLine)
    .flatMap((parsed) => (parsed.ok ? [parsed.event] : [])) as readonly RunEvent[],
};

/** How long the session took, in seconds, from its first event to its last. */
export const recordedSeconds = (events: readonly RunEvent[]) => (events.length < 2 ? 0 : events[events.length - 1].ts - events[0].ts);
