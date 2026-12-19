/**
 * Reduced motion: for learners whose system asks for less movement. Things
 * fade from place to place instead of travelling, and the camera stays still.
 * Both are pure changes to what is drawn, so nothing a lesson teaches is lost.
 */
import type { Layout, Vec3 } from '../lessons/types';
import { STACK_LIFT, view } from '../lessons/views';
import { frameAgents } from '../live/layout';
import { harnessFrame } from '../scene/harnessFrame';
import type { CameraPose } from './camera';
import type { SceneState } from './sceneState';

/** `?motion=reduce` or `?motion=full` in the address wins; otherwise the system setting decides. */
export function wantsReducedMotion(query: string, systemPrefers: boolean): boolean {
  const asked = new URLSearchParams(query).get('motion');
  if (asked === 'reduce') return true;
  if (asked === 'full') return false;
  return systemPrefers;
}

/**
 * The same scene with every move taken out. A packet shows at its start,
 * fading out, for the first half of its journey and at its end, fading in,
 * for the second half. The baton and new agents are simply in place.
 */
export function calmScene(scene: SceneState): SceneState {
  return {
    ...scene,
    // The ring still drains to its new size after a compaction, without squeezing.
    agents: scene.agents.map((a) => (a.appear === 1 && !a.squeeze ? a : { ...a, appear: 1, squeeze: 0 })),
    packets: scene.packets.map((p) => ({ ...p, progress: p.progress < 0.5 ? 0 : 1, fade: Math.abs(1 - 2 * p.progress) })),
    baton: scene.baton && { ...scene.baton, progress: 1 },
    effects: scene.effects.map((e) => ({ ...e, calm: true })),
    turns: scene.turns.map((turn) => ({ ...turn, calm: true })),
    toolCalls: scene.toolCalls.map((call) => ({ ...call, calm: true })),
    // Text appears whole rather than being typed or streamed.
    harnesses: scene.harnesses.map((h) => ({ ...h, screen: h.screen.map((line) => ({ ...line, shown: line.text.length })) })),
  };
}

/** One still view with every agent of the layout in it, and every harness frame, at the angle the lessons use. */
export function calmPose(layout: Layout): CameraPose {
  // A harness's corners are framed as if agents stood there, so its shelf, ports and name stay in view.
  const corners = (layout.harnesses ?? []).flatMap((h) => {
    const frame = harnessFrame(layout, h);
    if (!frame) return [];
    const points = [frame.min, frame.max];
    return points.map(([x, z], i) => ({ id: `${h.id}-${i}`, name: '', position: [x, 0, z] as Vec3, contextBudget: 0 }));
  });
  // A stacked harness is tall, so the view looks higher, at the same angle.
  const lift = corners.length > 0 ? STACK_LIFT : 0;
  return frameAgents([...layout.agents, ...corners], (x, z, distance) => view(x, z, distance, lift));
}
