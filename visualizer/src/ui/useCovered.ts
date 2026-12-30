import { useLayoutEffect, useState, type RefObject } from 'react';
import { NOTHING_COVERED, type Covered } from '../scene/freeArea';

/**
 * Measures how much of the window the side column, the caption at the top, the controls at the bottom and,
 * if there is one, the column at the right edge cover, and keeps it up to date.
 */
export function useCovered(
  side: RefObject<HTMLElement | null>,
  head: RefObject<HTMLElement | null>,
  dock: RefObject<HTMLElement | null>,
  edge: RefObject<HTMLElement | null>,
): Covered {
  const [covered, setCovered] = useState<Covered>(NOTHING_COVERED);
  useLayoutEffect(() => {
    const measure = () => {
      const left = side.current?.getBoundingClientRect().right ?? 0;
      const top = head.current?.getBoundingClientRect().bottom ?? 0;
      const dockTop = dock.current?.getBoundingClientRect().top ?? window.innerHeight;
      const edgeLeft = edge.current?.getBoundingClientRect().left ?? window.innerWidth;
      const next = { left: Math.round(left), right: Math.round(window.innerWidth - edgeLeft), top: Math.round(top), bottom: Math.round(window.innerHeight - dockTop) };
      setCovered((old) => (old.left === next.left && old.right === next.right && old.top === next.top && old.bottom === next.bottom ? old : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [side.current, head.current, dock.current, edge.current]) if (el) observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [side, head, dock, edge]);
  return covered;
}
