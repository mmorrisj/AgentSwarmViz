import type { EventBody } from './runEvents';

const tokens = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'token' : 'tokens'}`;

/** One plain sentence saying what an event of a run was. Shown as the caption while it plays. */
export function captionFor(body: EventBody, orchestrator = false): string {
  switch (body.type) {
    case 'agent_spawned':
      if (orchestrator) return `${body.agent} starts. It is an orchestrator, an agent that hands out work to others.`;
      return body.parent === undefined ? `${body.agent} starts.` : `${body.agent} starts as a subagent of ${body.parent}.`;
    case 'agent_status_changed':
      if (body.resumed) return `The session is resumed: ${body.agent} picks up where it left off, with its context as it was.`;
      return `${body.agent} is ${body.status === 'idle' ? 'resting' : body.status}.`;
    case 'brief_sent':
      return `${body.from} sends a brief of ${tokens(body.tokens)} to ${body.to}.`;
    case 'result_returned':
      return body.rawTokens !== undefined && body.rawTokens > body.tokens
        ? `${body.from} sums up ${tokens(body.rawTokens)} of work in ${tokens(body.tokens)} and returns that to ${body.to}.`
        : `${body.from} sends its result of ${tokens(body.tokens)} to ${body.to}.`;
    case 'message_sent':
      return `${body.from} sends a message of ${tokens(body.tokens)} to ${body.to}.`;
    case 'handoff':
      return body.from === undefined
        ? `${body.to} holds the baton, so it is in charge.`
        : `${body.from} hands the baton to ${body.to}, which is now in charge.`;
    case 'tool_call':
      return `${body.agent} uses the tool ${body.tool}.`;
    case 'context_changed':
      if (body.compacted) {
        const why = body.compacted === 'auto' ? 'by itself, as the context window filled up' : 'because it was asked to (/compact)';
        const sizes = body.measured !== undefined ? `, so ${body.agent} now holds ${tokens(body.measured)} instead of ${tokens(body.measured - body.delta)}` : '';
        return `Claude Code compacts ${body.agent}'s conversation ${why}: it sums up the history to free space${sizes}.`;
      }
      if (body.measured !== undefined) return `Claude Code reports that ${body.agent}'s context now holds ${tokens(body.measured)}: its instructions, its tools, what it has read and the conversation so far.`;
      return body.delta >= 0
        ? `${body.agent} reads ${tokens(body.delta)} into its own context window.`
        : `${body.agent} clears ${tokens(-body.delta)} from its context window.`;
    case 'memory_write':
      return `${body.agent} writes the note ${body.key} to shared memory.`;
    case 'memory_read':
      return `${body.agent} reads the note ${body.key} from shared memory.`;
    case 'conflict':
      return `${body.agents[0]} and ${body.agents[1]} both write the note ${body.key} at the same moment, and their writes collide.`;
    case 'failure':
      return `${body.agent} fails.`;
    case 'retry':
      return `${body.agent} is asked to try again. This is retry number ${body.attempt}.`;
    case 'harness_started':
      return 'The harness starts: the person calls it from the screen at the top, and its tools sit on the ring below.';
    case 'request_received':
      return `A request of ${tokens(body.tokens)} comes in from the screen to ${body.agent}.`;
    case 'answer_sent':
      return `${body.agent} answers on the screen with ${tokens(body.tokens)}.`;
    case 'agent_finished':
      return body.ok === false ? `${body.agent} stops with an error.` : `${body.agent} has finished.`;
  }
}
