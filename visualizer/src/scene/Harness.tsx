import { Line } from '@react-three/drei';
import { DoubleSide } from 'three';
import type { ShelfItem } from '../lessons/types';
import { look, palette, sizes } from '../theme';
import { Glow } from './Glow';
import { frameOutline, inPortAt, outPortAt, shelfSpots, type Frame } from './harnessFrame';
import { SkillCard } from './Packet';

interface HarnessProps {
  frame: Frame;
  /** 0 to 1: how solid the whole harness is drawn. */
  show: number;
  shelf?: readonly ShelfItem[];
  ports?: boolean;
  /** Shelf items lit for one agent right now, and how strongly (0 to 1). Others dim while any are lit. */
  lit?: { items: readonly string[]; strength: number };
}

/** A port: a small cone on the frame's edge, pointing the way things travel (in on the left, out on the right). */
function Port({ at, pointing, show }: { at: readonly [number, number, number]; pointing: 1 | -1; show: number }) {
  const p = sizes.port;
  return (
    <mesh position={[...at]} rotation={[0, 0, (-pointing * Math.PI) / 2]}>
      <coneGeometry args={[p.size, p.height, 3]} />
      <meshBasicMaterial color={palette.harness} transparent opacity={look.opacity.harnessLine * show} toneMapped={false} />
    </mesh>
  );
}

/**
 * A harness: the program that runs some agents, drawn as a quiet frame lying
 * just below them, with its stations: a shelf of tools and skills along the
 * back, and ports where requests come in and answers go out. It fades in
 * when the program starts and out when it stops or is folded, and never moves.
 */
export function Harness({ frame, show, shelf = [], ports = false, lit }: HarnessProps) {
  const [x0, z0] = frame.min;
  const [x1, z1] = frame.max;
  const spots = shelfSpots(frame, shelf.length);
  const level = (name: string) => {
    if (!lit || lit.strength === 0) return { scale: 1, opacity: 1 };
    const on = lit.items.includes(name);
    return on
      ? { scale: 1 + (sizes.shelf.litScale - 1) * lit.strength, opacity: 1 }
      : { scale: 1, opacity: 1 - (1 - look.opacity.shelfDim) * lit.strength };
  };
  return (
    <group>
      <Line points={frameOutline(frame).map((p) => [...p] as [number, number, number])} color={palette.harness} lineWidth={sizes.harness.lineWidth} transparent opacity={look.opacity.harnessLine * show} />
      <mesh position={[(x0 + x1) / 2, frame.y, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
        <meshBasicMaterial color={palette.harness} transparent opacity={look.opacity.harnessFill * show} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      {ports && (
        <>
          <Port at={inPortAt(frame)} pointing={1} show={show} />
          <Port at={outPortAt(frame)} pointing={1} show={show} />
        </>
      )}
      {shelf.map((item, i) => {
        const { scale, opacity } = level(item.name);
        return item.kind === 'skill' ? (
          <SkillCard key={item.name} position={spots[i]} opacity={opacity * show} scale={scale} />
        ) : (
          <mesh key={item.name} position={[...spots[i]]} scale={scale}>
            <octahedronGeometry args={[sizes.tool.size, 0]} />
            <Glow colour={palette.tool} strength={lit?.items.includes(item.name) ? look.glow.active : look.glow.quiet} opacity={opacity * show} />
          </mesh>
        );
      })}
    </group>
  );
}
