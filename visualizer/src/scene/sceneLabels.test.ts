import { describe, expect, it } from 'vitest';
import { everyEvent } from '../lessons/everyEvent';
import { sceneAt } from '../timeline/sceneAt';
import { scriptFromRun } from '../live/runScript';
import { packetPosition, sceneLabels, toolTag } from './sceneLabels';

const labelsAt = (t: number) => sceneLabels(sceneAt(everyEvent, t), everyEvent.layout);

describe('sceneLabels', () => {
  it('gives every visible agent a name tag', () => {
    const names = labelsAt(2).filter((l) => l.kind === 'name').map((l) => l.text);
    expect(names).toEqual(['orchestrator', 'worker-1', 'worker-2']);
  });

  it('shows no retry counter until something is retried', () => {
    expect(labelsAt(11.5).filter((l) => l.kind === 'badge')).toEqual([]);
  });

  it('puts the retry counter on the replayed brief while it travels', () => {
    const scene = sceneAt(everyEvent, 13.3);
    const [badge, ...rest] = sceneLabels(scene, everyEvent.layout).filter((l) => l.kind === 'badge');
    expect(rest).toEqual([]);
    expect(badge.text).toBe('1');
    const packet = packetPosition(scene.packets[0], scene, everyEvent.layout);
    expect(badge.anchor[0]).toBeCloseTo(packet[0], 6);
    expect(badge.anchor[2]).toBeCloseTo(packet[2], 6);
  });

  it('leaves the counter on the agent once the brief has landed', () => {
    const [badge] = labelsAt(20).filter((l) => l.kind === 'badge');
    expect(badge.text).toBe('1');
    const w2 = everyEvent.layout.agents.find((a) => a.id === 'w2')!;
    expect(Math.abs(badge.anchor[0] - w2.position[0])).toBeLessThan(1.5);
  });
});

describe('packetPosition', () => {
  it('moves a brief from its sender towards its receiver', () => {
    const early = sceneAt(everyEvent, 2.2);
    const late = sceneAt(everyEvent, 3.4);
    const w1 = everyEvent.layout.agents.find((a) => a.id === 'w1')!.position;
    const gap = (s: typeof early) => {
      const p = packetPosition(s.packets[0], s, everyEvent.layout);
      return Math.hypot(p[0] - w1[0], p[2] - w1[2]);
    };
    expect(gap(late)).toBeLessThan(gap(early));
  });

  it('lifts a message between peers onto an arc', () => {
    const s = sceneAt(everyEvent, 21.7);
    expect(packetPosition(s.packets[0], s, everyEvent.layout)[1]).toBeGreaterThan(0.5);
  });

  it('sends a memory write down to the disc', () => {
    const s = sceneAt(everyEvent, 15.5);
    expect(packetPosition(s.packets[0], s, everyEvent.layout)[1]).toBeLessThan(-1);
  });
});

describe('a tool that is not on the ring', () => {
  it('is shown by a short name: a connector tool as its tool and server', () => {
    expect(toolTag('WebSearch')).toBe('WebSearch');
    expect(toolTag('mcp__gmail__search')).toBe('search (gmail)');
    expect(toolTag('mcp__claude_ai_Google_Drive__read_file_content')).toBe('read_file_content…');
  });

  it('is named beside the agent while it is used, and a tool on the ring is not named again', () => {
    const run = scriptFromRun(
      [
        { ts: 0, body: { type: 'harness_started', harness: 'claude' }, harness: { label: 'Claude Code', caller: 'you', tools: ['Read'] } },
        { ts: 0, body: { type: 'agent_spawned', agent: 'main' }, orchestrator: true },
        { ts: 1, body: { type: 'tool_call', agent: 'main', tool: 'Read' } },
        { ts: 2, body: { type: 'tool_call', agent: 'main', tool: 'WebSearch' } },
      ],
      'real',
    );
    const tags = (t: number) => sceneLabels(sceneAt(run, t), run.layout).filter((l) => l.id.startsWith('tool-')).map((l) => l.text);
    const at = (n: number) => run.events[n].t + 0.1;
    expect(tags(at(2))).toEqual([]);
    expect(tags(at(3))).toEqual(['WebSearch']);
  });
});
