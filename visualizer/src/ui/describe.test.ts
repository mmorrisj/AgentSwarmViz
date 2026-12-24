import { describe, expect, it } from 'vitest';
import { everyEvent } from '../lessons/everyEvent';
import { sceneAt } from '../timeline/sceneAt';
import { describeAgent, describeBaton, describeMemory, describePacket, describeToolCall } from './describe';

const scene = (t: number) => sceneAt(everyEvent, t);
const agent = (t: number, id: string) => scene(t).agents.find((a) => a.id === id)!;

describe('tooltips', () => {
  it('name an agent, its state and how full its context is', () => {
    expect(describeAgent(agent(5.2, 'w1'))).toEqual({
      title: 'worker-1',
      detail: 'Working. Context: 400 of 500 tokens (nearly full).',
    });
  });

  it('say when a context window has room, and when it has overflowed', () => {
    expect(describeAgent(agent(1.6, 'w1')).detail).toBe('Idle. Context: 0 of 500 tokens.');
    const over = { ...agent(5.2, 'w1'), contextUsed: 650, fill: 1.3 };
    expect(describeAgent(over).detail).toContain('650 of 500 tokens (overflowed)');
  });

  it('call the orchestrator what it is, and mention retries', () => {
    expect(describeAgent({ ...agent(5, 'orchestrator'), name: 'lead' }).title).toBe('lead (the orchestrator)');
    expect(describeAgent(agent(5, 'orchestrator')).title).toBe('orchestrator');
    expect(describeAgent(agent(15, 'w2')).detail).toContain('Retried 1 time.');
  });

  it('describe each kind of packet in plain words', () => {
    const names = (id: string) => everyEvent.layout.agents.find((a) => a.id === id)?.name ?? id;
    const packet = (t: number) => describePacket(scene(t).packets[0], names);
    expect(packet(2.8)).toEqual({ title: 'Brief', detail: 'From orchestrator to worker-1. 100 tokens.' });
    expect(packet(6.6).title).toBe('Result, being summarised');
    expect(packet(13.3)).toEqual({ title: 'Brief (retry 1)', detail: 'From orchestrator to worker-2. 60 tokens.' });
    expect(packet(15.2)).toEqual({ title: 'Memory write', detail: 'From worker-2 to shared memory.' });
    expect(packet(16.6)).toEqual({ title: 'Memory read', detail: 'From shared memory to orchestrator. 20 tokens.' });
    expect(packet(21.7)).toEqual({ title: 'Message between peers', detail: 'From peer-a to peer-b. 30 tokens.' });
  });

  it('describe shared memory, the baton and a tool call', () => {
    expect(describeMemory(scene(15).memory).detail).toBe('Nothing stored yet.');
    expect(describeMemory(scene(19).memory).detail).toBe('1 thing stored. 1 was damaged by a conflict.');
    expect(describeBaton('peer-a')).toEqual({ title: 'Baton', detail: 'peer-a is in charge now.' });
    expect(describeToolCall('worker-1', 'search')).toEqual({ title: 'Tool call', detail: 'worker-1 is using the tool "search".' });
    expect(describeToolCall('main agent', 'delete folder', 'refused').detail).toContain('never runs');
    expect(describeToolCall('main agent', 'delete folder', 'asked').detail).toContain('only if the person says yes');
  });
});
