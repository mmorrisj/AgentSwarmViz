import type { LessonScript } from '../lessons/types';
import { sizes } from '../theme';

export interface Thumbnail {
  dots: { id: string; x: number; y: number; r: number; orchestrator: boolean }[];
  /** One line from each parent to each subagent it starts. */
  lines: { x1: number; y1: number; x2: number; y2: number }[];
  /** True if the lesson uses shared memory. */
  memory: boolean;
}

/**
 * A small flat map of a lesson, drawn from the lesson's own layout: where its
 * agents stand, which is the orchestrator, and who starts whom. Because
 * position carries meaning in every lesson, each map looks different, and it
 * can never fall out of date with the lesson it stands for.
 */
export function thumbnailOf(script: LessonScript, box: { width: number; height: number }): Thumbnail {
  const { agent, orchestrator, pad, maxScale } = sizes.thumbnail;
  const agents = script.layout.agents;
  const xs = agents.map((a) => a.position[0]);
  const zs = agents.map((a) => a.position[2]);
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const midZ = (Math.min(...zs) + Math.max(...zs)) / 2;
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanZ = Math.max(...zs) - Math.min(...zs);

  // Leave room for the largest dot at every edge, then fit the layout inside what is left.
  const room = pad + orchestrator;
  const fit = (span: number, size: number) => (span === 0 ? Infinity : (size - 2 * room) / span);
  const scale = Math.min(fit(spanX, box.width), fit(spanZ, box.height), maxScale);

  const dots = agents.map((a) => ({
    id: a.id,
    x: box.width / 2 + (a.position[0] - midX) * scale,
    // Further back in the scene is higher on the map, as it is on screen.
    y: box.height / 2 + (a.position[2] - midZ) * scale,
    r: a.orchestrator ? orchestrator : agent,
    orchestrator: a.orchestrator === true,
  }));

  const at = (id: string) => dots.find((d) => d.id === id);
  const lines = script.events.flatMap((e) => {
    if (e.type !== 'agent_spawned' || e.parent === undefined) return [];
    const parent = at(e.parent);
    const child = at(e.agent);
    return parent && child ? [{ x1: parent.x, y1: parent.y, x2: child.x, y2: child.y }] : [];
  });

  const memory =
    script.layout.memory === true || script.events.some((e) => e.type === 'memory_write' || e.type === 'memory_read' || e.type === 'conflict');
  return { dots, lines, memory };
}
