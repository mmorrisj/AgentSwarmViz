import { useEffect } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import { timings } from '../theme';
import type { Playback } from './playback';

/** Advances playback once per screen frame while this component is on the page. */
export function usePlaybackClock(playback: StoreApi<Playback>): void {
  useEffect(() => {
    let frame = 0;
    let last: number | null = null;
    const step = (now: number) => {
      if (last !== null) playback.getState().tick(Math.min((now - last) / 1000, timings.maxFrame));
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playback]);
}
