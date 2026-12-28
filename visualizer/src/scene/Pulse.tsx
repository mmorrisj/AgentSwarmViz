import { Line } from '@react-three/drei';
import type { Vec3 } from '../lessons/types';
import { look, palette, shapes, sizes } from '../theme';
import type { PacketView } from '../timeline/sceneState';
import { Glow } from './Glow';
import { BriefPacket, PeerPacket, ResultPacket } from './Packet';
import { pulseAt } from './pulseAt';
import { alongRoute } from './sceneLabels';

const COLOUR = { brief: palette.brief, result: palette.result, message: palette.peer } as const;
export type PulsedKind = keyof typeof COLOUR;
export const isPulsed = (kind: PacketView['kind']): kind is PulsedKind => kind in COLOUR;

/**
 * A brief, result or message in a run at real speed: the line it travels lights up from sender to
 * receiver, like a firing nerve, and the packet's own shape shows at the receiver as it lands. In
 * reduced motion (`fade` set) the whole line is lit at once, fading, with the shape at its end.
 */
export function Pulse({ kind, route, fade, progress, resultRadius }: { kind: PulsedKind; route: readonly Vec3[]; fade?: number; progress: number; resultRadius: number }) {
  const still = fade !== undefined;
  const { tail, head, mark } = still ? { tail: 0, head: 1, mark: fade } : pulseAt(progress);
  const n = shapes.pulse.samples;
  const lit = head > tail ? Array.from({ length: n + 1 }, (_, i) => alongRoute(route, tail + ((head - tail) * i) / n)) : [];
  const end = route[route.length - 1];
  return (
    <>
      {lit.length > 1 && (
        <>
          {/* A soft glow round the lit segment, then its bright core. */}
          <Line points={lit.map((p) => [...p] as [number, number, number])} color={COLOUR[kind]} lineWidth={sizes.pulse.halo} transparent opacity={look.opacity.pulseHalo * (still ? fade : 1)} />
          <Line points={lit.map((p) => [...p] as [number, number, number])} color={COLOUR[kind]} lineWidth={sizes.pulse.width} transparent opacity={look.opacity.pulse * (still ? fade : 1)} />
        </>
      )}
      {/* The front of the pulse, while it is still on its way. */}
      {!still && head > tail && head < 1 && (
        <mesh position={[...alongRoute(route, head)]}>
          <sphereGeometry args={[sizes.pulse.head, 16, 12]} />
          <Glow colour={COLOUR[kind]} strength={look.glow.packet} />
        </mesh>
      )}
      {mark > 0 && kind === 'brief' && <BriefPacket position={end} opacity={mark} />}
      {mark > 0 && kind === 'result' && <ResultPacket position={end} radius={resultRadius} opacity={mark} />}
      {mark > 0 && kind === 'message' && <PeerPacket position={end} opacity={mark} />}
    </>
  );
}
