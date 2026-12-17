import { Billboard } from '@react-three/drei';
import { useMemo } from 'react';
import { Shape } from 'three';
import { look, palette, shapes, sizes } from '../theme';
import type { Vec3 } from './geometry';
import { Glow } from './Glow';
import { Trail } from './Tether';

interface TravelProps {
  position: Vec3;
  /** Where the packet came from. A short streak points back that way. */
  from?: Vec3;
}

/** Brief: a document with a folded corner and lines of text. */
export function BriefPacket({ position, from }: TravelProps) {
  const p = sizes.packet;
  const b = shapes.brief;
  const page = useMemo(() => {
    const w = p.briefWidth / 2;
    const h = p.briefHeight / 2;
    const s = new Shape();
    s.moveTo(-w, -h);
    s.lineTo(w, -h);
    s.lineTo(w, h - p.briefFold);
    s.lineTo(w - p.briefFold, h);
    s.lineTo(-w, h);
    s.closePath();
    return s;
  }, [p]);
  const lineWidth = p.briefWidth - p.briefLineInset * 2;
  return (
    <>
      {from && <Trail at={position} from={from} colour={palette.brief} />}
      <Billboard position={[...position]}>
        <mesh>
          <shapeGeometry args={[page]} />
          <meshBasicMaterial color={palette.brief} toneMapped={false} />
        </mesh>
        {b.rows.map((row) => (
          <mesh key={row} position={[0, row * p.briefHeight * b.rowSpacing - p.briefHeight * b.rowDrop, shapes.layer]}>
            <planeGeometry args={[lineWidth, p.briefHeight * b.rowHeight]} />
            <meshBasicMaterial color={palette.memory} toneMapped={false} />
          </mesh>
        ))}
      </Billboard>
    </>
  );
}

/** Result or summary: a block travelling back up. Bigger block, more returned. */
export function ResultPacket({ position, from, radius = sizes.packet.resultRadius, ghost = false }: TravelProps & { radius?: number; ghost?: boolean }) {
  const side = radius * shapes.result.sideFactor;
  return (
    <>
      {from && <Trail at={position} from={from} colour={palette.result} />}
      <mesh position={[...position]} rotation={[...shapes.result.tilt]}>
        <boxGeometry args={[side, side, side]} />
        <Glow colour={palette.result} strength={look.glow.packet} opacity={ghost ? look.opacity.ghost : 1} />
      </mesh>
    </>
  );
}

/** Message between peers: a round packet. */
export function PeerPacket({ position, from }: TravelProps) {
  return (
    <>
      {from && <Trail at={position} from={from} colour={palette.peer} length={sizes.packet.trailLength * shapes.peerArc.trailShare} />}
      <mesh position={[...position]}>
        <sphereGeometry args={[sizes.packet.peerRadius, shapes.detail.peerPacket, shapes.detail.peerPacket]} />
        <Glow colour={palette.peer} strength={look.glow.packet} />
      </mesh>
    </>
  );
}
