import { beforeEach, describe, expect, it } from 'vitest';
import { startingMode, useSettings } from './settingsStore';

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

describe('the mode a page starts in', () => {
  it('is full effects when nothing says otherwise', () => {
    expect(startingMode('', null)).toEqual({ effectsMode: 'full', userChoseEffects: false });
  });

  it('follows ?low=1 in the address, as the learner’s own choice', () => {
    expect(startingMode('?low=1', 'full')).toEqual({ effectsMode: 'low', userChoseEffects: true });
  });

  it('keeps what the learner chose on an earlier page', () => {
    expect(startingMode('', 'low')).toEqual({ effectsMode: 'low', userChoseEffects: true });
    expect(startingMode('?lesson=2', 'full')).toEqual({ effectsMode: 'full', userChoseEffects: true });
  });

  it('stays in low effects after an automatic switch, so a slow machine is not made slow again on every page', () => {
    expect(startingMode('', 'auto-low')).toEqual({ effectsMode: 'low', userChoseEffects: false });
  });

  it('ignores a stored value it does not recognise', () => {
    expect(startingMode('', 'banana')).toEqual({ effectsMode: 'full', userChoseEffects: false });
  });
});
