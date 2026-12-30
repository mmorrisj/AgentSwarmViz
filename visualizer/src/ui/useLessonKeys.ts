import { useEffect } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import type { Playback } from '../timeline/playback';

/** Controls where the arrow keys already mean something, so the lesson must not take them over. */
const USES_ARROWS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

/** Space plays or pauses. The right arrow is Next and the left arrow is Previous. */
export function useLessonKeys(playback: StoreApi<Playback>): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // An open dialog covers the picture, so the keys belong to it.
      if (document.querySelector('dialog[open]')) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = e.target instanceof HTMLElement ? e.target.tagName : '';
      if (USES_ARROWS.has(tag)) return;
      // On a button, the space bar presses that button.
      if (tag === 'BUTTON' && e.key === ' ') return;
      const { toggle, nextStep, previousStep } = playback.getState();
      if (e.key === ' ') toggle();
      else if (e.key === 'ArrowRight') nextStep();
      else if (e.key === 'ArrowLeft') previousStep();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playback]);
}
