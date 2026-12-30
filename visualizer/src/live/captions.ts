import type { EventBody } from './runEvents';

const tokens = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'token' : 'tokens'}`;

/** What each kind of API error means, in plain words. The names are Claude Code's own. */
const API_ERRORS: Record<string, string> = {
  rate_limit: 'a usage or rate limit was reached',
  authentication_failed: 'Claude Code could not sign in',
  oauth_org_not_allowed: 'this sign-in is not allowed for the organization',
  account_on_hold: 'the account is on hold',
  billing_error: 'there is a problem with billing',
  invalid_request: 'the model service did not accept the request',
  model_not_found: 'the chosen model was not found',
  server_error: 'the model service had an error or was overloaded',
  max_output_tokens: 'the reply reached its length limit',
  cloud_credential_error: 'the cloud sign-in did not work',
};

/** What a web page's error status means, in plain words. */
function pageError(status: number): string {
  if (status === 404 || status === 410) return 'the page was not found';
  if (status === 401 || status === 403) return 'the site refused access';
  if (status === 429) return 'the site is getting too many requests';
  return status >= 500 ? 'the site had a problem of its own' : 'the site answered with an error';
}

/**
 * One plain sentence saying what an event of a run was. Shown as the caption while it plays.
 * With a gate (`gated`), a call is recorded before it is checked and may still be refused, so it is only
 * asked for unless the run says that it was allowed. The caption then stays true when a refusal arrives.
 */
export function captionFor(body: EventBody, orchestrator = false, gated = false): string {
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
      if (body.gate === 'allowed') return `The gate allows this call, so ${body.agent} uses the tool ${body.tool}.`;
      return gated ? `${body.agent} asks to use the tool ${body.tool}.` : `${body.agent} uses the tool ${body.tool}.`;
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
    case 'tool_failed':
      if (body.why === 'denied') return `${body.agent} is not allowed to use ${body.tool} this time, so the call does not run.`;
      if (body.why === 'interrupted') return `${body.tool} is interrupted before it finishes its work for ${body.agent}.`;
      return `${body.tool} fails for ${body.agent}${body.code === undefined ? '' : ` with exit code ${body.code}`}${body.http === undefined ? '' : `: ${pageError(body.http)} (${body.http})`}. ${body.agent} sees the error and decides what to do next.`;
    case 'failure':
      if (body.error !== undefined) {
        const why = Object.hasOwn(API_ERRORS, body.error) ? API_ERRORS[body.error] : 'something went wrong that Claude Code could not name';
        return `${body.agent}'s turn ends early: ${why}.`;
      }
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
