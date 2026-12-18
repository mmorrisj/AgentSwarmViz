import { Line } from '@react-three/drei';
import { useMemo } from 'react';
import { look, palette, sizes } from '../theme';
import type { Vec3 } from './geometry';

/**
 * The agent loop: a flat track round an agent, and a marker that goes round
 * it once per turn (think, act, see what happened). It starts and ends at the
 * front, nearest the viewer, and goes round clockwise like the context ring.
 * In reduced motion the track brightens and fades instead, with no marker.
 */
export function Loop({ centre, radius, progress, calm = false }: { centre: Vec3; radius: number; progress: number; calm?: boolean }) {
  const l = sizes.loop;
  const r = radius * l.radiusFactor;
  const at = (turn: number): [number, number, number] => {
    const a = Math.PI / 2 - turn * Math.PI * 2;
    return [centre[0] + r * Math.cos(a), centre[1], centre[2] + r * Math.sin(a)];
  };
  const track = useMemo(() => Array.from({ length: l.segments + 1 }, (_, i) => at(i / l.segments)), [centre, r]); // eslint-disable-line react-hooks/exhaustive-deps
  const envelope = Math.min(1, 4 * progress, 4 * (1 - progress));
  const trackOpacity = calm ? look.opacity.loopTrackIdle + (look.opacity.loopTrack - look.opacity.loopTrackIdle) * envelope : look.opacity.loopTrack;
  return (
    <>
      <Line points={track} color={palette.harness} lineWidth={l.width} dashed dashSize={l.dash} gapSize={l.gap} transparent opacity={trackOpacity} />
      {!calm && (
        <mesh position={at(progress)}>
          <sphereGeometry args={[l.marker, l.markerDetail, l.markerDetail]} />
          <meshBasicMaterial color={palette.white} toneMapped={false} />
        </mesh>
      )}
    </>
  );
}
