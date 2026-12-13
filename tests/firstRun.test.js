import { describe, it, expect } from 'vitest';
import { SETUP_STEPS, stepLabel, nextStep, shouldAutoStart, launchSettings } from '../src/desktop/firstRun.js';
import { DEFAULT_SETTINGS, mergeSettings } from '../src/core/settings.js';

describe('first run: Nohands never takes over the mouse by surprise', () => {
  it('a new user is never auto-started', () => {
    expect(shouldAutoStart({ onboarded: false, startOnLaunch: true })).toBe(false);
    expect(shouldAutoStart({ onboarded: false, startOnLaunch: false })).toBe(false);
  });
  it('after setup it still waits, unless "Start Nohands when the app opens" is on', () => {
    expect(shouldAutoStart({ onboarded: true, startOnLaunch: false })).toBe(false);
    expect(shouldAutoStart({ onboarded: true, startOnLaunch: true })).toBe(true);
  });
  it('auto-start is off by default, also for profiles saved by older versions', () => {
    expect(DEFAULT_SETTINGS.startOnLaunch).toBe(false);
    expect(mergeSettings({ cursorSpeed: 1 }).startOnLaunch).toBe(false);
  });
});

describe('first run: setup path', () => {
  it('goes guide -> camera -> head range -> click -> speed & start', () => {
    expect(SETUP_STEPS).toEqual(['guide', 'camera', 'range', 'click', 'speed']);
    const path = ['guide'];
    while (nextStep(path.at(-1))) path.push(nextStep(path.at(-1)));
    expect(path).toEqual(SETUP_STEPS);
  });
  it('labels each step "Step n of 5" and nothing else', () => {
    expect(stepLabel('guide')).toBe('Step 1 of 5');
    expect(stepLabel('speed')).toBe('Step 5 of 5');
    expect(stepLabel('insights')).toBe('');
    expect(nextStep('insights')).toBeNull();
  });
  it('a new user starts with look-and-hold click (v0.6.4); a returning user keeps their choice', () => {
    const fresh = launchSettings({ ...DEFAULT_SETTINGS, faceClickEnabled: true, faceClickGesture: 'wink', dwellEnabled: false }, false);
    expect(fresh.faceClickEnabled).toBe(false);
    expect(fresh.dwellEnabled).toBe(true);
    const back = launchSettings({ ...DEFAULT_SETTINGS, faceClickEnabled: true, faceClickGesture: 'wink' }, true);
    expect(back.faceClickGesture).toBe('wink');
    expect(back.faceClickEnabled).toBe(true);
  });
});

describe('click choice', () => {
  it('look-and-hold is pre-selected, so the click step is never blocked (v0.6.4)', async () => {
    const { clickChoiceMade } = await import('../src/desktop/firstRun.js');
    expect(clickChoiceMade(launchSettings(DEFAULT_SETTINGS, false))).toBe(true);
    expect(clickChoiceMade({ ...DEFAULT_SETTINGS, faceClickEnabled: true, faceClickGesture: 'jawOpen', dwellEnabled: false })).toBe(true);
    expect(clickChoiceMade({ ...DEFAULT_SETTINGS, faceClickEnabled: false, dwellEnabled: false })).toBe(false);
  });
});
