import { palette, sizes } from '../theme';
import type { ScreenLine } from '../timeline/sceneState';
import { screenArea, type Frame } from './harnessFrame';
import { screenBars } from './screenBars';

/**
 * The caller's screen, laid flat on the slab's top face: a dark patch with
 * rows of thin bars that stand for text, seen in perspective like the rest of
 * the stack. The caller's words are drawn in the caller's colour and the
 * answer in the agents' colour. Words grow as they are typed or streamed, and
 * older rows scroll back as new ones arrive.
 */
export function Screen({ frame, lines, show }: { frame: Frame; lines: readonly ScreenLine[]; show: number }) {
  const s = sizes.screen;
  const area = screenArea(frame);
  const [x0, z0] = area.min;
  const [x1, z1] = area.max;
  const char = (x1 - x0) / s.perRow;
  const row = (z1 - z0) / s.rows;
  return (
    <group>
      <mesh position={[(x0 + x1) / 2, area.y, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
        <meshBasicMaterial color={palette.background} transparent opacity={s.backingOpacity * show} depthWrite={false} toneMapped={false} />
      </mesh>
      {screenBars(lines, s.perRow, s.rows).map((bar, i) => (
        <mesh key={i} position={[x0 + (bar.from + bar.length / 2) * char, area.y + s.lift, z0 + (bar.row + 0.5) * row]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[bar.length * char, s.barDepth]} />
          <meshBasicMaterial color={bar.who === 'caller' ? palette.caller : palette.agent} transparent opacity={show} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
