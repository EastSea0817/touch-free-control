import { describe, it, expect } from 'vitest';
import { createGestureMap, LOCK_SHARE } from '../src/core/gestureMap.js';
import { DEFAULT_SETTINGS } from '../src/core/settings.js';

// Ben, Dec 13: "the mouse keeps stuttering". His resting face read
// mouthPucker 0.70 (fire level 0.6), so the pointer froze again and again.
const c = { ...DEFAULT_SETTINGS, rightClickGesture: 'mouthPucker', scrollDownGesture: 'jawOpen', scrollUpGesture: 'browInnerUp' };
const feed = (m, bs, n, t0 = 0) => {
  const acts = [];
  for (let i = 0; i < n; i++) acts.push(...m.update(bs, t0 + i * 33).actions);
  return acts;
};

describe('resting face (per-user baseline)', () => {
  it('a high resting pucker neither right-clicks nor freezes the pointer', () => {
    const m = createGestureMap(c);
    const rest = { mouthPucker: 0.7, browInnerUp: 0.3, jawOpen: 0.05 };
    feed(m, rest, 450); // first ~15 s: learning this face
    expect(feed(m, rest, 300, 20000)).toEqual([]);
    expect(m.share(rest)).toBeLessThan(LOCK_SHARE);
  });

  it('a real pucker from that resting level still right-clicks once', () => {
    const m = createGestureMap(c);
    feed(m, { mouthPucker: 0.7 }, 600);
    const acts = feed(m, { mouthPucker: 0.97 }, 20, 25000);
    expect(acts.filter((a) => a.type === 'rightClick')).toHaveLength(1);
    expect(m.share({ mouthPucker: 0.97 })).toBeGreaterThanOrEqual(LOCK_SHARE);
  });

  it('a normal face still scrolls with an open mouth', () => {
    const m = createGestureMap(c);
    feed(m, { jawOpen: 0.05 }, 30);
    const acts = feed(m, { jawOpen: 0.8 }, 40, 2000);
    expect(acts.some((a) => a.type === 'scroll' && a.dir === 1)).toBe(true);
  });

  it('a long held scroll is not learned away', () => {
    const m = createGestureMap(c);
    feed(m, { jawOpen: 0.05 }, 30);
    const acts = feed(m, { jawOpen: 0.8 }, 150, 2000); // 5 s hold
    const late = acts.slice(-3);
    expect(acts.filter((a) => a.type === 'scroll').length).toBeGreaterThan(5);
    expect(m.share({ jawOpen: 0.8 })).toBeGreaterThanOrEqual(LOCK_SHARE);
    void late;
  });
});
