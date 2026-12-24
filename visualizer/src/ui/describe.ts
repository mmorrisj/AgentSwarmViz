/** Plain-language tooltip text for anything in the scene. Pure, so the wording can be tested. */
import { ringLevel } from '../scene/ringLevel';
import type { GateOutcome } from '../lessons/types';
import { MEMORY } from '../timeline/sceneAt';
import type { AgentView, MemoryView, PacketView } from '../timeline/sceneState';

export interface Description {
  title: string;
  detail: string;
}

const STATUS = { idle: 'Idle', working: 'Working', waiting: 'Waiting', done: 'Done', error: 'Error' } as const;
const LEVEL = { ok: '', nearlyFull: ' (nearly full)', overflow: ' (overflowed)' } as const;
const tokens = (n: number) => `${Math.round(n)} tokens`;
const times = (n: number) => (n === 1 ? '1 time' : `${n} times`);

export function describeAgent(a: AgentView): Description {
  const context = `Context: ${Math.round(a.contextUsed)} of ${tokens(a.contextBudget)}${LEVEL[ringLevel(a.fill)]}.`;
  const retried = a.retries > 0 ? ` Retried ${times(a.retries)}.` : '';
  return {
    // No need to say it twice when the orchestrator is simply named "orchestrator".
    title: a.orchestrator && a.name !== 'orchestrator' ? `${a.name} (the orchestrator)` : a.name,
    detail: `${STATUS[a.status]}. ${context}${retried}`,
  };
}

/** `nameOf` turns an agent id into the name shown on screen. */
export function describePacket(p: PacketView, nameOf: (id: string) => string): Description {
  const end = (id: string) => (id === MEMORY ? 'shared memory' : nameOf(id));
  const titles = {
    brief: p.retry > 0 ? `Brief (retry ${p.retry})` : 'Brief',
    result: p.summarising ? 'Result, being summarised' : 'Result',
    message: 'Message between peers',
    memory_write: 'Memory write',
    memory_read: 'Memory read',
    skill: 'Skill',
  };
  const amount = p.tokens > 0 ? ` ${tokens(p.tokens)}.` : '';
  return { title: titles[p.kind], detail: `From ${end(p.from)} to ${end(p.to)}.${amount}` };
}

export function describeMemory(memory: MemoryView): Description {
  const count = memory.entries.length;
  if (count === 0) return { title: 'Shared memory', detail: 'Nothing stored yet.' };
  const damaged = memory.entries.filter((e) => e.conflicted).length;
  const stored = count === 1 ? '1 thing stored.' : `${count} things stored.`;
  const harm = damaged === 0 ? '' : damaged === 1 ? ' 1 was damaged by a conflict.' : ` ${damaged} were damaged by a conflict.`;
  return { title: 'Shared memory', detail: stored + harm };
}

export const describeHarness = (label: string): Description => ({
  title: 'Harness',
  detail: `The program that runs these agents: ${label}.`,
});

export const describeBaton = (holder: string): Description => ({ title: 'Baton', detail: `${holder} is in charge now.` });

export const describeToolCall = (agent: string, tool: string, gate?: GateOutcome): Description =>
  gate === 'refused'
    ? { title: 'Tool call, refused', detail: `${agent} asked to use the tool "${tool}". The gate refused, so it never runs.` }
    : gate === 'held'
    ? { title: 'Tool call, at the gate', detail: `${agent} asked to use the tool "${tool}". The harness checks the call before it runs.` }
    : gate === 'asked'
    ? { title: 'Tool call, asked first', detail: `${agent} asked to use the tool "${tool}". It runs only if the person says yes.` }
    : { title: 'Tool call', detail: `${agent} is using the tool "${tool}".` };

export const describeGate = (label: string): Description => ({
  title: 'Gate',
  detail: `The harness checks every tool call here before it runs: ${label}.`,
});

export const describeTether = (parent: string, child: string): Description => ({
  title: 'Delegation',
  detail: `${parent} started ${child} and can send it briefs.`,
});

export const describeEffect = (kind: 'failure' | 'tool_failed' | 'conflict'): Description =>
  kind === 'tool_failed'
    ? { title: 'Tool failed', detail: 'The call did not work, or was not allowed. The agent is told, and carries on.' }
    : kind === 'failure'
    ? { title: 'Failure', detail: 'The result broke before it arrived.' }
    : { title: 'Conflict', detail: 'Two agents wrote to the same place at the same time.' };
