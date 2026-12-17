import { sizes } from '../theme';
import { along, type Vec3 } from './geometry';
import { ResultPacket } from './Packet';

/**
 * Summarising: a large result shrinking into a small one on its way up.
 * Drawn here as the large packet, faint in-between sizes, and the small one.
 */
export function Summarising({ from, to }: { from: Vec3; to: Vec3 }) {
  const { steps } = sizes.summarising;
  const { resultLargeRadius: large, resultRadius: small } = sizes.packet;
  return (
    <>
      {Array.from({ length: steps }, (_, i) => {
        const t = i / (steps - 1);
        return (
          <ResultPacket
            key={i}
            position={along(from, to, t)}
            radius={large + (small - large) * t}
            ghost={i > 0 && i < steps - 1}
          />
        );
      })}
    </>
  );
}
