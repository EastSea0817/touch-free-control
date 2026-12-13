import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS, SETTING_SPECS, stepSetting, formatSetting, mergeSettings, applySettingsPatch } from '../src/core/settings.js';

describe('settings steps (used by the − / + buttons)', () => {
  it('every spec points at a real setting', () => {
    for (const s of SETTING_SPECS) expect(DEFAULT_SETTINGS).toHaveProperty(s.key);
  });

  it('steps numbers and clamps to the range', () => {
    let s = { ...DEFAULT_SETTINGS, winkHoldMs: 2800 };
    s = stepSetting(s, 'winkHoldMs', 1);
    expect(s.winkHoldMs).toBe(3000);
    s = stepSetting(s, 'winkHoldMs', 1);
    expect(s.winkHoldMs).toBe(3000);
    s = stepSetting({ ...DEFAULT_SETTINGS, eyesPauseHoldMs: 1000 }, 'eyesPauseHoldMs', -1);
    expect(s.eyesPauseHoldMs).toBe(1000);
  });

  it('avoids floating point noise', () => {
    const s = stepSetting({ ...DEFAULT_SETTINGS, faceClickOn: 0.5 }, 'faceClickOn', 1);
    expect(s.faceClickOn).toBe(0.55);
  });

  it('keeps the release threshold below the click threshold', () => {
    const s = stepSetting({ ...DEFAULT_SETTINGS, faceClickOn: 0.3 }, 'faceClickOn', -1);
    expect(s.faceClickOff).toBeLessThan(s.faceClickOn);
  });

  it('toggles booleans and cycles choices', () => {
    expect(stepSetting(DEFAULT_SETTINGS, 'sound').sound).toBe(!DEFAULT_SETTINGS.sound);
    // the list has only the reliable moves (pucker last); it wraps around at the ends
    const a = stepSetting({ ...DEFAULT_SETTINGS, faceClickGesture: 'mouthPucker' }, 'faceClickGesture', 1);
    expect(a.faceClickGesture).toBe(''); // "Look and hold" first (v0.6.4); wink left the list after test 3
    const b = stepSetting({ ...DEFAULT_SETTINGS, faceClickGesture: '' }, 'faceClickGesture', -1);
    expect(b.faceClickGesture).toBe('mouthPucker');
    // extra actions skip moves that are already taken (never two actions on one move)
    const c = stepSetting({ ...DEFAULT_SETTINGS, faceClickEnabled: true, faceClickGesture: 'jawOpen', rightClickGesture: '', scrollDownGesture: '', scrollUpGesture: '' }, 'rightClickGesture', 1);
    expect(c.rightClickGesture).toBe('browInnerUp');
  });

  it('does not change the original object and ignores unknown keys', () => {
    const before = { ...DEFAULT_SETTINGS };
    stepSetting(before, 'dwellMs', 1);
    expect(before).toEqual(DEFAULT_SETTINGS);
    expect(stepSetting(before, 'nope', 1)).toBe(before);
  });

  it('formats values for the screen', () => {
    const spec = (k) => SETTING_SPECS.find((s) => s.key === k);
    expect(formatSetting(spec('winkHoldMs'), 1500)).toBe('1.50 s');
    expect(formatSetting(spec('sound'), true)).toBe('On');
    expect(formatSetting(spec('faceClickGesture'), 'jawOpen')).toBe('Open mouth');
    expect(formatSetting(spec('scrollDownGesture'), '')).toBe('Off');
  });

  it('mergeSettings keeps defaults for missing or wrongly typed values', () => {
    expect(mergeSettings({ dwellMs: 900, sound: 'yes' })).toEqual({ ...DEFAULT_SETTINGS, dwellMs: 900 });
  });
});

describe('applySettingsPatch', () => {
  it('picking a click move turns the face click on', () => {
    const s = applySettingsPatch({ ...DEFAULT_SETTINGS, faceClickEnabled: false }, { faceClickGesture: 'browInnerUp' });
    expect(s).toMatchObject({ faceClickGesture: 'browInnerUp', faceClickEnabled: true });
  });
  it('other changes leave the face click as it was', () => {
    expect(applySettingsPatch({ ...DEFAULT_SETTINGS, faceClickEnabled: false }, { dwellMs: 1400 }).faceClickEnabled).toBe(false);
  });
});
