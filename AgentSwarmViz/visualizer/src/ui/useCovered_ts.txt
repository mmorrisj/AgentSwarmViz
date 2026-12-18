import { useLayoutEffect, useState, type RefObject } from 'react';
import type { Covered } from '../scene/Stage';

/** Measures how much of the window the side column, the caption at the top and the controls at the bottom cover, and keeps it up to date. */
export function useCovered(
  side: RefObject<HTMLElement | null>,
  head: RefObject<HTMLElement | null>,
  dock: RefObject<HTMLElement | null>,
): Covered {
  const [covered, setCovered] = useState<Covered>({ left: 0, top: 0, bottom: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const left = side.current?.getBoundingClientRect().right ?? 0;
      const top = head.current?.getBoundingClientRect().bottom ?? 0;
      const dockTop = dock.current?.getBoundingClientRect().top ?? window.innerHeight;
      const next = { left: Math.round(left), top: Math.round(top), bottom: Math.round(window.innerHeight - dockTop) };
      setCovered((old) => (old.left === next.left && old.top === next.top && old.bottom === next.bottom ? old : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [side.current, head.current, dock.current]) if (el) observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [side, head, dock]);
  return covered;
}
