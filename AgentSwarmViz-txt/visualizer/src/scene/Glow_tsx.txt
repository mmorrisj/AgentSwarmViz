import { useMemo } from 'react';
import { Color } from 'three';
import { look } from '../theme';
import { useEffectsSettings } from '../ui/settingsStore';

interface GlowProps {
  colour: string;
  /** Emissive strength. Above 1 is picked up by bloom in full mode. */
  strength?: number;
  opacity?: number;
}

/**
 * The one material used for every emissive element. In full mode it is lit
 * and glows; in low-effects mode it is flat colour, with brightness standing
 * in for glow so that dim and bright elements still read differently.
 */
export function Glow({ colour, strength = look.glow.active, opacity = 1 }: GlowProps) {
  const { litMaterials } = useEffectsSettings();
  const flat = useMemo(() => {
    const { base, gain } = look.lowMode;
    return new Color(colour).multiplyScalar(Math.min(1, base + gain * strength));
  }, [colour, strength]);
  const transparent = opacity < 1;

  return litMaterials ? (
    <meshStandardMaterial
      color={colour}
      emissive={colour}
      emissiveIntensity={strength}
      roughness={look.material.roughness}
      metalness={look.material.metalness}
      transparent={transparent}
      opacity={opacity}
      depthWrite={!transparent}
      toneMapped={false}
    />
  ) : (
    <meshBasicMaterial color={flat} transparent={transparent} opacity={opacity} depthWrite={!transparent} toneMapped={false} />
  );
}
