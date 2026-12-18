/**
 * Two rendering modes. Low-effects is for machines without a graphics card:
 * no post-processing, no fog or shadows, flat materials, lower pixel ratio.
 * Everything that teaches must stay legible in both.
 */
export type EffectsMode = 'full' | 'low';

export interface EffectsSettings {
  bloom: boolean;
  fog: boolean;
  shadows: boolean;
  /** Lit, glossy materials (true) or flat unlit colour (false). */
  litMaterials: boolean;
  maxPixelRatio: number;
  antialias: boolean;
}

export const effects: Record<EffectsMode, EffectsSettings> = {
  full: { bloom: true, fog: true, shadows: true, litMaterials: true, maxPixelRatio: 2, antialias: true },
  low: { bloom: false, fog: false, shadows: false, litMaterials: false, maxPixelRatio: 1, antialias: false },
};

export const look = {
  bloom: { intensity: 0.42, threshold: 0.82, smoothing: 0.25, radius: 0.7 },
  fog: { near: 16, far: 46 },
  shadow: { opacity: 0.55, blur: 2.6, scale: 26, far: 8, resolution: 512 },
  light: { ambient: 0.55, key: 1.6, keyPosition: [6, 10, 8] as const, fill: 0.5, fillPosition: [-8, 4, -6] as const },
  camera: { fov: 34, /** Narrower windows widen the view so the sides are never cut off. */ referenceAspect: 1.6, position: [-0.6, 12.2, 17.6] as const, target: [-0.6, -0.55, 0] as const, minDistance: 8, maxDistance: 36, /** Pixels the pointer must drag before the learner has taken hold of the camera. */ dragThreshold: 4 },
  /** Emissive strength per role. Values above 1 are what bloom picks up. */
  glow: { idle: 0.12, active: 1.15, packet: 1.3, quiet: 0.25, halo: 0.16, haloIdle: 0.04 },
  opacity: { shell: 0.3, shellIdle: 0.1, halo: 0.1, haloIdle: 0.03, coreIdle: 0.45, errorDim: 0.35, waitPulse: 0.9, idleAgent: 0.55, tether: 0.55, orbit: 0.12, toolBeam: 0.5, ghost: 0.35, memory: 0.9, trail: 0.5, harnessLine: 0.6, harnessFill: 0.07, slabFill: 0.16, layerFill: 0.05, /** Access links when no grant is showing: present but quiet. */ accessIdle: 0.3, shelfDim: 0.3, /** The machine's ring and the quiet drops from each tool down to it. */ machine: 0.4, machineDrop: 0.14, /** A pulse along a line at its brightest, and the soft glow round it. */ pulse: 1, pulseHalo: 0.35, /** A harness ring at the moment it is hit, and the rings that spread from it. */ ripple: 1, rippleEcho: 0.7, loopTrack: 0.45, loopTrackIdle: 0.12 },
  /** How strongly an agent shows when the current step is not about it (1 = full strength). */
  dim: 0.3,
  material: { roughness: 0.35, metalness: 0.1 },
  /** Low-effects mode: flat brightness = base + gain x glow strength, capped at 1. */
  lowMode: { base: 0.3, gain: 0.7 },
} as const;
