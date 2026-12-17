import { beforeEach, describe, expect, it } from 'vitest';
import { useSettings } from './settingsStore';

const state = () => useSettings.getState();
beforeEach(() => useSettings.setState({ effectsMode: 'full', userChoseEffects: false, autoSwitched: false }));

describe('low-effects mode', () => {
  it('can be switched on automatically, and says that it was', () => {
    state().switchToLowAutomatically();
    expect(state()).toMatchObject({ effectsMode: 'low', autoSwitched: true });
  });

  it('is never switched automatically once the learner has chosen for themselves', () => {
    state().toggleLowEffects();
    state().toggleLowEffects();
    expect(state().effectsMode).toBe('full');
    state().switchToLowAutomatically();
    expect(state()).toMatchObject({ effectsMode: 'full', autoSwitched: false });
  });

  it('lets the learner switch back after an automatic switch, and then leaves it alone', () => {
    state().switchToLowAutomatically();
    state().toggleLowEffects();
    expect(state()).toMatchObject({ effectsMode: 'full', autoSwitched: false });
    state().switchToLowAutomatically();
    expect(state().effectsMode).toBe('full');
  });
});
