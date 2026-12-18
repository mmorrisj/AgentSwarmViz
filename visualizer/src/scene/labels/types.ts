import type { Vec3 } from '../geometry';

/**
 * A piece of text pinned to a point in the scene.
 * - name: an agent's name tag. Part of the visual language; never moves.
 * - badge: a small counter, such as the retry count.
 * - frame: the name of a harness or one of its ports, on the frame. Never moves.
 * - shelf: the name of a tool or skill on a harness's shelf. Moves aside like a note, with a leader line.
 * - screen: what a harness's caller sees: the conversation so far, on the slab. Never moves.
 * - note: an explanation with a leader line. Notes move aside to avoid overlaps.
 */
/** Something in the scene that notes must not cover, such as an agent and its ring. */
export interface LabelObstacle {
  id: string;
  centre: Vec3;
  radius: number;
}

export interface SceneLabel {
  id: string;
  kind: 'name' | 'badge' | 'note' | 'frame' | 'shelf' | 'screen';
  /** Screen only: the conversation, each line with who wrote it and how much of it has appeared. */
  lines?: readonly { who: string; text: string; shown: number }[];
  anchor: Vec3;
  text: string;
  /** 1 = full strength. Lower for an agent the current step is not about. */
  dim?: number;
  /** Note only: a second, quieter line. */
  hint?: string;
  /** Note and shelf only: where the label sits relative to its anchor, in pixels at the reference window height. */
  offset?: readonly [number, number];
}
