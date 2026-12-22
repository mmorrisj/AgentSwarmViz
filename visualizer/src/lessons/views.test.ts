import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { agentRadius } from '../scene/agentSize';
import { look, sizes } from '../theme';
import { emphasisAt } from '../timeline/emphasis';
import { sceneAt } from '../timeline/sceneAt';
import { lessons } from './index';

/**
 * The shape of the free area between the panels. At the reference shape the camera shows least at the
 * sides: narrower areas widen the view to match it, and wider ones show more.
 */
const ASPECTS = [look.camera.referenceAspect, 2.4];

describe.each(lessons.map((l) => [l.id, l] as const))('the views of lesson %s', (_, lesson) => {
  it('keep every agent on screen clear of the panels, ring and all', () => {
    const cut: string[] = [];
    lesson.steps.forEach((step, i) => {
      // Just before the step ends, when the camera has arrived and every agent it adds is there.
      const t = (lesson.steps[i + 1]?.at ?? lesson.duration) - 0.05;
      const shown = sceneAt(lesson, t).agents.filter((a) => emphasisAt(lesson.steps, t, a.id) > 0);
      for (const aspect of ASPECTS) {
        const camera = new PerspectiveCamera(look.camera.fov, aspect, 0.1, 200);
        camera.position.set(...step.camera!.position);
        camera.lookAt(...step.camera!.target);
        camera.updateMatrixWorld();
        for (const { id, orchestrator, position: [x, y, z] } of shown) {
          const r = agentRadius(orchestrator) * sizes.ring.radiusFactor;
          const edges = [[-r, 0], [r, 0], [0, -r], [0, r]].map(([dx, dy]) => new Vector3(x + dx, y + dy, z).project(camera));
          if (edges.some((e) => Math.abs(e.x) > 1 || Math.abs(e.y) > 1)) cut.push(`${step.id}: ${id} at ${aspect}`);
        }
      }
    });
    expect(cut).toEqual([]);
  });
});
