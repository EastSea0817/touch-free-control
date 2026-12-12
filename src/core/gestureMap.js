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

/** High for confirmFrames -> fire; still >= off -> fire again every scrollRepeatMs. */
export function makeRepeater() {
  let high = 0;
  let active = false;
  let lastFire = -Infinity;
  return {
    update(v, t, c) {
      if (v === null || v === undefined) {
        high = 0;
        active = false;
        return false;
      }
      if (!active) {
        high = v >= c.faceClickOn ? high + 1 : 0;
        if (high >= c.confirmFrames) {
          active = true;
          lastFire = t;
          return true;
        }
        return false;
      }
      if (v < c.faceClickOff) {
        active = false;
        high = 0;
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
