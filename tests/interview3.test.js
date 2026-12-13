// Fixes from the third usability test (Sangyeol, 2026-12-12): small eyes
// were read as "closed", so Nohands paused by itself; he could not wink.
import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS, SETTING_SPECS } from '../src/core/settings.js';
import { moveChoices } from '../src/input/gestures.js';
import { createEyeBaseline, eyesClosedNow } from '../src/input/faceClick.js';
import { createInputEngine } from '../src/core/inputEngine.js';

const screen = { width: 1000, height: 800 };
const noHit = () => ({ clickable: false, key: null, risk: 'normal', role: null });
const eyes = (v, extra = {}) => ({ pose: { yaw: 0, pitch: 0 }, blendshapes: { eyeBlinkLeft: v, eyeBlinkRight: v, ...extra } });

function run(engine, from, to, frame) {
  const types = [];
  for (let t = from; t < to; t += 33) types.push(...engine.process({ t, face: frame(t), hand: null }).actions.map((a) => a.type));
  return types;
}

describe('personal eyes-closed line (small eyes)', () => {
  it('learns a high open-eye score and moves the line above it', () => {
    const b = createEyeBaseline();
    for (let i = 0; i < 300; i++) b.update(0.5, 0.55);
    expect(b.threshold(0.55)).toBeCloseTo(0.62, 2); // margin 0.12 (Dec 13: 0.25 + cap 0.8 put the line out of reach)
  });
  it('stays at the setting for normal eyes, and a close does not teach it', () => {
    const b = createEyeBaseline();
    for (let i = 0; i < 300; i++) b.update(0.08, 0.55);
    for (let i = 0; i < 100; i++) b.update(0.95, 0.55);
    expect(b.threshold(0.55)).toBe(0.55);
  });
  it('Ben, Dec 13: open eyes read ~0.61 (looking down); a real close (~0.78) still pauses', () => {
    const b = createEyeBaseline();
    for (let i = 0; i < 300; i++) b.update(0.61, 0.55);
    const thr = b.threshold(0.55);
    expect(thr).toBeLessThanOrEqual(0.72);
    expect(eyesClosedNow({ eyeBlinkLeft: 0.82, eyeBlinkRight: 0.78, browInnerUp: 0.1 }, thr)).toBe(true);
    expect(eyesClosedNow({ eyeBlinkLeft: 0.7, eyeBlinkRight: 0.61, browInnerUp: 0.1 }, thr)).toBe(false);
  });
  it('Ben, Dec 13: a close that wobbles around the line, with brows a bit up, still pauses', () => {
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS }, screen, hitTest: noHit });
    run(engine, 0, 8000, () => ({ pose: { yaw: 0, pitch: 0 }, blendshapes: { eyeBlinkLeft: 0.7, eyeBlinkRight: 0.61, browInnerUp: 0.2 } }));
    let i = 0;
    const close = run(engine, 8000, 11000, () => {
      i += 1;
      const v = i % 7 === 0 ? 0.68 : 0.8; // one frame in seven dips under the line
      return { pose: { yaw: 0, pitch: 0 }, blendshapes: { eyeBlinkLeft: v, eyeBlinkRight: v, browInnerUp: 0.55 } };
    });
    expect(close).toContain('paused');
  });
  it('raised eyebrows never count as closed eyes', () => {
    expect(eyesClosedNow({ eyeBlinkLeft: 0.7, eyeBlinkRight: 0.7, browInnerUp: 0.8 }, 0.55)).toBe(false);
    expect(eyesClosedNow({ eyeBlinkLeft: 0.7, eyeBlinkRight: 0.7, browInnerUp: 0.1 }, 0.55)).toBe(true);
  });

  it('engine: open small eyes (score wobbling 0.45-0.6) do not pause; a real close still does', () => {
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, dwellEnabled: false }, screen, hitTest: noHit });
    // ~10 s of open but narrow eyes
    const open = run(engine, 0, 10000, (t) => eyes(0.45 + 0.15 * Math.abs(Math.sin(t / 700))));
    expect(open).not.toContain('paused');
    // a real 2.5 s close
    const close = run(engine, 10000, 12500, () => eyes(0.95));
    expect(close).toContain('paused');
  });

  it('engine: eyes that always score 0.6 when open (above the old 0.55 line) do not pause', () => {
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, dwellEnabled: false }, screen, hitTest: noHit });
    expect(run(engine, 0, 10000, () => eyes(0.6))).not.toContain('paused');
    expect(run(engine, 10000, 12500, () => eyes(0.95))).toContain('paused');
  });

  it('engine: raising the eyebrows for 3 s does not pause', () => {
    const engine = createInputEngine({ settings: { ...DEFAULT_SETTINGS, dwellEnabled: false }, screen, hitTest: noHit });
    run(engine, 0, 2000, () => eyes(0.1));
    expect(run(engine, 2000, 5000, () => eyes(0.7, { browInnerUp: 0.8 }))).not.toContain('paused');
  });
});

describe('wink left the pick lists (many people cannot wink)', () => {
  it('not offered for clicking, in Settings or the move picker', () => {
    expect(SETTING_SPECS.find((s) => s.key === 'faceClickGesture').options.map(([id]) => id)).not.toContain('wink');
    expect(moveChoices({ ...DEFAULT_SETTINGS, faceClickGesture: 'jawOpen' }, 'faceClickGesture').map((c) => c.id)).not.toContain('wink');
  });
});
