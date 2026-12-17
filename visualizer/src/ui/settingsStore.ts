import { create } from 'zustand';
import { effects, type EffectsMode, type EffectsSettings } from '../theme';

interface Settings {
  effectsMode: EffectsMode;
  toggleLowEffects: () => void;
}

/** `?low=1` in the address starts in low-effects mode. */
function initialMode(): EffectsMode {
  if (typeof window === 'undefined') return 'full';
  return new URLSearchParams(window.location.search).get('low') === '1' ? 'low' : 'full';
}

export const useSettings = create<Settings>((set) => ({
  effectsMode: initialMode(),
  toggleLowEffects: () => set((s) => ({ effectsMode: s.effectsMode === 'low' ? 'full' : 'low' })),
}));

export function useEffectsSettings(): EffectsSettings {
  return effects[useSettings((s) => s.effectsMode)];
}
