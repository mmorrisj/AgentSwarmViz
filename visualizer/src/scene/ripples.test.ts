import { describe, expect, it } from 'vitest';
import { lessons } from '../lessons/index';
import { calmScene } from '../timeline/reducedMotion';
import { sceneAt } from '../timeline/sceneAt';
import { shapes, sizes } from '../theme';
import { shelfToolFor } from './harnessFrame';
import { ripplesAt } from './ripples';

const intro = lessons.find((l) => l.id === 'orchestrators-and-subagents')!;
const at = (t: number) => sceneAt(intro, t);

describe('a harness ring is hit', () => {
  it('ripples the tool ring as a call reaches its tool, and only then', () => {
    // main calls read file at 14 s for 3.2 s: the call reaches the tool at shapes.toolRound.up of the way.
    const reach = 14 + 3.2 * shapes.toolRound.up;
    expect(ripplesAt(at(reach - 0.1), intro.layout)).toEqual([]);
    const hit = ripplesAt(at(reach + 0.2), intro.layout);
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ harness: 'assistant', y: sizes.harness.tools });
    expect(hit[0].u).toBeGreaterThan(0);
    expect(ripplesAt(at(reach + 3.2 * shapes.ripple.share + 0.05), intro.layout)).toEqual([]);
  });

  it('bursts the tool that was hit, where it stands, and only for a tool', () => {
    const reach = 14 + 3.2 * shapes.toolRound.up;
    const [hit] = ripplesAt(at(reach + 0.2), intro.layout);
    expect(hit.at).toEqual(shelfToolFor(intro.layout, 'main', 'read file'));
    const passing = Array.from({ length: 40 }, (_, i) => 3.5 + i * 0.06).flatMap((t) => ripplesAt(at(t), intro.layout)).filter((r) => r.y === sizes.harness.slab);
    expect(passing.every((r) => r.at === undefined)).toBe(true);
  });

  it('ripples the harness ring as a request passes the screen', () => {
    const during = Array.from({ length: 40 }, (_, i) => 3.5 + i * 0.06).flatMap((t) => ripplesAt(at(t), intro.layout));
    expect(during.some((r) => r.y === sizes.harness.slab)).toBe(true);
  });

  it('does not ripple in reduced motion', () => {
    const reach = 14 + 3.2 * shapes.toolRound.up;
    expect(ripplesAt(calmScene(at(reach + 0.2)), intro.layout)).toEqual([]);
  });
});
