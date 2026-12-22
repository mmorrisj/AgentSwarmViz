import type { Step } from '../lessons/types';
import { look, timings } from '../theme';
import { easeInOut, progressAt } from './easing';
import type { SceneState } from './sceneState';
import { stepIndexAt } from './steps';

/** Nothing if the step hides this agent. Full strength if the step is about this agent, or about nothing in particular. Otherwise dimmed. */
function strengthIn(step: Step | undefined, agent: string): number {
  if (step?.hide?.includes(agent)) return 0;
  const highlight = step?.highlight ?? [];
  return highlight.length === 0 || highlight.includes(agent) ? 1 : look.dim;
}

/**
 * How strongly an agent shows at time `t`: 1 for full, down to look.dim when
 * the current step is about other agents, and 0 when it hides this one. Fades when the step changes.
 */
export function emphasisAt(steps: readonly Step[], t: number, agent: string): number {
  if (steps.length === 0) return 1;
  const index = stepIndexAt(steps, t);
  const now = strengthIn(steps[index], agent);
  const before = index === 0 ? now : strengthIn(steps[index - 1], agent);
  const p = easeInOut(progressAt(t, steps[index].at, timings.dimFade));
  // Once the fade is over, return the exact value rather than one with rounding noise.
  return p === 1 ? now : before + (now - before) * p;
}

/**
 * The scene without the agents a step has faded right out, and without anything that belongs to
 * them: their harness, links, packets, tools and name tags. What an agent spent still counts.
 */
export function withoutHidden(scene: SceneState, emphasis: (agent: string) => number): SceneState {
  const hidden = new Set(scene.agents.filter((a) => emphasis(a.id) === 0).map((a) => a.id));
  if (hidden.size === 0) return scene;
  const harnesses = scene.harnesses.filter((h) => !h.around.every((id) => hidden.has(id)));
  return {
    ...scene,
    agents: scene.agents.filter((a) => !hidden.has(a.id)),
    tethers: scene.tethers.filter((t) => !hidden.has(t.parent) && !hidden.has(t.child)),
    packets: scene.packets.filter((p) => !hidden.has(p.from) && !hidden.has(p.to)),
    baton: scene.baton && hidden.has(scene.baton.holder) ? null : scene.baton,
    toolCalls: scene.toolCalls.filter((c) => !hidden.has(c.agent)),
    turns: scene.turns.filter((t) => !hidden.has(t.agent)),
    grants: scene.grants.filter((g) => !hidden.has(g.agent)),
    harnesses,
  };
}
