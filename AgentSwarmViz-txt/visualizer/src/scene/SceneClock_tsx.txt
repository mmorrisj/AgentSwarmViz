import { createContext, useContext, type RefObject } from 'react';

/**
 * The time that state loops (swirl, pulse, flicker) run on. Inside a lesson
 * this is the playback time, so pausing freezes them and scrubbing is exact.
 * Where no clock is provided (the style tile), they run on real time.
 */
export const SceneClock = createContext<RefObject<number> | null>(null);

/** Returns a function giving the scene time, or `fallback` if no clock is provided. */
export function useSceneTime(): (fallback: number) => number {
  const clock = useContext(SceneClock);
  return (fallback) => (clock ? clock.current : fallback);
}
