// Fixes from the second usability test (Sayeong, 2026-12-12).
import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/core/settings.js';
import { PICKABLE_GESTURES, moveChoices } from '../src/input/gestures.js';
import { scaleRange, poseToScreen, DEFAULT_RANGE } from '../src/input/headPointer.js';
import { createInputEngine } from '../src/core/inputEngine.js';
import { CALIBRATION_STEPS } from '../src/input/calibration.js';
import { MISSIONS } from '../src/core/missions.js';

const screen = { width: 1000, height: 800 };
const noHit = () => ({ clickable: false, key: null, risk: 'normal', role: null });
const button = () => ({ clickable: true, key: 'b1', risk: 'normal', role: null });
const face = (yaw, pitch) => ({ pose: { yaw, pitch }, blendshapes: {} });

/** Largest cursor move while the head wobbles by +-w after settling. */
function wobble(hitTest, w) {
  const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, dwellEnabled: false }, screen, hitTest });
  let out;
  for (let t = 0; t < 2000; t += 33) out = engine.process({ t, face: face(0, 0), hand: null });
  const rest = out.cursor;
  let max = 0;
  for (let t = 2000; t < 4000; t += 33) {
    const j = (t / 33) % 2 ? w : -w;
    out = engine.process({ t, face: face(j, 0), hand: null });
    max = Math.max(max, Math.hypot(out.cursor.x - rest.x, out.cursor.y - rest.y));
  }
  return max;
}

describe('sticky buttons (tester: "clickable things could pull the cursor more")', () => {
  it('the same head wobble moves the cursor off a button less than on empty space', () => {
    expect(DEFAULT_SETTINGS.stickyPx).toBeGreaterThan(DEFAULT_SETTINGS.deadbandPx);
    const free = wobble(noHit, 0.006);
    const held = wobble(button, 0.006);
    expect(free).toBeGreaterThan(3);
    expect(held).toBeLessThan(1);
  });
  it('a real head turn still leaves the button', () => {
    let over = true;
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, dwellEnabled: false }, screen, hitTest: () => (over ? button() : noHit()) });
    let out;
    for (let t = 0; t < 2000; t += 33) out = engine.process({ t, face: face(0, 0), hand: null });
    const start = out.cursor.x;
    for (let t = 2000; t < 3500; t += 33) {
      out = engine.process({ t, face: face(0.09, 0), hand: null });
      over = Math.abs(out.cursor.x - start) < 40;
    }
    expect(out.cursor.x - start).toBeGreaterThan(150);
  });
});

describe('top corners need a smaller head tilt (chin hurt at the top corners)', () => {
  it('upEase shrinks only the up side', () => {
    const r = scaleRange(DEFAULT_RANGE, 1, 1, 0.85);
    expect(r.up).toBeCloseTo(DEFAULT_RANGE.up * 0.85);
    expect(r.down).toBeCloseTo(DEFAULT_RANGE.down);
  });
  it('the default reaches higher with the same tilt', () => {
    const pose = { yaw: 0, pitch: 0.08 };
    const plain = poseToScreen(pose, scaleRange(DEFAULT_RANGE, 1), screen).y;
    const eased = poseToScreen(pose, scaleRange(DEFAULT_RANGE, 1, 1, DEFAULT_SETTINGS.upEase), screen).y;
    expect(eased).toBeLessThan(plain - 20);
  });
});

describe('calibration shows where to look', () => {
  it('every step has a direction arrow', () => {
    for (const s of CALIBRATION_STEPS) expect(s.arrow).toBeTruthy();
    expect(new Set(CALIBRATION_STEPS.map((s) => s.arrow)).size).toBe(CALIBRATION_STEPS.length);
  });
});

describe('face moves after test 2', () => {
  it('big smile is no longer offered, but a saved smile still shows', () => {
    expect(PICKABLE_GESTURES.map((g) => g.id)).not.toContain('mouthSmile');
    expect(moveChoices({ ...DEFAULT_SETTINGS, scrollUpGesture: 'mouthSmile' }, 'scrollUpGesture').find((c) => c.id === 'mouthSmile').selected).toBe(true);
  });
  it('the eyebrow hint warns that hair can hide the brows', () => {
    expect(PICKABLE_GESTURES.find((g) => g.id === 'browInnerUp').hint).toMatch(/hair/i);
  });
});

describe('scroll hunt says to click the cat', () => {
  it('task text says CLICK', () => {
    expect(MISSIONS.find((m) => m.id === 'scroll').task).toMatch(/CLICK the cat/);
  });
});
