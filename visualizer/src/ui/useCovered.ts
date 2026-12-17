import { useLayoutEffect, useState, type RefObject } from 'react';
import type { Covered } from '../scene/Stage';

/** Measures how much of the window the side column and the bottom dock cover, and keeps it up to date. */
export function useCovered(side: RefObject<HTMLElement | null>, dock: RefObject<HTMLElement | null>): Covered {
  const [covered, setCovered] = useState<Covered>({ left: 0, bottom: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const left = side.current?.getBoundingClientRect().right ?? 0;
      const top = dock.current?.getBoundingClientRect().top ?? window.innerHeight;
      const next = { left: Math.round(left), bottom: Math.round(window.innerHeight - top) };
      setCovered((old) => (old.left === next.left && old.bottom === next.bottom ? old : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (side.current) observer.observe(side.current);
    if (dock.current) observer.observe(dock.current);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [side, dock]);
  return covered;
}
