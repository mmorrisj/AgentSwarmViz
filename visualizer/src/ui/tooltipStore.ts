import { create } from 'zustand';
import type { Description } from './describe';

interface TooltipState {
  tip: (Description & { x: number; y: number }) | null;
  show: (info: Description, x: number, y: number) => void;
  hide: () => void;
}

/** The one tooltip on screen, if any. Scene elements set it on hover or tap. */
export const useTooltip = create<TooltipState>((set) => ({
  tip: null,
  show: (info, x, y) => set({ tip: { ...info, x, y } }),
  hide: () => set({ tip: null }),
}));
