import { Line } from '@react-three/drei';
import type { HarnessLayout, ShelfItem, Vec3 } from '../lessons/types';
import { look, palette, shapes, sizes } from '../theme';
import type { ScreenLine } from '../timeline/sceneState';
import { Caller } from './Caller';
import { Glow } from './Glow';
import { callerAt, machineRadius, machineUnder, onRing, ringOf, shelfAngles, shelfSpots, type Frame } from './harnessFrame';
import { SkillCard } from './Packet';
import { Screen } from './Screen';
import { useEffectsSettings } from '../ui/settingsStore';

interface HarnessProps {
  frame: Frame;
  /** 0 to 1: how solid the whole harness is drawn. */
  show: number;
  shelf?: readonly ShelfItem[];
  caller?: HarnessLayout['caller'];
  /** What the caller sees, drawn on the screen at the centre of the harness ring. */
  screen?: readonly ScreenLine[];
  /** Shelf items lit for one agent right now, and how strongly (0 to 1). Others dim while any are lit. */
  lit?: { items: readonly string[]; strength: number };
  /** Draw the machine the harness runs on: a dashed ring under the agents, with each tool dropping down to it. */
  machine?: boolean;
  /** Rings being hit right now: by height, and how far through the ripple (0 to 1). */
  ripples?: readonly { y: number; u: number; at?: Vec3 }[];
}

const asPoints = (points: readonly (readonly [number, number, number])[]) => points.map((p) => [...p] as [number, number, number]);

/** A flat circle round the rings' centre at one height. */
function Circle({ frame, y, show }: { frame: Frame; y: number; show: number }) {
  const { radius } = ringOf(frame);
  const n = sizes.harness.ringSegments;
  const points = Array.from({ length: n + 1 }, (_, i) => onRing(frame, (i / n) * Math.PI * 2, radius, y));
  return <Line points={asPoints(points)} color={palette.harness} lineWidth={sizes.harness.ringWidth} transparent opacity={look.opacity.harnessLine * show} />;
}

/** The machine the harness runs on: a dashed ring under the agents, wide enough to sit right under the tools. */
function MachineRing({ frame, show }: { frame: Frame; show: number }) {
  const h = sizes.harness;
  const radius = machineRadius(frame);
  const n = h.ringSegments;
  const points = Array.from({ length: n + 1 }, (_, i) => onRing(frame, (i / n) * Math.PI * 2, radius, h.machine));
  return <Line points={asPoints(points)} color={palette.harness} lineWidth={h.ringWidth} dashed dashSize={h.machineDash} gapSize={h.machineGap} transparent opacity={look.opacity.machine * show} />;
}

