// Extra face-move actions (right click, scroll down, scroll up), each bound to
// a move the user picked (src/input/gestures.js). Pure: numbers in, actions out.
//
// Right click: same trigger rules as the main click (hold, release, refractory).
// Scroll: fires once when the move is confirmed, then repeats while it is held,
// so a long hold scrolls a long page without nodding again and again.

import { createTrigger, blendshapeValue } from '../input/faceClick.js';
import { EXTRA_ACTIONS, fireLevel } from '../input/gestures.js';

export function createGestureMap(cfg) {
  let c = { ...cfg };
  const right = createTrigger(rightOpts(c));
  const scroll = { scrollDownGesture: makeRepeater(), scrollUpGesture: makeRepeater() };

  return {
    configure(next) {
      c = { ...c, ...next };
      right.configure(rightOpts(c));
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
        const v = blendshapes ? blendshapeValue(blendshapes, id) : null;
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
export const LOCK_SHARE = 0.7;
export function extraMoveShare(blendshapes, c) {
  if (!blendshapes) return null;
  let best = 0;
  for (const a of EXTRA_ACTIONS) {
    const id = c[a.key];
    if (!id) continue;
    const v = blendshapeValue(blendshapes, id);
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
