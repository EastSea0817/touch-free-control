// Fixes from the first usability test (Yurim, 2026-12-11). One test group per fix.
import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS, SETTING_SPECS, stepSetting, setLevel, levelIndex, canTurnOffDwell, mergeSettings, formatSetting } from '../src/core/settings.js';
import { PICKABLE_GESTURES, fireLevel, moveChoices, movesSummary, gestureEmoji } from '../src/input/gestures.js';
import { createDeadband } from '../src/input/smoothing.js';
import { scaleRange, poseToScreen, DEFAULT_RANGE } from '../src/input/headPointer.js';
import { createEyeClick } from '../src/input/eyeClick.js';
import { createInputEngine } from '../src/core/inputEngine.js';
import { createGestureMap } from '../src/core/gestureMap.js';
import { beepPattern } from '../src/ui/feedback.js';

const screen = { width: 1000, height: 800 };
const noHit = () => ({ clickable: false, key: null, risk: 'normal', role: null });
const button = () => ({ clickable: true, key: 'b1', risk: 'normal', role: null });

describe('cursor: calmer and steadier (tester: "too sensitive")', () => {
  it('defaults are slower and smoother than before, with a dead zone', () => {
    expect(DEFAULT_SETTINGS.cursorSpeed).toBeLessThan(1.2);
    expect(DEFAULT_SETTINGS.smoothing).toBeGreaterThan(0.5);
    expect(DEFAULT_SETTINGS.deadbandPx).toBeGreaterThan(0);
  });

  it('dead zone: small wobble does not move the cursor, a real move does (no jump)', () => {
    const d = createDeadband(6);
    expect(d.filter({ x: 100, y: 100 })).toEqual({ x: 100, y: 100 });
    expect(d.filter({ x: 104, y: 103 })).toEqual({ x: 100, y: 100 }); // 5 px wobble
    const p = d.filter({ x: 120, y: 100 });
    expect(p.x).toBeCloseTo(114); // follows, staying 6 px behind
    expect(p.y).toBeCloseTo(100);
  });

  it('engine: a still head with tiny jitter keeps the cursor still on a button', () => {
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, dwellEnabled: false }, screen, hitTest: button });
    let out;
    for (let t = 0; t < 2000; t += 33) out = engine.process({ t, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: {} }, hand: null });
    const rest = out.cursor;
    let maxMove = 0;
    for (let t = 2000; t < 4000; t += 33) {
      const j = (t / 33) % 2 ? 0.002 : -0.002; // tiny head tremor (about 5 px)
      out = engine.process({ t, face: { pose: { yaw: j, pitch: j }, blendshapes: {} }, hand: null });
      maxMove = Math.max(maxMove, Math.hypot(out.cursor.x - rest.x, out.cursor.y - rest.y));
    }
    expect(maxMove).toBeLessThan(1); // the dead zone swallows the tremor
  });

  it('old saved profiles get the calmer speed once; new saves are kept', () => {
    expect(mergeSettings({ cursorSpeed: 1.2, smoothing: 0.5 })).toMatchObject({ cursorSpeed: DEFAULT_SETTINGS.cursorSpeed, smoothing: DEFAULT_SETTINGS.smoothing });
    expect(mergeSettings({ cursorSpeed: 1.4, settingsVersion: 2 }).cursorSpeed).toBe(1.4);
  });
});

describe('looking down needs a smaller nod (hardest move for the neck)', () => {
  it('downEase shrinks only the down side of the range', () => {
    const r = scaleRange(DEFAULT_RANGE, 1, 0.75);
    expect(r.down).toBeCloseTo(-0.09);
    expect(r.up).toBeCloseTo(DEFAULT_RANGE.up);
    expect(r.left).toBeCloseTo(DEFAULT_RANGE.left);
  });
  it('the same small nod goes further down the screen', () => {
    const pose = { yaw: 0, pitch: -0.06 };
    const plain = poseToScreen(pose, scaleRange(DEFAULT_RANGE, 1, 1), screen).y;
    const eased = poseToScreen(pose, scaleRange(DEFAULT_RANGE, 1, DEFAULT_SETTINGS.downEase), screen).y;
    expect(eased).toBeGreaterThan(plain + 50);
  });
});

