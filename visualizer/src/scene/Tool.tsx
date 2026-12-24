import { Line } from '@react-three/drei';
import { look, palette, shapes, sizes } from '../theme';
import { onRing, trimSegment, type Vec3 } from './geometry';
import { Glow } from './Glow';
import { ResultPacket } from './Packet';
import { alongRoute } from './sceneLabels';

/** Tool call: a short, quiet beam from an agent to a small angular solid. */
export function Tool({ position, from, fromRadius }: { position: Vec3; from: Vec3; fromRadius: number }) {
  const [a, b] = trimSegment(from, position, fromRadius, sizes.tool.size);
  return (
    <>
      <Line points={[[...a], [...b]]} color={palette.toolBeam} lineWidth={sizes.tool.beamWidth} transparent opacity={look.opacity.toolBeam} />
      <mesh position={[...position]}>
        <octahedronGeometry args={[sizes.tool.size, 0]} />
        <Glow colour={palette.tool} strength={look.glow.quiet} />
      </mesh>
    </>
  );
}

/** The faint outer orbit that tools sit on. */
export function ToolOrbit({ centre, radius }: { centre: Vec3; radius: number }) {
  const n = sizes.tool.orbitSegments;
  const points = Array.from({ length: n + 1 }, (_, i) => [...onRing(centre, radius, (i / n) * 360)] as [number, number, number]);
  return <Line points={points} color={palette.tool} lineWidth={sizes.tool.orbitWidth} transparent opacity={look.opacity.orbit} />;
}

/** A tool while it runs: it swells and glows, and reaches down to the machine, which does the work. */
export function RunningTool({ position, machine }: { position: Vec3; machine?: Vec3 }) {
  const k = shapes.toolRound;
  return (
    <>
      <mesh position={[...position]} scale={k.runGlow}>
        <octahedronGeometry args={[sizes.tool.size, 0]} />
        <Glow colour={palette.tool} strength={look.glow.active} />
      </mesh>
      {machine && (
        <>
          <Line points={[[...position], [...machine]]} color={palette.toolBeam} lineWidth={sizes.tool.beamWidth} transparent opacity={look.opacity.toolBeam} />
          <mesh position={[...machine]} scale={k.machineGlow}>
            <sphereGeometry args={[sizes.tool.size, 12, 8]} />
            <Glow colour={palette.toolBeam} strength={look.glow.active} />
          </mesh>
        </>
      )}
    </>
  );
}

/** The call itself, on its way up to a tool. */
export function CallPacket({ position }: { position: Vec3 }) {
  return (
    <mesh position={[...position]} scale={shapes.toolRound.callScale}>
      <octahedronGeometry args={[sizes.tool.size, 0]} />
      <Glow colour={palette.toolBeam} strength={look.glow.packet} />
    </mesh>
  );
}

/**
 * A call to a tool on a harness's tool ring, as a round trip: a call goes up
 * from the agent to the tool, the tool runs (it swells and glows), and the
 * result comes back down into the agent. The beam between them stays for the
 * whole call. In reduced motion only the beam and the running tool are shown.
 */
export function ToolRound({ position, from, fromRadius, progress, calm = false, machine, via }: { position: Vec3; from: Vec3; fromRadius: number; progress: number; calm?: boolean; /** The point on the machine under the tool, where the harness runs it. */ machine?: Vec3; /** A point the call passes on its way up and back: the gate of its harness. */ via?: Vec3 }) {
  const k = shapes.toolRound;
  const [a] = trimSegment(from, via ?? position, fromRadius, 0);
  const [, b] = trimSegment(via ?? from, position, 0, sizes.tool.size);
  const up = via ? [a, via, b] : [a, b];
  const running = progress >= k.up && progress < k.up + k.run;
  const coming = progress >= k.up + k.run;
  /** How far down the way back the result is, as a share of the route up. */
  const back = 1 - (progress - k.up - k.run) / (1 - k.up - k.run);
  return (
    <>
      <Line points={up.map((p) => [...p] as [number, number, number])} color={palette.toolBeam} lineWidth={sizes.tool.beamWidth} transparent opacity={look.opacity.toolBeam} />
      {(running || calm) && <RunningTool position={position} machine={machine} />}
      {!calm && progress < k.up && (
        <CallPacket position={alongRoute(up, progress / k.up)} />
      )}
      {!calm && coming && (
        <ResultPacket position={alongRoute(up, back)} from={via ? alongRoute(up, back + shapes.trail.routeBack) : b} radius={sizes.packet.resultRadius * k.resultScale} />
      )}
    </>
  );
}
