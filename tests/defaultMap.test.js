// v0.6.4 default face map (Ben, 2026-12-13), from the first run, web and desktop:
//   click        = look and hold (dwell) only, no face click
//   right click  = pucker lips (mouthPucker)
//   scroll down  = open mouth (jawOpen, the jaw goes down)
//   scroll up    = raise eyebrows (browInnerUp)
import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS, SETTINGS_VERSION, mergeSettings, applySettingsPatch, canTurnOffDwell } from '../src/core/settings.js';
import { createInputEngine } from '../src/core/inputEngine.js';
import { moveChoices, takenGestures, movesSummary } from '../src/input/gestures.js';
import { abilities } from '../src/core/missions.js';
import { launchSettings, clickChoiceMade } from '../src/desktop/firstRun.js';
import { gestureMeters, clickIntent } from '../src/desktop/meters.js';

const screen = { width: 1000, height: 800 };
const button = () => ({ clickable: true, key: 'b1', risk: 'normal', role: null });

function engine(extra = {}, hitTest = button) {
  return createInputEngine({ settings: { ...DEFAULT_SETTINGS, smoothing: 0, ...extra }, screen, hitTest });
}
const frame = (t, blendshapes = {}, pitch = 0) => ({ t, face: { pose: { yaw: 0, pitch }, blendshapes }, hand: null });
function run(e, from, to, bs, pitch = 0) {
  const acts = [];
  let out;
  for (let t = from; t < to; t += 33) {
    out = e.process(frame(t, bs, pitch));
    acts.push(...out.actions);
  }
  return { acts, out };
}

describe('default map', () => {
  it('click = look and hold only; pucker / open mouth / raise eyebrows do the rest', () => {
    expect(DEFAULT_SETTINGS.faceClickEnabled).toBe(false);
    expect(DEFAULT_SETTINGS.faceClickGesture).toBe('');
    expect(DEFAULT_SETTINGS.dwellEnabled).toBe(true);
    expect(DEFAULT_SETTINGS.rightClickGesture).toBe('mouthPucker');
    expect(DEFAULT_SETTINGS.scrollDownGesture).toBe('jawOpen');
    expect(DEFAULT_SETTINGS.scrollUpGesture).toBe('browInnerUp');
  });

  it('a brand-new profile gets the default map, and look-and-hold cannot be switched off', () => {
    const s = mergeSettings(null);
    expect(s).toMatchObject({ faceClickEnabled: false, dwellEnabled: true, rightClickGesture: 'mouthPucker', scrollDownGesture: 'jawOpen', scrollUpGesture: 'browInnerUp' });
    expect(canTurnOffDwell(s)).toBe(false);
  });

  it('the defaults do not clash: no move is "taken" twice', () => {
    expect([...takenGestures(DEFAULT_SETTINGS)].sort()).toEqual(['browInnerUp', 'jawOpen', 'mouthPucker']);
    const click = moveChoices(DEFAULT_SETTINGS, 'faceClickGesture');
    expect(click.filter((c) => c.selected).map((c) => c.id)).toEqual(['']);
    const down = moveChoices(DEFAULT_SETTINGS, 'scrollDownGesture');
    expect(down.find((c) => c.selected).id).toBe('jawOpen');
    expect(down.find((c) => c.id === 'jawOpen').taken).toBe(false);
    expect(down.find((c) => c.id === 'mouthPucker').taken).toBe(true);
  });

  it('the status bar names every default move', () => {
    const line = movesSummary(DEFAULT_SETTINGS);
    expect(line).toMatch(/look and hold/);
    expect(line).toMatch(/Right click .* Pucker lips/);
    expect(line).toMatch(/Scroll down .* Open mouth/);
    expect(line).toMatch(/Scroll up .* Raise eyebrows/);
  });

  it('picking "Look and hold" in Settings turns the face click off and keeps dwell on', () => {
    const withFace = applySettingsPatch(DEFAULT_SETTINGS, { faceClickGesture: 'eyesShut' });
    expect(withFace.faceClickEnabled).toBe(true);
    const back = applySettingsPatch({ ...withFace, dwellEnabled: false }, { faceClickGesture: '' });
    expect(back.faceClickEnabled).toBe(false);
    expect(back.dwellEnabled).toBe(true);
  });

  it('practice missions: right click and scroll work from the start', () => {
    expect(abilities(DEFAULT_SETTINGS)).toEqual({ right: true, scroll: true });
  });
});

describe('migration of saved profiles (settings version 3)', () => {
  it('fills right click / scroll that were Off with the new defaults', () => {
    const s = mergeSettings({ settingsVersion: 2, faceClickEnabled: false, rightClickGesture: '', scrollDownGesture: '', scrollUpGesture: '' });
    expect(s).toMatchObject({ rightClickGesture: 'mouthPucker', scrollDownGesture: 'jawOpen', scrollUpGesture: 'browInnerUp', settingsVersion: SETTINGS_VERSION });
  });

  it('keeps every move the user chose, and never takes their click move', () => {
    const s = mergeSettings({ settingsVersion: 2, faceClickEnabled: true, faceClickGesture: 'jawOpen', rightClickGesture: 'browInnerUp', scrollDownGesture: '', scrollUpGesture: '' });
    expect(s.faceClickGesture).toBe('jawOpen'); // their click stays
    expect(s.faceClickEnabled).toBe(true);
    expect(s.rightClickGesture).toBe('browInnerUp'); // their choice stays
    expect(s.scrollDownGesture).toBe(''); // jawOpen is their click
    expect(s.scrollUpGesture).toBe(''); // browInnerUp is their right click
  });

  it('runs once: a version-3 profile with scroll Off stays Off', () => {
    const s = mergeSettings({ settingsVersion: 3, scrollDownGesture: '' });
    expect(s.scrollDownGesture).toBe('');
  });

  it('does not reset cursor speed again for version-2 profiles', () => {
    expect(mergeSettings({ settingsVersion: 2, cursorSpeed: 1.4 }).cursorSpeed).toBe(1.4);
  });

  it('no face click saved -> look-and-hold is forced on (it is the only click)', () => {
    expect(mergeSettings({ settingsVersion: 2, faceClickEnabled: false, dwellEnabled: false }).dwellEnabled).toBe(true);
  });
});