describe('close-eyes click: a sound tells me when to open', () => {
  it('armedNow fires once when the close is long enough, not for a blink', () => {
    const e = createEyeClick({ minMs: 500, maxMs: 1500 });
    const seen = [];
    for (let t = 0; t <= 800; t += 50) seen.push(e.update(true, t).armedNow);
    expect(seen.filter(Boolean).length).toBe(1);
    expect(e.update(false, 850).fired).toBe(true);
    const blink = createEyeClick({ minMs: 500, maxMs: 1500 });
    let any = false;
    for (let t = 0; t <= 200; t += 50) any = any || blink.update(true, t).armedNow;
    expect(any).toBe(false);
  });

  it('the engine sends one eyeArmed action, then the click on opening', () => {
    const s = { ...DEFAULT_SETTINGS, faceClickEnabled: true, faceClickGesture: 'eyesShut', dwellEnabled: false };
    const engine = createInputEngine({ settings: s, screen, hitTest: button });
    const shut = { eyeBlinkLeft: 0.9, eyeBlinkRight: 0.9 };
    const open = { eyeBlinkLeft: 0.05, eyeBlinkRight: 0.05 };
    const types = [];
    for (let t = 0; t < 500; t += 33) engine.process({ t, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: open }, hand: null });
    for (let t = 500; t < 1400; t += 33) types.push(...engine.process({ t, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: shut }, hand: null }).actions.map((a) => a.type));
    types.push(...engine.process({ t: 1420, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: open }, hand: null }).actions.map((a) => a.type));
    expect(types.filter((x) => x === 'eyeArmed').length).toBe(1);
    expect(types).toContain('click');
  });

  it('the "open now" sound and the pause sound are clearly different', () => {
    const armed = beepPattern('armed');
    const pause = beepPattern('pause');
    expect(Math.min(...armed.map(([f]) => f))).toBeGreaterThan(Math.max(...pause.map(([f]) => f)) * 2);
    expect(pause[1][0]).toBeLessThan(pause[0][0]); // pause falls, like settling down
  });
});

describe('face moves: touchy ones are stricter, unreliable ones hidden', () => {
  it('mouth-to-side and lower-eyebrows are not offered; the reliable ones are', () => {
    const ids = PICKABLE_GESTURES.map((g) => g.id);
    expect(ids).toEqual(expect.arrayContaining(['jawOpen', 'browInnerUp', 'mouthPucker']));
    expect(ids).not.toContain('mouthSmile'); // hidden after test 2 (not recognised from a normal distance)
    for (const hidden of ['mouthLeft', 'mouthRight', 'browDown']) expect(ids).not.toContain(hidden);
    expect(SETTING_SPECS.find((s) => s.key === 'scrollUpGesture').options.map(([id]) => id)).not.toContain('browDown');
  });

  it('smile needs a big smile; mouth open keeps the user threshold', () => {
    expect(fireLevel('mouthSmile', 0.5)).toBe(0.8);
    expect(fireLevel('mouthPucker', 0.5)).toBe(0.6);
    expect(fireLevel('jawOpen', 0.5)).toBe(0.5);
    expect(fireLevel('mouthSmile', 0.85)).toBe(0.85); // a stricter user setting still wins
  });

  it('a normal smile (0.6) does not scroll; a big smile (0.9) does', () => {
    const run = (level) => {
      const g = createGestureMap({ ...DEFAULT_SETTINGS, scrollUpGesture: 'mouthSmile' });
      let n = 0;
      for (let t = 0; t < 600; t += 33) n += g.update({ mouthSmileLeft: level, mouthSmileRight: level }, t).actions.length;
      return n;
    };
    expect(run(0.6)).toBe(0);
    expect(run(0.9)).toBeGreaterThan(0);
  });

  it('a normal smile does not click when smile is the click move', () => {
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, faceClickGesture: 'mouthSmile', dwellEnabled: false }, screen, hitTest: button });
    let clicks = 0;
    for (let t = 0; t < 1500; t += 33) clicks += engine.process({ t, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: { mouthSmileLeft: 0.65, mouthSmileRight: 0.65 } }, hand: null }).actions.filter((a) => a.type === 'click').length;
    expect(clicks).toBe(0);
  });

  it('every move has an emoji', () => {
    for (const g of PICKABLE_GESTURES) expect(gestureEmoji(g.id)).not.toBe('');
    expect(gestureEmoji('wink')).not.toBe('');
    expect(gestureEmoji('eyesShut')).not.toBe('');
  });
});

