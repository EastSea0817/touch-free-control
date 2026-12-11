import { describe, it, expect } from 'vitest';
import { createEyeClick } from '../src/input/eyeClick.js';
import { createInputEngine } from '../src/core/inputEngine.js';
import { DEFAULT_SETTINGS } from '../src/core/settings.js';
import { assignGesture, takenGestures, gestureLabel, EYES_SHUT } from '../src/input/gestures.js';

// Feed "eyes closed" for closedMs, then open, at ~30 fps. Returns every result.
function closeFor(ec, closedMs, start = 0) {
  const out = [];
  for (let t = start; t < start + closedMs; t += 33) out.push(ec.update(true, t));
  out.push(ec.update(false, start + closedMs));
  return out;
}

describe('eye click (close eyes, then open)', () => {
  it('a normal blink does nothing', () => {
    const r = closeFor(createEyeClick(), 200);
    expect(r.some((x) => x.fired)).toBe(false);
  });

  it('a close of about 0.8 s clicks when the eyes open', () => {
    const r = closeFor(createEyeClick(), 800);
    expect(r.at(-1).fired).toBe(true);
    expect(r.filter((x) => x.fired)).toHaveLength(1);
  });

  it('locks the pointer while the eyes are closed and on the click frame', () => {
    const r = closeFor(createEyeClick(), 800);
    expect(r.every((x) => x.locked)).toBe(true);
  });

  it('a long close (rest / pause) never clicks', () => {
    const r = closeFor(createEyeClick(), 2500);
    expect(r.some((x) => x.fired)).toBe(false);
  });

  it('losing the face for a long time cancels the click', () => {
    const ec = createEyeClick();
    for (let t = 0; t < 600; t += 33) ec.update(true, t);
    for (let t = 600; t < 1200; t += 33) ec.update(null, t);
    expect(ec.update(false, 1200).fired).toBe(false);
  });
});

const screen = { width: 1000, height: 800 };
const button = { clickable: true, key: 'btn', risk: 'normal' };
const pose = (yaw) => ({ yaw, pitch: 0 });
const face = (yaw, eyes) => ({ pose: pose(yaw), blendshapes: { eyeBlinkLeft: eyes, eyeBlinkRight: eyes } });

function engineWithEyes(extra = {}) {
  return createInputEngine({
    settings: { ...DEFAULT_SETTINGS, smoothing: 0, dwellEnabled: false, faceClickEnabled: true, faceClickGesture: EYES_SHUT, ...extra },
    screen,
    hitTest: () => button,
  });
}

describe('engine with "close eyes, then open"', () => {
  it('clicks once, at the spot where the eyes closed', () => {
    const e = engineWithEyes();
    let t = 0;
    for (; t < 1000; t += 33) e.process({ t, face: face(0, 0) }); // centre
    for (; t < 2000; t += 33) e.process({ t, face: face(0.05, 0) }); // move right
    const before = e.cursor.x;
    const clicks = [];
    // eyes shut for 0.8 s while the head drifts (it should not move the pointer)
    for (const end = t + 800; t < end; t += 33) clicks.push(...e.process({ t, face: face(0.1, 0.9) }).actions);
    const out = e.process({ t, face: face(0.1, 0) });
    clicks.push(...out.actions);
    expect(clicks.filter((a) => a.type === 'click')).toHaveLength(1);
    expect(out.cursor.x).toBeCloseTo(before, 0);
  });

  it('closing the eyes for 2 s pauses and does not click', () => {
    const e = engineWithEyes();
    let t = 0;
    for (; t < 1000; t += 33) e.process({ t, face: face(0, 0) });
    const acts = [];
    for (const end = t + 2300; t < end; t += 33) acts.push(...e.process({ t, face: face(0, 0.9) }).actions);
    acts.push(...e.process({ t, face: face(0, 0) }).actions);
    expect(acts.some((a) => a.type === 'click')).toBe(false);
    expect(e.controller.state).toBe('PAUSED');
  });

  it('normal blinking while looking around never clicks', () => {
    const e = engineWithEyes();
    const acts = [];
    for (let t = 0; t < 10000; t += 33) {
      const blink = t % 3000 < 200; // a 0.2 s blink every 3 s
      acts.push(...e.process({ t, face: face(Math.sin(t / 900) * 0.08, blink ? 0.9 : 0.05) }).actions);
    }
    expect(acts.some((a) => a.type === 'click')).toBe(false);
  });
});

describe('eyesShut in the gesture list', () => {
  it('has a label and never blocks a face move for right click / scroll', () => {
    expect(gestureLabel(EYES_SHUT)).toBe('Close eyes, then open');
    expect(takenGestures({ ...DEFAULT_SETTINGS, faceClickGesture: EYES_SHUT }).has(EYES_SHUT)).toBe(false);
    expect(assignGesture({ ...DEFAULT_SETTINGS }, 'faceClickGesture', EYES_SHUT).faceClickGesture).toBe(EYES_SHUT);
  });
});

import { gestureMeters, stepSensitivity, clickIntent } from '../src/desktop/meters.js';
import { howToPressText } from '../src/ui/screens/onboarding.js';

describe('eyesShut in the desktop meter and web hint', () => {
  const s = { ...DEFAULT_SETTINGS, faceClickGesture: EYES_SHUT, faceClickEnabled: true };
  it('meter shows how closed both eyes are, against the eyes-closed line', () => {
    const [m] = gestureMeters({ eyeBlinkLeft: 0.8, eyeBlinkRight: 0.6 }, s);
    expect(m).toMatchObject({ id: 'eyes', value: 0.6, threshold: s.eyesClosedThreshold });
    expect(stepSensitivity(s, 'eyes', +1).eyesClosedThreshold).toBeCloseTo(s.eyesClosedThreshold + 0.05);
    expect(clickIntent({ eyeBlinkLeft: 0.9, eyeBlinkRight: 0.9 }, s)).toBe(true);
  });
  it('web hint explains the move', () => {
    expect(howToPressText({ ...s, dwellEnabled: false })).toMatch(/close both eyes/);
  });
});