describe('engine with the default map', () => {
  it('holding still on a button clicks (look and hold); no face move clicks', () => {
    const e = engine();
    const { acts } = run(e, 0, 1600, {});
    expect(acts.filter((a) => a.type === 'click' && a.button !== 'right').length).toBe(1);
    expect(acts[0].source ?? 'dwell').toBeDefined();
  });

  it('pucker held = one right click', () => {
    const e = engine({ dwellEnabled: false });
    run(e, 0, 300, {});
    const { acts } = run(e, 300, 1300, { mouthPucker: 0.9 });
    expect(acts.filter((a) => a.type === 'click' && a.button === 'right').length).toBe(1);
  });

  it('open mouth held = scroll down; raised eyebrows held = scroll up', () => {
    const e = engine({ dwellEnabled: false });
    run(e, 0, 300, {});
    const down = run(e, 300, 900, { jawOpen: 0.8 }).acts.filter((a) => a.type === 'scroll');
    expect(down.length).toBeGreaterThanOrEqual(1);
    expect(down.every((a) => a.dir === 1)).toBe(true);
    run(e, 900, 1500, {});
    const up = run(e, 1500, 2100, { browInnerUpLeft: 0.8, browInnerUpRight: 0.8, browInnerUp: 0.8 }).acts.filter((a) => a.type === 'scroll');
    expect(up.length).toBeGreaterThanOrEqual(1);
    expect(up.every((a) => a.dir === -1)).toBe(true);
  });

  it('talking (short mouth openings) never scrolls', () => {
    const e = engine({ dwellEnabled: false });
    const acts = [];
    // 6 s of syllables: mouth open 0.7 for ~200 ms, closed ~130 ms
    for (let t = 0; t < 6000; t += 33) {
      const open = t % 330 < 200;
      acts.push(...e.process(frame(t, { jawOpen: open ? 0.7 : 0.1 })).actions);
    }
    expect(acts.filter((a) => a.type === 'scroll')).toEqual([]);
  });

  it('opening the mouth to scroll does not drag the cursor (the head nods)', () => {
    const e = engine({ dwellEnabled: false }, () => null);
    const still = run(e, 0, 1300, {}, 0).out.cursor;
    // mouth opens and the head nods down a little at the same time
    const during = run(e, 1300, 2000, { jawOpen: 0.8 }, -0.06).out.cursor;
    expect(during.y).toBeCloseTo(still.y, 3);
    // mouth closed again: the cursor follows the head
    const after = run(e, 2000, 3000, { jawOpen: 0.02 }, -0.06).out.cursor;
    expect(after.y).not.toBeCloseTo(still.y, 0);
  });

  it('talking (short jaw bursts) does not freeze the cursor while the head moves (Ben, Dec 13 stutter)', () => {
    const e = engine({ dwellEnabled: false }, () => null);
    run(e, 0, 1300, {}, 0);
    const ys = [];
    for (let t = 1300, i = 0; t < 2600; t += 33, i++) {
      const talking = i % 6 < 3 ? { jawOpen: 0.8 } : { jawOpen: 0.05 }; // ~100 ms open, ~100 ms closed
      const pitch = -0.002 * i; // head slowly nods down the whole time
      ys.push(e.process(frame(t, talking, pitch)).cursor.y);
    }
    // the cursor never stands still for more than one frame in a row
    let longestStill = 0;
    let still = 0;
    for (let i = 1; i < ys.length; i++) {
      still = Math.abs(ys[i] - ys[i - 1]) < 1e-6 ? still + 1 : 0;
      longestStill = Math.max(longestStill, still);
    }
    expect(longestStill).toBeLessThanOrEqual(1);
  });

  it('no look-and-hold click while a scroll move is held on a button', () => {
    const e = engine();
    const { acts } = run(e, 0, 3000, { jawOpen: 0.8 });
    expect(acts.filter((a) => a.type === 'click' && a.button !== 'right')).toEqual([]);
    expect(acts.filter((a) => a.type === 'scroll').length).toBeGreaterThan(0);
  });
});

describe('desktop first run (v0.6.4)', () => {
  it('a new desktop user starts with look-and-hold, and the click step is not blocked', () => {
    const s = launchSettings(mergeSettings(null), false);
    expect(s.faceClickEnabled).toBe(false);
    expect(s.dwellEnabled).toBe(true);
    expect(clickChoiceMade(s)).toBe(true);
  });
  it('no face click = no click meter and no click lock from the face', () => {
    expect(gestureMeters({ jawOpen: 0.9 }, DEFAULT_SETTINGS)).toEqual([]);
    expect(clickIntent({ jawOpen: 0.9 }, DEFAULT_SETTINGS)).toBe(false);
  });
});