/** A thin solid tube in a circle round a centre at height `y`: no line joins to speckle, and as thick from any angle. */
function Tube({ centre, y, radius, thickness, opacity, segments }: { centre: readonly [number, number] | Vec3; y: number; radius: number; thickness: number; opacity: number; segments: number }) {
  const [x, z] = centre.length === 3 ? [centre[0], centre[2]] : centre;
  if (thickness <= 0 || opacity <= 0) return null;
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <torusGeometry args={[radius, thickness, shapes.ripple.noBloom.tubeSides, segments]} />
      <meshBasicMaterial color={palette.white} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

/**
 * A ring being hit pulses once: it swells and brightens, then settles back. `u` runs 0 to 1. With bloom it is a wide
 * bright line the bloom makes glow. Without bloom it is a solid core tube inside a soft halo tube.
 */
function RingPulse({ frame, y, u, show, bloom }: { frame: Frame; y: number; u: number; show: number; bloom: boolean }) {
  const h = sizes.harness;
  const { centre, radius } = ringOf(frame);
  const swell = Math.sin(Math.PI * u);
  if (!bloom) {
    const own = shapes.ripple.noBloom;
    return (
      <>
        <Tube centre={centre} y={y} radius={radius} thickness={own.halo * swell} opacity={own.haloOpacity * swell * show} segments={h.ringSegments} />
        <Tube centre={centre} y={y} radius={radius} thickness={own.core * swell} opacity={look.opacity.ripple * swell * show} segments={h.ringSegments} />
      </>
    );
  }
  const n = h.ringSegments;
  const points = asPoints(Array.from({ length: n + 1 }, (_, i) => onRing(frame, (i / n) * Math.PI * 2, radius, y)));
  return <Line points={points} color={palette.white} lineWidth={h.ringWidth * (1 + (shapes.ripple.bright - 1) * swell)} transparent opacity={look.opacity.ripple * swell * show} />;
}

/**
 * The tool that was hit bursts: flat rings spread out round it, one after another, and fade.
 */
function ToolBurst({ at, u, show, bloom }: { at: Vec3; u: number; show: number; bloom: boolean }) {
  const b = shapes.ripple.burst;
  const circle = (r: number) => asPoints(Array.from({ length: b.segments + 1 }, (_, i) => {
    const a = (i / b.segments) * Math.PI * 2;
    return [at[0] + Math.cos(a) * r, at[1], at[2] + Math.sin(a) * r] as const;
  }));
  const echoes = Array.from({ length: b.echoes }, (_, i) => u - i * b.echoGap).filter((e) => e > 0 && e < 1);
  return (
    <>
      {echoes.map((e, i) => {
        const r = b.from + (b.to - b.from) * e;
        const opacity = look.opacity.rippleEcho * (1 - e) * show;
        return bloom ? (
          <Line key={i} points={circle(r)} color={palette.white} lineWidth={sizes.harness.ringWidth * b.width} transparent opacity={opacity} />
        ) : (
          <Tube key={i} centre={at} y={at[1]} radius={r} thickness={shapes.ripple.noBloom.burst} opacity={opacity} segments={b.segments} />
        );
      })}
    </>
  );
}

/**
 * A harness, drawn as rings over the agents it runs. The upper ring is the
 * harness itself, with the caller's screen at its centre and the caller
 * above. The lower ring is its tools and skills: each one branches out from
 * the ring on a short spoke. It fades in when the program starts and out when
 * it stops or folds, and never moves.
 */
export function Harness({ frame, show, shelf = [], caller, screen = [], lit, machine = false, ripples = [] }: HarnessProps) {
  const h = sizes.harness;
  const { bloom } = useEffectsSettings();
  const { radius } = ringOf(frame);
  const spots = shelfSpots(frame, shelf.length);
  const angles = shelfAngles(shelf.length);
  const line = { color: palette.harness, lineWidth: h.lineWidth, transparent: true, opacity: look.opacity.harnessLine * show };
  const level = (name: string) => {
    if (!lit || lit.strength === 0) return { scale: 1, opacity: 1 };
    return lit.items.includes(name)
      ? { scale: 1 + (sizes.shelf.litScale - 1) * lit.strength, opacity: 1 }
      : { scale: 1, opacity: 1 - (1 - look.opacity.shelfDim) * lit.strength };
  };
  return (
    <group>
      <Circle frame={frame} y={h.slab} show={show} />
      {shelf.length > 0 && <Circle frame={frame} y={h.tools} show={show} />}
      {machine && <MachineRing frame={frame} show={show} />}
      {ripples.map((r, i) => (
        <group key={i}>
          <RingPulse frame={frame} y={r.y} u={r.u} show={show} bloom={bloom} />
          {r.at && <ToolBurst at={r.at} u={r.u} show={show} bloom={bloom} />}
        </group>
      ))}

      {shelf.map((item, i) => {
        const onTools = onRing(frame, angles[i], radius, h.tools);
        const { scale, opacity } = level(item.name);
        return (
          <group key={item.name}>
            {/* The spoke out from the tool ring to the tool or skill. */}
            <Line points={asPoints([onTools, spots[i]])} {...line} />
            {/* A tool acts on the machine, so it drops down to it. A skill is only instructions, so it does not. */}
            {machine && item.kind === 'tool' && (
              <Line points={asPoints([spots[i], machineUnder(spots[i])])} color={palette.harness} lineWidth={h.lineWidth} dashed dashSize={h.machineDash} gapSize={h.machineGap} transparent opacity={look.opacity.machineDrop * show} />
            )}
            {item.kind === 'skill' ? (
              <SkillCard position={spots[i]} opacity={opacity * show} scale={scale} />
            ) : (
              <mesh position={[...spots[i]]} scale={scale}>
                <octahedronGeometry args={[sizes.tool.size, 0]} />
                <Glow colour={palette.tool} strength={lit?.items.includes(item.name) ? look.glow.active : look.glow.quiet} opacity={opacity * show} />
              </mesh>
            )}
          </group>
        );
      })}

      {screen.length > 0 && <Screen frame={frame} lines={screen} show={show} />}
      {caller && <Caller kind={caller.kind} position={callerAt(frame)} opacity={show} />}
    </group>
  );
}
