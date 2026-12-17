import type { ThreeEvent } from '@react-three/fiber';
import type { ReactNode } from 'react';
import type { Description } from '../ui/describe';
import { useTooltip } from '../ui/tooltipStore';

/** Wraps a scene element so that hovering or tapping it shows a tooltip naming it and its state. */
export function Hover({ info, children }: { info: Description | null; children: ReactNode }) {
  const show = useTooltip((s) => s.show);
  const hide = useTooltip((s) => s.hide);
  if (!info) return <>{children}</>;
  const point = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    // Only the nearest element under the pointer answers.
    e.stopPropagation();
    show(info, e.nativeEvent.clientX, e.nativeEvent.clientY);
  };
  return (
    <group onPointerOver={point} onPointerMove={point} onPointerOut={hide} onClick={point}>
      {children}
    </group>
  );
}
