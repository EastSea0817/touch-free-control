import { describe, it, expect } from 'vitest';
import { createInputEngine } from '../src/core/inputEngine.js';
import { DEFAULT_SETTINGS, LOW_MOVEMENT, motionSettings, mergeSettings } from '../src/core/settings.js';

const screen = { width: 1000, height: 800 };
const noHit = () => ({ clickable: false, key: null, risk: 'normal' });

// Look straight ahead for a second (sets the centre), then turn a little right.
function cursorAfterSmallTurn(settings) {
  const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, smoothing: 0, deadbandPx: 0, ...settings }, screen, hitTest: noHit });
  let out;
  for (let t = 0; t < 1000; t += 33) out = engine.process({ t, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: {} }, hand: null });
  for (let t = 1000; t < 4000; t += 33) out = engine.process({ t, face: { pose: { yaw: 0.04, pitch: 0 }, blendshapes: {} }, hand: null });
  return out.cursor.x - screen.width / 2;
}

describe('low-movement mode', () => {
  it('is off by default and saved settings keep it', () => {
    expect(DEFAULT_SETTINGS.lowMovement).toBe(false);
    expect(mergeSettings({ lowMovement: true }).lowMovement).toBe(true);
  });

  it('the same small head turn moves the cursor further', () => {
    const normal = cursorAfterSmallTurn({ lowMovement: false });
    const low = cursorAfterSmallTurn({ lowMovement: true });
    expect(normal).toBeGreaterThan(0);
    expect(low / normal).toBeCloseTo(LOW_MOVEMENT.gain, 1);
  });

  it('adds steadier smoothing and a wider dwell circle, and leaves other settings alone', () => {
    const m = motionSettings({ ...DEFAULT_SETTINGS, lowMovement: true, smoothing: 0.2 });
    expect(m.smoothing).toBe(LOW_MOVEMENT.minSmoothing);
    expect(m.dwellRadiusPx).toBeGreaterThan(DEFAULT_SETTINGS.dwellRadiusPx);
    expect(motionSettings({ ...DEFAULT_SETTINGS, smoothing: 0.9, lowMovement: true }).smoothing).toBe(0.9);
    expect(motionSettings(DEFAULT_SETTINGS)).toEqual({ cursorSpeed: DEFAULT_SETTINGS.cursorSpeed, smoothing: DEFAULT_SETTINGS.smoothing, dwellRadiusPx: DEFAULT_SETTINGS.dwellRadiusPx });
  });

  // Windows webcam test 2026-12-10: at speed 0.8 I had to turn my head too far.
  it('default speed is calmer than 1.2 (first tester: too sensitive) but still reaches the edge', () => {
    expect(DEFAULT_SETTINGS.cursorSpeed).toBeGreaterThan(0.8);
    expect(DEFAULT_SETTINGS.cursorSpeed).toBeLessThan(1.2);
    const edgeAt = (cursorSpeed) => {
      const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, smoothing: 0, cursorSpeed }, screen, hitTest: noHit });
      let out;
      for (let t = 0; t < 1000; t += 33) out = engine.process({ t, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: {} }, hand: null });
      for (let t = 1000; t < 4000; t += 33) out = engine.process({ t, face: { pose: { yaw: 0.18, pitch: 0 }, blendshapes: {} }, hand: null });
      return out.cursor.x;
    };
    // (the dead zone keeps the cursor up to deadbandPx behind the target)
    expect(edgeAt(DEFAULT_SETTINGS.cursorSpeed)).toBeGreaterThanOrEqual(screen.width - DEFAULT_SETTINGS.deadbandPx - 2);
    expect(edgeAt(0.8)).toBeLessThan(screen.width - 50);
  });

  it('can be switched on while running (configure)', () => {
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, smoothing: 0, deadbandPx: 0 }, screen, hitTest: noHit });
    for (let t = 0; t < 1000; t += 33) engine.process({ t, face: { pose: { yaw: 0, pitch: 0 }, blendshapes: {} }, hand: null });
    engine.configure({ lowMovement: true });
    let out;
    for (let t = 1000; t < 4000; t += 33) out = engine.process({ t, face: { pose: { yaw: 0.04, pitch: 0 }, blendshapes: {} }, hand: null });
    expect(out.cursor.x - 500).toBeCloseTo(cursorAfterSmallTurn({ lowMovement: true }), 0);
  });
});
