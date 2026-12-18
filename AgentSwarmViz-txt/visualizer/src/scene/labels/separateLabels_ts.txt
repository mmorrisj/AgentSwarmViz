import { sizes } from '../../theme';

/** A label's rectangle on screen, in pixels, measured from the top-left corner. */
export interface LabelBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** A fixed label never moves (apart from staying on screen); others move around it. */
  fixed?: boolean;
}

export interface Bounds {
  width: number;
  height: number;
}

function overlap(a: LabelBox, b: LabelBox, gap: number): { dx: number; dy: number } | null {
  const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + gap;
  const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + gap;
  return dx > 0 && dy > 0 ? { dx, dy } : null;
}

function clampInto(box: LabelBox, bounds: Bounds, margin: number): void {
  box.x = Math.min(Math.max(box.x, margin), Math.max(margin, bounds.width - box.w - margin));
  box.y = Math.min(Math.max(box.y, margin), Math.max(margin, bounds.height - box.h - margin));
}

/**
 * Nudges overlapping labels apart and keeps them on screen.
 *
 * Pure and deterministic: the same boxes always give the same result, so
 * labels do not jitter from frame to frame. Each overlapping pair is pushed
 * apart along whichever direction needs the smaller move.
 */
export function separateLabels(
  boxes: readonly LabelBox[],
  bounds: Bounds,
  { gap = sizes.label.gap, margin = sizes.label.margin, maxPasses = sizes.label.maxPasses } = {},
): LabelBox[] {
  const out = boxes.map((b) => ({ ...b }));
  out.forEach((b) => clampInto(b, bounds, margin));

  for (let pass = 0; pass < maxPasses; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const hit = overlap(a, b, gap);
        if (!hit || (a.fixed && b.fixed)) continue;
        moved = true;
        // Share the move equally, unless one of the two is fixed.
        const shareA = a.fixed ? 0 : b.fixed ? 1 : 0.5;
        const shareB = 1 - shareA;
        if (hit.dy <= hit.dx) {
          // Ties go to the earlier box moving up, so the result is stable.
          const sign = a.y + a.h / 2 <= b.y + b.h / 2 ? 1 : -1;
          a.y -= sign * hit.dy * shareA;
          b.y += sign * hit.dy * shareB;
        } else {
          const sign = a.x + a.w / 2 <= b.x + b.w / 2 ? 1 : -1;
          a.x -= sign * hit.dx * shareA;
          b.x += sign * hit.dx * shareB;
        }
        clampInto(a, bounds, margin);
        clampInto(b, bounds, margin);
      }
    }
    if (!moved) break;
  }
  return out;
}

/** True if any two boxes overlap. Used by tests and the development overlay check. */
export function anyOverlap(boxes: readonly LabelBox[]): boolean {
  return boxes.some((a, i) => boxes.slice(i + 1).some((b) => overlap(a, b, 0) !== null));
}
