import { Edges, Line } from '@react-three/drei';
import { DoubleSide } from 'three';
import type { HarnessLayout, ShelfItem } from '../lessons/types';
import { look, palette, sizes } from '../theme';
import { Caller } from './Caller';
import { Glow } from './Glow';
import { callerAt, frameOutline, shelfSpots, type Frame } from './harnessFrame';
import { SkillCard } from './Packet';
import { Screen } from './Screen';
import type { ScreenLine } from '../timeline/sceneState';

interface HarnessProps {
  frame: Frame;
  /** 0 to 1: how solid the whole harness is drawn. */
  show: number;
  shelf?: readonly ShelfItem[];
  caller?: HarnessLayout['caller'];
  /** What the caller sees, drawn on the slab's top face. */
  screen?: readonly ScreenLine[];
  /** Shelf items lit for one agent right now, and how strongly (0 to 1). Others dim while any are lit. */
  lit?: { items: readonly string[]; strength: number };
}

/** A flat, see-through layer over the harness's footprint, at one height. */
function Layer({ frame, y, fill, show }: { frame: Frame; y: number; fill: number; show: number }) {
  const [x0, z0] = frame.min;
  const [x1, z1] = frame.max;
  return (
    <>
      <Line points={frameOutline({ ...frame, y }).map((p) => [...p] as [number, number, number])} color={palette.harness} lineWidth={sizes.harness.lineWidth} transparent opacity={look.opacity.harnessLine * show} />
      <mesh position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
        <meshBasicMaterial color={palette.harness} transparent opacity={fill * show} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
    </>
  );
}

/**
 * A harness, drawn as a stack over the agents it runs: the agents below are
 * its own. Above them, a see-through layer holds its tools and skills. On
 * top, a slab is the harness itself, with the caller's screen on its top face
 * and the caller standing above it. It fades in when the program starts and
 * out when it stops or folds, and never moves.
 */
export function Harness({ frame, show, shelf = [], caller, screen = [], lit }: HarnessProps) {
  const h = sizes.harness;
  const [x0, z0] = frame.min;
  const [x1, z1] = frame.max;
  const spots = shelfSpots(frame, shelf.length);
  const level = (name: string) => {
    if (!lit || lit.strength === 0) return { scale: 1, opacity: 1 };
    return lit.items.includes(name)
      ? { scale: 1 + (sizes.shelf.litScale - 1) * lit.strength, opacity: 1 }
      : { scale: 1, opacity: 1 - (1 - look.opacity.shelfDim) * lit.strength };
  };
  return (
    <group>
      {/* The tool layer, with its tools and skills. */}
      {shelf.length > 0 && <Layer frame={frame} y={h.tools} fill={look.opacity.layerFill} show={show} />}
      {/* The harness provides each tool: a short line drops from the slab's underside to it. */}
      {spots.map((spot, i) => (
        <Line key={`drop-${shelf[i].name}`} points={[[spot[0], h.slab - h.slabThickness / 2, spot[2]], [spot[0], spot[1] + sizes.tool.size, spot[2]]]} color={palette.harness} lineWidth={h.lineWidth} transparent opacity={look.opacity.harnessLine * show} />
      ))}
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

      {/* The slab on top: the harness itself. */}
      <mesh position={[(x0 + x1) / 2, h.slab, (z0 + z1) / 2]}>
        <boxGeometry args={[x1 - x0, h.slabThickness, z1 - z0]} />
        <meshBasicMaterial color={palette.harness} transparent opacity={look.opacity.slabFill * show} depthWrite={false} toneMapped={false} />
        <Edges color={palette.harness} transparent opacity={look.opacity.harnessLine * show} />
      </mesh>
      {screen.length > 0 && <Screen frame={frame} lines={screen} show={show} />}
      {caller && <Caller kind={caller.kind} position={callerAt(frame)} opacity={show} />}
    </group>
  );
}
