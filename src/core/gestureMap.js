// Extra face-move actions (right click, scroll down, scroll up), each bound to
// a move the user picked (src/input/gestures.js). Pure: numbers in, actions out.
//
// Right click: same trigger rules as the main click (hold, release, refractory).
// Scroll: fires once when the move is confirmed, then repeats while it is held,
// so a long hold scrolls a long page without nodding again and again.

import { createTrigger, blendshapeValue } from '../input/faceClick.js';
import { EXTRA_ACTIONS, fireLevel } from '../input/gestures.js';

// Per-user resting level (Ben, Dec 13: his resting face read mouthPucker 0.70,
// above the 0.6 fire level, so the pointer kept freezing). Each move is
// measured from the user's own resting value, like the eye baseline (v0.6.3).
// The baseline drops fast, rises slowly while the move is not being made,
// and only after a move has been held for 3 s, so a deliberate hold is not "learned away".
export const BASE_RISE = 0.02; // per frame while relaxed (~2 s at 30 fps)
export const BASE_RISE_ACTIVE = 0.006; // per frame once a move has stayed high for BASE_GRACE_MS (a resting face, not a deliberate move)
export const BASE_GRACE_MS = 3000; // deliberate moves are short: nothing is learned during the first 3 s of a hold
export const BASE_MAX = 0.85;
export function createBaseline() {
  const base = {};
  const highSince = {};
  return {
    /** Adjusted value 0..1 measured from this user's resting level. */
    adjust(id, v) {
      if (typeof v !== 'number') return v;
      const b = base[id] ?? 0;
      return v <= b ? 0 : (v - b) / (1 - b);
    },
    learn(id, v, offLevel, t = 0) {
      if (typeof v !== 'number') return;
      const b = base[id] ?? 0;
      if (v < b) {
        base[id] = b + (v - b) * 0.2;
        highSince[id] = null;
      }
      else {
        const adj = (v - b) / (1 - b);
        if (adj < offLevel) {
          highSince[id] = null;
          base[id] = Math.min(BASE_MAX, b + (v - b) * BASE_RISE);
        } else {
          highSince[id] ??= t;
          if (t - highSince[id] >= BASE_GRACE_MS) base[id] = Math.min(BASE_MAX, b + (v - b) * BASE_RISE_ACTIVE);
        }
      }
    },
    get(id) { return base[id]; },
  };
}

export function createGestureMap(cfg) {
  let c = { ...cfg };
  const baseline = createBaseline();
  const right = createTrigger(rightOpts(c));
  const scroll = { scrollDownGesture: makeRepeater(), scrollUpGesture: makeRepeater() };

  return {
    configure(next) {
      c = { ...c, ...next };
      right.configure(rightOpts(c));
    },
    /** How strongly any extra move is being made now, from the user's resting level (see extraMoveShare). */
    share(blendshapes) {
      return extraMoveShare(blendshapes, c, baseline);
    },
    /**
     * @returns {{ actions: Array<{type:'rightClick'}|{type:'scroll', dir: 1|-1}>, levels: object }}
     */
    update(blendshapes, t, { paused = false } = {}) {
      const actions = [];
      const levels = {};
      for (const a of EXTRA_ACTIONS) {
        const id = c[a.key];
        if (!id) continue;
        const raw = blendshapes ? blendshapeValue(blendshapes, id) : null;
        const v = raw === null || raw === undefined ? raw : baseline.adjust(id, raw);
        if (raw !== null && raw !== undefined) baseline.learn(id, raw, c.faceClickOff, t);
        levels[a.action] = v;
        if (a.action === 'rightClick') {
          if (right.update(v, t).fired && !paused) actions.push({ type: 'rightClick' });
        } else {
          const fire = scroll[a.key].update(v, t, { ...c, faceClickOn: fireLevel(id, c.faceClickOn) });
          if (fire && !paused) actions.push({ type: 'scroll', dir: a.action === 'scrollDown' ? 1 : -1 });
        }
      }
      return { actions, levels };
    },
  };
}

/**
 * How strongly an extra move (right click / scroll) is being made right now,
 * as a share of its fire level (0..1+), or null with no face. The engine
 * holds the cursor still from LOCK_SHARE on, so opening the mouth to scroll
 * does not also drag the cursor down (the head nods a little).
 */
export const LOCK_SHARE = 0.85; // measured from the user's resting level (see createBaseline)
export function extraMoveShare(blendshapes, c, baseline = null) {
  if (!blendshapes) return null;
  let best = 0;
  for (const a of EXTRA_ACTIONS) {
    const id = c[a.key];
    if (!id) continue;
    const raw = blendshapeValue(blendshapes, id);
    const v = baseline && typeof raw === 'number' ? baseline.adjust(id, raw) : raw;
    if (typeof v === 'number') best = Math.max(best, v / fireLevel(id, c.faceClickOn));
  }
  return best;
}

function rightOpts(c) {
  return {
    on: fireLevel(c.rightClickGesture, c.faceClickOn), // stricter for touchy moves (smile)
    off: c.faceClickOff,
    confirmFrames: c.confirmFrames,
    releaseFrames: c.releaseFrames,
    minHoldMs: c.minHoldMs,
    refractoryMs: c.refractoryMs,
    graceMs: c.trackingGraceMs,
  };
}

/**
 * High for confirmFrames AND for scrollHoldMs -> fire; still >= off -> fire
 * again every scrollRepeatMs. The hold time keeps a quick mouth opening while
 * talking from scrolling (open mouth is the default scroll-down move).
 */
export function makeRepeater() {
  let high = 0;
  let highSince = null;
  let active = false;
  let lastFire = -Infinity;
  return {
    update(v, t, c) {
      if (v === null || v === undefined) {
        high = 0;
        highSince = null;
        active = false;
        return false;
      }
      if (!active) {
        if (v >= c.faceClickOn) {
          high += 1;
          if (highSince === null) highSince = t;
        } else {
          high = 0;
          highSince = null;
        }
        if (high >= c.confirmFrames && t - highSince >= (c.scrollHoldMs ?? 0)) {
          active = true;
          lastFire = t;
          return true;
        }
        return false;
      }
      if (v < c.faceClickOff) {
        active = false;
        high = 0;
        highSince = null;
        return false;
      }
      if (t - lastFire >= c.scrollRepeatMs) {
        lastFire = t;
        return true;
      }
      return false;
    },
  };
}
