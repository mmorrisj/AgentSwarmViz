import { useFrame } from '@react-three/fiber';
import { useMemo, type RefObject } from 'react';
import { Vector3, type PerspectiveCamera } from 'three';
import { look, sizes } from '../../theme';
import { separateLabels, type LabelBox } from './separateLabels';
import type { LabelObstacle, SceneLabel } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

function setAttr(el: Element, name: string, value: number) {
  const text = value.toFixed(1);
  if (el.getAttribute(name) !== text) el.setAttribute(name, text);
}

/**
 * Lives inside the 3D canvas. Each frame it works out where every label's
 * anchor is on screen, separates overlapping labels, and moves the HTML
 * elements that LabelOverlay created. Holds no content of its own.
 */
interface LabelProjectorProps {
  labels: readonly SceneLabel[];
  obstacles?: readonly LabelObstacle[];
  overlay: RefObject<HTMLDivElement | null>;
}

export function LabelProjector({ labels, obstacles = [], overlay }: LabelProjectorProps) {
  const point = useMemo(() => new Vector3(), []);
  const edge = useMemo(() => new Vector3(), []);

  useFrame(({ camera, size }) => {
    const root = overlay.current;
    if (!root) return;
    // Offsets were authored at the reference window height and view angle; scale them to match now.
    const halfAngle = (deg: number) => Math.tan((deg * Math.PI) / 360);
    const zoom = halfAngle(look.camera.fov) / halfAngle((camera as PerspectiveCamera).fov);
    const scale = (size.height / sizes.label.referenceHeight) * zoom;
    const boxes: LabelBox[] = [];
    const anchors = new Map<string, { x: number; y: number; el: HTMLElement }>();

    for (const label of labels) {
      const el = root.querySelector<HTMLElement>(`[data-label="${label.id}"]`);
      if (!el) continue;
      point.set(...label.anchor).project(camera);
      const inView = point.z > -1 && point.z < 1;
      el.style.visibility = inView ? 'visible' : 'hidden';
      root.querySelector<SVGGElement>(`[data-leader="${label.id}"]`)?.setAttribute('visibility', inView ? 'visible' : 'hidden');
      if (!inView) continue;

      const ax = ((point.x + 1) / 2) * size.width;
      const ay = ((1 - point.y) / 2) * size.height;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      anchors.set(label.id, { x: ax, y: ay, el });
      // Name tags and harness names hang just below their anchor and never move aside.
      if (label.kind === 'name' || label.kind === 'frame') {
        boxes.push({ id: label.id, x: ax - w / 2, y: ay + sizes.label.nameGap, w, h, fixed: true });
      } else if (label.kind === 'badge' || label.kind === 'screen') {
        boxes.push({ id: label.id, x: ax - w / 2, y: ay - h / 2, w, h, fixed: true });
      } else {
        const [dx, dy] = label.offset ?? [0, 0];
        boxes.push({ id: label.id, x: ax + dx * scale - w / 2, y: ay + dy * scale - h / 2, w, h });
      }
    }

    // Obstacles become fixed boxes, so notes are pushed off agents as well as off each other.
    for (const o of obstacles) {
      point.set(...o.centre).project(camera);
      if (point.z <= -1 || point.z >= 1) continue;
      // Measure the radius on screen by projecting a point one radius to the camera's right.
      edge.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(o.radius).add(point.clone().unproject(camera)).project(camera);
      const cx = ((point.x + 1) / 2) * size.width;
      const cy = ((1 - point.y) / 2) * size.height;
      const r = Math.abs(((edge.x + 1) / 2) * size.width - cx);
      boxes.push({ id: `obstacle-${o.id}`, x: cx - r, y: cy - r, w: r * 2, h: r * 2, fixed: true });
    }

    // Panels (title, token meter) are fixed too, so notes never slide underneath them.
    const origin = root.getBoundingClientRect();
    const panels: LabelBox[] = [];
    root.parentElement?.querySelectorAll('.panel').forEach((panel, i) => {
      const r = panel.getBoundingClientRect();
      panels.push({ id: `panel-${i}`, x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height, fixed: true });
    });
    boxes.push(...panels);

    for (const box of separateLabels(boxes, size)) {
      const anchor = anchors.get(box.id);
      if (!anchor) continue;
      const transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
      if (anchor.el.style.transform !== transform) anchor.el.style.transform = transform;
      // A label that cannot move aside is hidden while a panel covers it, rather than showing through.
      const covered = panels.some((p) => box.x < p.x + p.w && box.x + box.w > p.x && box.y < p.y + p.h && box.y + box.h > p.y);
      const visibility = covered ? 'hidden' : 'visible';
      if (anchor.el.style.visibility !== visibility) anchor.el.style.visibility = visibility;
      root.querySelector<SVGGElement>(`[data-leader="${box.id}"]`)?.setAttribute('visibility', visibility);

      const leader = root.querySelector<SVGGElement>(`[data-leader="${box.id}"]`);
      const line = leader?.querySelector('line');
      const dot = leader?.querySelector('circle');
      if (!line || !dot) continue;
      // The leader runs from the anchor to the nearest point on the label's edge.
      setAttr(line, 'x1', anchor.x);
      setAttr(line, 'y1', anchor.y);
      setAttr(line, 'x2', clamp(anchor.x, box.x, box.x + box.w));
      setAttr(line, 'y2', clamp(anchor.y, box.y, box.y + box.h));
      setAttr(dot, 'cx', anchor.x);
      setAttr(dot, 'cy', anchor.y);
    }
  });

  return null;
}
