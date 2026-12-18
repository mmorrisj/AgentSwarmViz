import { describe, expect, it } from 'vitest';
import { lessons } from '../lessons/index';
import { thumbnailOf } from './thumbnail';

const BOX = { width: 160, height: 100 };

describe('lesson thumbnails', () => {
  it('draws one dot per agent and one line per subagent, all inside the box', () => {
    for (const lesson of lessons) {
      const thumb = thumbnailOf(lesson, BOX);
      const children = lesson.events.filter((e) => e.type === 'agent_spawned' && e.parent !== undefined);
      expect(thumb.dots, lesson.id).toHaveLength(lesson.layout.agents.length);
      expect(thumb.lines, lesson.id).toHaveLength(children.length);
      for (const d of thumb.dots) {
        expect(d.x - d.r, lesson.id).toBeGreaterThanOrEqual(0);
        expect(d.x + d.r, lesson.id).toBeLessThanOrEqual(BOX.width);
        expect(d.y - d.r, lesson.id).toBeGreaterThanOrEqual(0);
        expect(d.y + d.r, lesson.id).toBeLessThanOrEqual(BOX.height);
      }
    }
  });

  it('keeps the layout the lesson uses: left stays left, back stays above front', () => {
    const lesson = lessons.find((l) => l.id === 'why-subagents')!;
    const thumb = thumbnailOf(lesson, BOX);
    const at = (id: string) => thumb.dots.find((d) => d.id === id)!;
    expect(at('solo').x).toBeLessThan(at('lead').x);
    expect(at('lead').y).toBeLessThan(at('r2').y);
  });

  it('draws the orchestrator larger, and no dot larger when there is none', () => {
    const fan = thumbnailOf(lessons.find((l) => l.id === 'fan-out-fan-in')!, BOX);
    expect(fan.dots.find((d) => d.id === 'lead')!.r).toBeGreaterThan(fan.dots.find((d) => d.id === 'w1')!.r);
    const swarm = thumbnailOf(lessons.find((l) => l.id === 'peer-swarms')!, BOX);
    expect(new Set(swarm.dots.map((d) => d.r)).size).toBe(1);
  });

  it('shows the memory disc only for a lesson that uses shared memory', () => {
    expect(thumbnailOf(lessons.find((l) => l.id === 'shared-memory')!, BOX).memory).toBe(true);
    expect(thumbnailOf(lessons.find((l) => l.id === 'the-brief')!, BOX).memory).toBe(false);
  });

  it('centres a lesson with a single row of agents', () => {
    const swarm = thumbnailOf(lessons.find((l) => l.id === 'peer-swarms')!, BOX);
    for (const d of swarm.dots) expect(d.y).toBeCloseTo(BOX.height / 2);
  });
});
