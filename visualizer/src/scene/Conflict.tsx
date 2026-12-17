import { palette, sizes } from '../theme';
import type { Vec3 } from './geometry';
import { Burst } from './Icons';
import { MemoryItem } from './MemoryDisc';

/** Conflict: two writes meet above the disc and clash. */
export function Conflict({ position, fromA, fromB }: { position: Vec3; fromA: Vec3; fromB: Vec3 }) {
  const c = sizes.conflict;
  const side = c.burstRadius + c.gap;
  const left: Vec3 = [position[0] - side, position[1], position[2]];
  const right: Vec3 = [position[0] + side, position[1], position[2]];
  // Each write sits on the side nearer the agent it came from.
  const aIsLeft = fromA[0] <= fromB[0];
  return (
    <>
      <MemoryItem position={aIsLeft ? left : right} direction="write" from={fromA} />
      <MemoryItem position={aIsLeft ? right : left} direction="write" from={fromB} />
      <Burst position={position} radius={c.burstRadius} points={c.burstPoints} inner={c.burstInner} colour={palette.error} />
    </>
  );
}
