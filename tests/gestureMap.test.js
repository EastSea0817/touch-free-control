import { describe, it, expect } from 'vitest';
import { createGestureMap, makeRepeater } from '../src/core/gestureMap.js';
import { V063_SETTINGS as DEFAULT_SETTINGS } from './helpers/v063Settings.js'; // written for the v0.6.3 defaults
import { assignGesture, takenGestures, gestureLabel } from '../src/input/gestures.js';
import { blendshapeValue } from '../src/input/faceClick.js';
import { createInputEngine } from '../src/core/inputEngine.js';

const cfg = (extra) => ({ ...DEFAULT_SETTINGS, faceClickGesture: 'jawOpen', ...extra });
const run = (map, frames) => frames.flatMap(([t, bs]) => map.update(bs, t).actions);

describe('Gameface-style gesture map', () => {
  it('does nothing when no extra move is picked (the default)', () => {
    const m = createGestureMap(cfg());
    const acts = run(m, Array.from({ length: 30 }, (_, i) => [i * 33, { mouthSmileLeft: 0.9, mouthSmileRight: 0.9 }]));
    expect(acts).toEqual([]);
  });

  it('smile = right click, once per hold', () => {
    const m = createGestureMap(cfg({ rightClickGesture: 'mouthSmile' }));
    const smile = { mouthSmileLeft: 0.8, mouthSmileRight: 0.8 };
    const acts = run(m, Array.from({ length: 30 }, (_, i) => [i * 33, smile]));
    expect(acts).toEqual([{ type: 'rightClick' }]);
  });

  it('a held scroll move scrolls again and again; letting go stops it', () => {
    const m = createGestureMap(cfg({ scrollDownGesture: 'mouthPucker', scrollUpGesture: 'browDown' }));
    const held = Array.from({ length: 40 }, (_, i) => [i * 33, { mouthPucker: 0.9 }]); // ~1.3 s
    const acts = run(m, held);
    expect(acts.length).toBeGreaterThanOrEqual(3);
    expect(acts.every((a) => a.type === 'scroll' && a.dir === 1)).toBe(true);
    const after = run(m, Array.from({ length: 20 }, (_, i) => [2000 + i * 33, { mouthPucker: 0.05 }]));
    expect(after).toEqual([]);
    // held just past the 300 ms scroll hold (v0.6.4), short of the 350 ms repeat
    const up = run(m, Array.from({ length: 11 }, (_, i) => [3000 + i * 33, { browDownLeft: 0.9, browDownRight: 0.9 }]));
    expect(up).toEqual([{ type: 'scroll', dir: -1 }]);
  });

  it('paused = no extra actions', () => {
    const m = createGestureMap(cfg({ rightClickGesture: 'mouthSmile' }));
    const acts = Array.from({ length: 30 }, (_, i) => m.update({ mouthSmileLeft: 0.9, mouthSmileRight: 0.9 }, i * 33, { paused: true }).actions).flat();
    expect(acts).toEqual([]);
  });

  it('lost face resets a scroll repeat', () => {
    const r = makeRepeater();
    const c = cfg();
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => r.update(0.9, i * 33, c)).filter(Boolean).length).toBe(1);
    expect(r.update(null, 200, c)).toBe(false);
    expect(r.update(0.9, 5000, c)).toBe(false); // must be confirmed again
  });

  it('paired moves average left and right', () => {
    expect(blendshapeValue({ mouthSmileLeft: 0.4, mouthSmileRight: 0.6 }, 'mouthSmile')).toBeCloseTo(0.5);
    expect(blendshapeValue({ mouthSmileLeft: 0.4 }, 'mouthSmile')).toBe(null);
    expect(blendshapeValue({ jawOpen: 0.3 }, 'jawOpen')).toBe(0.3);
  });

  it('one move never does two things', () => {
    let s = cfg({ rightClickGesture: 'mouthSmile' });
    expect([...takenGestures(s, 'scrollDownGesture')].sort()).toEqual(['jawOpen', 'mouthSmile']);
    s = assignGesture(s, 'scrollDownGesture', 'mouthSmile');
    expect(s.scrollDownGesture).toBe('mouthSmile');
    expect(s.rightClickGesture).toBe('');
    expect(gestureLabel('mouthPucker')).toBe('Pucker lips');
    expect(gestureLabel('')).toBe('Off');
  });

  it('the engine turns a smile into a right click and a pucker into scroll', () => {
    const engine = createInputEngine({
      settings: cfg({ rightClickGesture: 'mouthSmile', scrollDownGesture: 'mouthPucker' }),
      screen: { width: 1000, height: 800 },
      hitTest: () => ({ clickable: false, key: null, risk: 'normal', role: null }),
    });
    const pose = { yaw: 0, pitch: 0 };
    const acts = [];
    for (let i = 0; i < 30; i++) acts.push(...engine.process({ t: i * 33, face: { pose, blendshapes: { mouthSmileLeft: 0.9, mouthSmileRight: 0.9 } }, hand: null }).actions);
    for (let i = 0; i < 20; i++) acts.push(...engine.process({ t: 2000 + i * 33, face: { pose, blendshapes: {} }, hand: null }).actions);
    for (let i = 0; i < 12; i++) acts.push(...engine.process({ t: 4000 + i * 33, face: { pose, blendshapes: { mouthPucker: 0.9 } }, hand: null }).actions);
    expect(acts.filter((a) => a.type === 'click' && a.button === 'right').length).toBe(1);
    expect(acts.filter((a) => a.type === 'scroll' && a.dir === 1).length).toBe(1);
    expect(acts.filter((a) => a.type === 'click' && a.button !== 'right').length).toBe(0);
  });
});
