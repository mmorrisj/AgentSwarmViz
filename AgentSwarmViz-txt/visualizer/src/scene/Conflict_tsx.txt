import { palette, shapes, sizes } from '../theme';
import { along, type Vec3 } from './geometry';
import { Burst } from './Icons';
import { MemoryItem } from './MemoryDisc';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

interface ConflictProps {
  /** Where the two writes meet, above the disc. */
  position: Vec3;
  fromA: Vec3;
  fromB: Vec3;
  /** 0 = both writes just leaving their agents, 1 = the clash is over. */
  progress?: number;
}

/** Conflict: two writes head for the same spot above the disc, meet, and clash. */
export function Conflict({ position, fromA, fromB, progress = shapes.conflict.tilePose }: ConflictProps) {
  const c = sizes.conflict;
  const k = shapes.conflict;
  const side = c.burstRadius + c.gap;
  // Each write stops on the side nearer the agent it came from.
  const aIsLeft = fromA[0] <= fromB[0];
  const stopA: Vec3 = [position[0] + (aIsLeft ? -side : side), position[1], position[2]];
  const stopB: Vec3 = [position[0] + (aIsLeft ? side : -side), position[1], position[2]];
  const approach = clamp01(progress / k.meetAt);
  const burst = clamp01((progress - k.burstFrom) / k.burstGrow);
  return (
    <>
      <MemoryItem position={along(fromA, stopA, approach)} direction="write" from={fromA} />
      <MemoryItem position={along(fromB, stopB, approach)} direction="write" from={fromB} />
      {burst > 0 && <Burst position={position} radius={c.burstRadius * burst} points={c.burstPoints} inner={c.burstInner} colour={palette.error} />}
    </>
  );
}
