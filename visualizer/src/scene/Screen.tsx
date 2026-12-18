import { Edges } from '@react-three/drei';
import { look, palette, sizes } from '../theme';
import type { ScreenLine } from '../timeline/sceneState';
import { monitorAt, type Frame } from './harnessFrame';
import { screenBars } from './screenBars';

/**
 * The caller's screen: a monitor standing on the slab at the caller's end,
 * turned to face the caller. Rows of thin bars stand for text: the caller's
 * words in the caller's colour and the answer in the agents' colour. Words
 * grow as they are typed or streamed, and older rows scroll up and away, as
 * on any screen. It is the boundary between the caller and the harness: the
 * caller sees this, and nothing behind it.
 */
export function Screen({ frame, lines, show }: { frame: Frame; lines: readonly ScreenLine[]; show: number }) {
  const s = sizes.screen;
  const { centre, turn } = monitorAt(frame);
  const innerW = s.width - 2 * s.pad;
  const innerH = s.height - 2 * s.pad;
  const char = innerW / s.perRow;
  const row = innerH / s.rows;
  const front = s.depth / 2 + s.layer;
  return (
    <group position={[...centre]} rotation={[0, turn, 0]}>
      {/* The monitor's body and its outline. */}
      <mesh>
        <boxGeometry args={[s.width, s.height, s.depth]} />
        <meshBasicMaterial color={palette.background} transparent opacity={s.backingOpacity * show} toneMapped={false} />
        <Edges color={palette.harness} transparent opacity={look.opacity.harnessLine * show} />
      </mesh>
      {/* A short stand down to the slab. */}
      <mesh position={[0, -s.height / 2 - s.stand / 2, 0]}>
        <boxGeometry args={[s.standWidth, s.stand, s.standWidth]} />
        <meshBasicMaterial color={palette.harness} transparent opacity={look.opacity.harnessLine * show} toneMapped={false} />
      </mesh>
      {/* The text: row 0 at the top, the newest row at the bottom. */}
      {screenBars(lines, s.perRow, s.rows).map((bar, i) => (
        <mesh key={i} position={[-innerW / 2 + (bar.from + bar.length / 2) * char, innerH / 2 - (bar.row + 0.5) * row, front]}>
          <planeGeometry args={[bar.length * char, s.barHeight]} />
          <meshBasicMaterial color={bar.who === 'caller' ? palette.caller : palette.agent} transparent opacity={show} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
