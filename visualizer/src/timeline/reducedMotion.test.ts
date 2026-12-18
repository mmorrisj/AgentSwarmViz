import { describe, expect, it } from 'vitest';
import { sizes } from '../theme';
import { lessons } from '../lessons';
import { sceneAt } from './sceneAt';
import { calmPose, calmScene, wantsReducedMotion } from './reducedMotion';

describe('wantsReducedMotion', () => {
  it('follows the system setting unless the address says otherwise', () => {
    expect(wantsReducedMotion('', false)).toBe(false);
    expect(wantsReducedMotion('', true)).toBe(true);
    expect(wantsReducedMotion('?motion=reduce', false)).toBe(true);
    expect(wantsReducedMotion('?lesson=2&motion=full', true)).toBe(false);
  });
});

describe('calmScene', () => {
  it('never shows a packet, baton or agent part of the way through a move', () => {
    for (const lesson of lessons) {
      for (let t = 0; t <= lesson.duration; t += 0.25) {
        const calm = calmScene(sceneAt(lesson, t));
        for (const p of calm.packets) {
          expect([0, 1]).toContain(p.progress);
          expect(p.fade).toBeGreaterThanOrEqual(0);
          expect(p.fade).toBeLessThanOrEqual(1);
        }
        if (calm.baton) expect(calm.baton.progress).toBe(1);
        for (const a of calm.agents) expect(a.appear).toBe(1);
        for (const e of calm.effects) expect(e.calm).toBe(true);
      }
    }
  });

  it('fades a packet out where it starts and in where it ends', () => {
    const packet = (progress: number) => ({ id: 'p', kind: 'brief' as const, from: 'a', to: 'b', progress, tokens: 5, summarising: false, retry: 0 });
    const scene = sceneAt(lessons[0], 0);
    const at = (progress: number) => calmScene({ ...scene, packets: [packet(progress)] }).packets[0];
    expect(at(0)).toMatchObject({ progress: 0, fade: 1 });
    expect(at(0.25)).toMatchObject({ progress: 0, fade: 0.5 });
    expect(at(0.75)).toMatchObject({ progress: 1, fade: 0.5 });
    expect(at(1)).toMatchObject({ progress: 1, fade: 1 });
  });

  it('changes nothing that carries meaning: who exists, what they hold, what it cost', () => {
    const lesson = lessons[3];
    for (const t of [0, lesson.duration / 2, lesson.duration]) {
      const scene = sceneAt(lesson, t);
      const calm = calmScene(scene);
      expect(calm.tokens).toEqual(scene.tokens);
      expect(calm.memory).toEqual(scene.memory);
      expect(calm.agents.map(({ appear: _, ...a }) => a)).toEqual(scene.agents.map(({ appear: _, ...a }) => a));
      expect(calm.packets.map((p) => [p.id, p.kind, p.from, p.to, p.tokens])).toEqual(scene.packets.map((p) => [p.id, p.kind, p.from, p.to, p.tokens]));
    }
  });
});

describe('calmPose', () => {
  it('is one fixed view that has every agent of the lesson in front of it', () => {
    for (const lesson of lessons) {
      const pose = calmPose(lesson.layout);
      expect(calmPose(lesson.layout)).toEqual(pose);
      const xs = lesson.layout.agents.map((a) => a.position[0]);
      if (lesson.layout.harnesses) {
        // A stacked harness and its caller are framed too, so the view is centred on all of it, not on the agents alone.
        expect(pose.target[0]).toBeGreaterThanOrEqual(Math.min(...xs) - sizes.caller.gap - sizes.harness.pad * 2);
        expect(pose.target[0]).toBeLessThanOrEqual(Math.max(...xs));
        expect(pose.target[1]).toBeGreaterThan(calmPose({ agents: lesson.layout.agents }).target[1]);
      } else {
        expect(pose.target[0]).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2, 2);
      }
      for (const a of lesson.layout.agents) expect(pose.position[2]).toBeGreaterThan(a.position[2]);
    }
  });
});
