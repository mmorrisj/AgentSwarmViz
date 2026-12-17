import { create } from 'zustand';
import { effects, type EffectsMode, type EffectsSettings } from '../theme';

interface Settings {
  effectsMode: EffectsMode;
  /** True once the learner has used the toggle. After that, the mode is never changed for them. */
  userChoseEffects: boolean;
  /** True if low-effects was switched on automatically because the picture was slow. */
  autoSwitched: boolean;
  /** True once the learner has moved the camera themselves. The authored view waits until they recentre. */
  cameraFree: boolean;

  toggleLowEffects: () => void;
  switchToLowAutomatically: () => void;
  dismissAutoNotice: () => void;
  setCameraFree: (free: boolean) => void;
}

/** `?low=1` in the address starts in low-effects mode. */
function startsLow(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('low') === '1';
}

export const useSettings = create<Settings>((set, get) => ({
  effectsMode: startsLow() ? 'low' : 'full',
  userChoseEffects: startsLow(),
  autoSwitched: false,
  cameraFree: false,

  toggleLowEffects: () =>
    set((s) => ({ effectsMode: s.effectsMode === 'low' ? 'full' : 'low', userChoseEffects: true, autoSwitched: false })),
  switchToLowAutomatically: () => {
    if (get().userChoseEffects || get().effectsMode === 'low') return;
    set({ effectsMode: 'low', autoSwitched: true });
  },
  dismissAutoNotice: () => set({ autoSwitched: false }),
  setCameraFree: (cameraFree) => set({ cameraFree }),
}));

export function useEffectsSettings(): EffectsSettings {
  return effects[useSettings((s) => s.effectsMode)];
}
