import { shapes } from '../theme';

/**
 * Where a pulse is along its line, as shares of the line from the sender (0) to the receiver (1),
 * and how strongly the packet's shape shows at the receiver. Pure, so it can be tested.
 *
 * The lit segment's front sweeps from 0 to 1 over the first `sweep` share of the pulse; its back
 * follows `length` behind, so the segment runs off the end and is gone. From `land` on, the
 * packet's shape shows at the receiver, rising and fading once.
 */
export function pulseAt(progress: number): { tail: number; head: number; mark: number } {
  const k = shapes.pulse;
  const p = Math.max(0, Math.min(1, progress));
  const front = p / k.sweep;
  const head = Math.min(1, front);
  const tail = Math.min(1, Math.max(0, front - k.length));
  const mark = p < k.land ? 0 : Math.sin((Math.PI * (p - k.land)) / (1 - k.land));
  return { tail, head, mark };
}
