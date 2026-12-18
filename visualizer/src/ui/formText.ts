import type { FormId } from '../timeline/forms';

/** What the legend says about each visual form: its name, and how to recognise it. */
export const FORM_TEXT: Record<FormId, { name: string; cue: string }> = {
  harness: { name: 'Harness', cue: 'a frame round the agents a program runs' },
  agent: { name: 'Agent', cue: 'a glowing sphere' },
  working: { name: 'Working', cue: 'a slow swirl inside' },
  waiting: { name: 'Waiting', cue: 'a thin outline that pulses' },
  done: { name: 'Done', cue: 'a check mark' },
  error: { name: 'Error', cue: 'a jagged flicker and a warning sign' },
  context: { name: 'Context window', cue: 'a ring that fills clockwise' },
  delegation: { name: 'Delegation', cue: 'a line from parent to subagent' },
  brief: { name: 'Brief', cue: 'a document sent to a subagent' },
  result: { name: 'Result', cue: 'a block sent back; bigger means more' },
  summarising: { name: 'Summarising', cue: 'a big block shrinking' },
  message: { name: 'Message', cue: 'a round packet on an arc' },
  handoff: { name: 'Baton', cue: 'a halo on whoever is in charge' },
  tool: { name: 'Tool call', cue: 'a short beam to an angular shape' },
  memory: { name: 'Shared memory', cue: 'a disc below the agents' },
  conflict: { name: 'Conflict', cue: 'two writes clash' },
  failure: { name: 'Failure', cue: 'the packet shatters' },
  retry: { name: 'Retry', cue: 'the same path again, with a counter' },
  cost: { name: 'Cost', cue: 'the token meter in the corner' },
};
