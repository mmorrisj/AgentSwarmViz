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
  /** 1 = solid. Lower while the packet fades in or out in reduced motion. */
  opacity?: number;
}

/** Brief: a document with a folded corner and lines of text. */
export function BriefPacket({ position, from, opacity = 1 }: TravelProps) {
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
          <meshBasicMaterial color={palette.brief} transparent={opacity < 1} opacity={opacity} toneMapped={false} />
        </mesh>
        {b.rows.map((row) => (
          <mesh key={row} position={[0, row * p.briefHeight * b.rowSpacing - p.briefHeight * b.rowDrop, shapes.layer]}>
            <planeGeometry args={[lineWidth, p.briefHeight * b.rowHeight]} />
            <meshBasicMaterial color={palette.memory} transparent={opacity < 1} opacity={opacity} toneMapped={false} />
          </mesh>
        ))}
      </Billboard>
    </>
  );
}

/** Result or summary: a block travelling back up. Bigger block, more returned. */
export function ResultPacket({ position, from, radius = sizes.packet.resultRadius, ghost = false, opacity = 1, colour = palette.result }: TravelProps & { radius?: number; ghost?: boolean; colour?: string }) {
  const side = radius * shapes.result.sideFactor;
  return (
    <>
      {from && <Trail at={position} from={from} colour={colour} />}
      <mesh position={[...position]} rotation={[...shapes.result.tilt]}>
        <boxGeometry args={[side, side, side]} />
        <Glow colour={colour} strength={look.glow.packet} opacity={ghost ? look.opacity.ghost : opacity} />
      </mesh>
    </>
  );
}

/** Message between peers: a round packet. */
export function PeerPacket({ position, from, opacity = 1 }: TravelProps) {
  return (
    <>
      {from && <Trail at={position} from={from} colour={palette.peer} length={sizes.packet.trailLength * shapes.peerArc.trailShare} />}
      <mesh position={[...position]}>
        <sphereGeometry args={[sizes.packet.peerRadius, shapes.detail.peerPacket, shapes.detail.peerPacket]} />
        <Glow colour={palette.peer} strength={look.glow.packet} opacity={opacity} />
      </mesh>
    </>
  );
}

/** Skill: a card of instructions with a ribbon, on a harness's shelf or travelling into an agent's context. */
export function SkillCard({ position, from, opacity = 1, scale = 1 }: TravelProps & { scale?: number }) {
  const s = sizes.shelf;
  return (
    <>
      {from && <Trail at={position} from={from} colour={palette.skill} />}
      <Billboard position={[...position]} scale={scale}>
        <mesh>
          <planeGeometry args={[s.cardWidth, s.cardHeight]} />
          <meshBasicMaterial color={palette.skill} transparent opacity={opacity} toneMapped={false} />
        </mesh>
        {/* The ribbon down the top edge is what tells a skill from a brief. */}
        <mesh position={[-s.cardWidth / 4, s.cardHeight / 2 - s.cardHeight / 4, shapes.layer]}>
          <planeGeometry args={[s.ribbon, s.cardHeight / 2]} />
          <meshBasicMaterial color={palette.background} transparent opacity={opacity} toneMapped={false} />
        </mesh>
      </Billboard>
    </>
  );
}
