/** How much of the window is covered by panels, in pixels. The scene is framed in what is left. */
export interface Covered {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const NOTHING_COVERED: Covered = { left: 0, right: 0, top: 0, bottom: 0 };

/** The size of the part of the window that no panel covers. */
export function freeArea(width: number, height: number, covered: Covered): { width: number; height: number } {
  return { width: Math.max(width - covered.left - covered.right, 1), height: Math.max(height - covered.top - covered.bottom, 1) };
}
