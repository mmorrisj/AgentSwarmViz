import { fromClaudeCode, type RunEvent } from './runEvents';

/** What the run is and what its numbers count: words in a lab run, real tokens where a harness reported them. */
export function aboutRun(events: readonly RunEvent[]): string {
  if (events.some((e) => e.body.type === 'context_changed' && e.body.measured !== undefined)) {
    return 'Drawn from Claude Code as it works. The context rings show the real tokens Claude Code reports; requests, briefs, results and answers are counted in words.';
  }
  if (fromClaudeCode(events)) return 'Drawn from a Claude Code session. Sizes are counted in words, one token per word.';
  return 'This is your own run, drawn from what your scripts recorded. In the labs, one token is one word.';
}
