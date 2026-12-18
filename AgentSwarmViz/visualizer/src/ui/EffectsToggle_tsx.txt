import { useSettings } from './settingsStore';

/** Turns low-effects mode on or off. Shown as a tick box so the state is not colour alone. */
export function EffectsToggle() {
  const low = useSettings((s) => s.effectsMode === 'low');
  const toggle = useSettings((s) => s.toggleLowEffects);
  return (
    <button type="button" className="toggle" role="switch" aria-checked={low} onClick={toggle} title="Use this if the picture is slow or jerky">
      <span className="toggle-box" aria-hidden="true">{low ? '✓' : ''}</span>
      Low-effects mode: {low ? 'on' : 'off'}
    </button>
  );
}
