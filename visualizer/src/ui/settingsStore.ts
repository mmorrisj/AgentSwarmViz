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

/** Where the chosen mode is kept between pages. */
const STORAGE_KEY = 'swarm-visualizer-effects';
type Stored = 'low' | 'full' | 'auto-low';

/**
 * The mode a page starts in. `?low=1` in the address wins. Otherwise the mode
 * from an earlier page is kept: what the learner chose, or the automatic
 * switch to low effects, so a slow machine is not made slow again on every page.
 */
export function startingMode(query: string, stored: string | null): Pick<Settings, 'effectsMode' | 'userChoseEffects'> {
  if (new URLSearchParams(query).get('low') === '1') return { effectsMode: 'low', userChoseEffects: true };
  if (stored === 'low' || stored === 'full') return { effectsMode: stored, userChoseEffects: true };
  if (stored === 'auto-low') return { effectsMode: 'low', userChoseEffects: false };
  return { effectsMode: 'full', userChoseEffects: false };
}

/** Browsers can refuse storage (private windows, strict settings). The mode then simply lasts for one page. */
function readStored(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function remember(value: Stored): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Nothing to do: see readStored.
  }
}

const start = typeof window === 'undefined' ? startingMode('', null) : startingMode(window.location.search, readStored());

export const useSettings = create<Settings>((set, get) => ({
  ...start,
  autoSwitched: false,
  cameraFree: false,

  toggleLowEffects: () => {
    const effectsMode = get().effectsMode === 'low' ? 'full' : 'low';
    remember(effectsMode);
    set({ effectsMode, userChoseEffects: true, autoSwitched: false });
  },
  switchToLowAutomatically: () => {
    if (get().userChoseEffects || get().effectsMode === 'low') return;
    remember('auto-low');
    set({ effectsMode: 'low', autoSwitched: true });
  },
  dismissAutoNotice: () => set({ autoSwitched: false }),
  setCameraFree: (cameraFree) => set({ cameraFree }),
}));

export function useEffectsSettings(): EffectsSettings {
  return effects[useSettings((s) => s.effectsMode)];
}
