import type { FormId } from '../timeline/forms';

/** What the legend says about each visual form: its name, and how to recognise it. */
/** In a run replayed at real speed, briefs, results and messages fire along their line instead of travelling. */
export const PULSE_TEXT: Partial<Record<FormId, { name: string; cue: string }>> = {
  brief: { name: 'Brief', cue: 'a white pulse along the line, ending in a document' },
  result: { name: 'Result', cue: 'a green pulse along the line, ending in a block' },
  message: { name: 'Message', cue: 'a pink pulse along an arc, ending in a round packet' },
};

export const FORM_TEXT: Record<FormId, { name: string; cue: string }> = {
  harness: { name: 'Harness', cue: 'rings over its agents, tools branching off the lower one; a ring pulses when it is used and a tool bursts when it is called; the dashed ring under them is the machine the tools act on' },
  agent: { name: 'Agent', cue: 'a glowing sphere' },
  working: { name: 'Working', cue: 'a slow swirl inside' },
  waiting: { name: 'Waiting', cue: 'a thin outline that pulses' },
  done: { name: 'Done', cue: 'a check mark' },
  error: { name: 'Error', cue: 'a jagged flicker and a warning sign' },
  context: { name: 'Context window', cue: 'a ring that fills clockwise' },
  delegation: { name: 'Delegation', cue: 'a line from caller to agent, or parent to subagent' },
  brief: { name: 'Brief', cue: 'a document of instructions' },
  result: { name: 'Result', cue: 'a block of finished work; bigger means more' },
  summarising: { name: 'Summarising', cue: 'a big block shrinking' },
  compaction: { name: 'Compaction', cue: 'the ring squeezes in and empties as the conversation is summed up' },
  message: { name: 'Message', cue: 'a round packet on an arc' },
  handoff: { name: 'Baton', cue: 'a halo on whoever is in charge' },
  tool: { name: 'Tool call', cue: 'a short beam to an angular shape' },
  skill: { name: 'Skill', cue: 'a card of instructions loaded from the shelf' },
  loop: { name: 'Agent loop', cue: 'one lap: think, act, see what happened' },
  access: { name: 'Allowed tools', cue: 'dashed links up to the tools one agent may use' },
  gate: { name: 'Gate', cue: 'a double ring where the harness checks every tool call; it lights to show what was decided' },
  asked: { name: 'Asked first', cue: 'a question mark: the call waits at the gate until a person answers' },
  refused: { name: 'Refused', cue: 'a no-entry sign: the call stops at the gate and a red block takes the reason back' },
  memory: { name: 'Shared memory', cue: 'a disc below the agents' },
  conflict: { name: 'Conflict', cue: 'two writes clash' },
  failure: { name: 'Failure', cue: 'it breaks into red pieces' },
  retry: { name: 'Retry', cue: 'the same path again, with a counter' },
  cost: { name: 'Cost', cue: 'the token meter in the corner' },
};