describe('one-screen move picker (tester: "set every move in one place")', () => {
  it('lists Off + reliable moves for an extra action and marks moves used elsewhere', () => {
    const s = { ...DEFAULT_SETTINGS, faceClickEnabled: true, faceClickGesture: 'jawOpen', rightClickGesture: 'browInnerUp', scrollDownGesture: '', scrollUpGesture: '' };
    const c = moveChoices(s, 'scrollDownGesture');
    expect(c[0]).toMatchObject({ id: '', label: 'Off', selected: true });
    expect(c.find((x) => x.id === 'jawOpen').taken).toBe(true);
    expect(c.find((x) => x.id === 'browInnerUp').taken).toBe(true);
    expect(c.find((x) => x.id === 'mouthPucker').taken).toBe(false);
  });
  it('keeps a hidden move visible if the user already picked it', () => {
    const c = moveChoices({ ...DEFAULT_SETTINGS, scrollDownGesture: 'browDown' }, 'scrollDownGesture');
    expect(c.find((x) => x.id === 'browDown')).toMatchObject({ selected: true });
  });
  it('click row: "Look and hold" is selected until the user picks a face click (v0.6.4)', () => {
    const c = moveChoices({ ...DEFAULT_SETTINGS, faceClickEnabled: false }, 'faceClickGesture');
    expect(c.filter((x) => x.selected).map((x) => x.id)).toEqual(['']);
    expect(c[0].label).toMatch(/Look and hold/);
    expect(c.map((x) => x.id)).toEqual(expect.arrayContaining(['', 'eyesShut', 'jawOpen']));
  });
  it('status bar line says which move does what', () => {
    const line = movesSummary({ ...DEFAULT_SETTINGS, faceClickEnabled: true, faceClickGesture: 'jawOpen', rightClickGesture: 'browInnerUp', scrollDownGesture: 'mouthPucker' });
    expect(line).toContain('Click');
    expect(line).toContain('Open mouth');
    expect(line).toContain('Right click');
    expect(line).toContain('Scroll down');
    expect(movesSummary({ ...DEFAULT_SETTINGS, faceClickEnabled: false })).toContain('look and hold');
  });
});

describe('settings: 1-5 scale buttons, key settings first', () => {
  it('cursor speed is first and is a 5-step scale with the default in the middle', () => {
    const spec = SETTING_SPECS[0];
    expect(spec.key).toBe('cursorSpeed');
    expect(spec.type).toBe('scale');
    expect(spec.levels).toHaveLength(5);
    expect(levelIndex(spec, DEFAULT_SETTINGS.cursorSpeed)).toBe(2);
    expect(formatSetting(spec, DEFAULT_SETTINGS.cursorSpeed)).toBe('3 of 5');
  });
  it('setLevel picks a level and clamps; stepSetting moves one level', () => {
    expect(setLevel(DEFAULT_SETTINGS, 'cursorSpeed', 0).cursorSpeed).toBe(0.6);
    expect(setLevel(DEFAULT_SETTINGS, 'cursorSpeed', 9).cursorSpeed).toBe(1.4);
    expect(stepSetting(DEFAULT_SETTINGS, 'cursorSpeed', 1).cursorSpeed).toBe(1.2);
    expect(stepSetting({ ...DEFAULT_SETTINGS, cursorSpeed: 1.4 }, 'cursorSpeed', 1).cursorSpeed).toBe(1.4);
  });
  it('the click move comes right after cursor speed', () => {
    expect(SETTING_SPECS[1].key).toBe('faceClickGesture');
  });
});

describe('hold-still click is the safety net', () => {
  it('is on by default', () => {
    expect(DEFAULT_SETTINGS.dwellEnabled).toBe(true);
  });
  it('cannot be switched off while no face move is picked (no way to click otherwise)', () => {
    const s = { ...DEFAULT_SETTINGS, faceClickEnabled: false, dwellEnabled: true };
    expect(canTurnOffDwell(s)).toBe(false);
    expect(stepSetting(s, 'dwellEnabled').dwellEnabled).toBe(true);
    const picked = { ...s, faceClickEnabled: true };
    expect(stepSetting(picked, 'dwellEnabled').dwellEnabled).toBe(false);
  });
});

describe('confirm question stays long enough to read', () => {
  it('waits 10 s before cancelling', () => {
    expect(DEFAULT_SETTINGS.confirmTimeoutMs).toBeGreaterThanOrEqual(10000);
  });
});
