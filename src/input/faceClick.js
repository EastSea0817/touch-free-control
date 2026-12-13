// Turning a noisy per-frame signal (e.g. the jawOpen blendshape, 0..1) into
// clean, single clicks.
//
// The rules (all from real webcam demos):
// - Debounce: the signal must be above `on` for `confirmFrames` frames in a
//   row AND for at least `minHoldMs` before a click fires.
// - Hysteresis: after a click, the signal must fall below the lower `off`
//   threshold for `releaseFrames` frames before another click can start.
// - Refractory: at least `refractoryMs` between two clicks.
// - Tracking-loss grace: `null` means the face was not found this frame.
//   A short loss (< graceMs) while confirming keeps the progress; a longer
//   loss cancels it. A loss after a click is NEVER treated as a release:
//   only real low frames release. This is stricter than strictly needed,
//   but it is what stops the "tracking blinked -> double click" bug.

export const TRIGGER_STATE = Object.freeze({ IDLE: 'idle', CONFIRMING: 'confirming', LATCHED: 'latched' });

export function createTrigger(opts = {}) {
  const cfg = {
    on: 0.5,
    off: 0.25,
    confirmFrames: 4,
    releaseFrames: 10,
    minHoldMs: 120,
    refractoryMs: 600,
    graceMs: 600,
    ...opts,
  };
  let state = TRIGGER_STATE.IDLE;
  let highCount = 0;
  let highSince = 0;
  let lowCount = 0;
  let lostSince = null;
  let lastFire = -Infinity;
  let lastT = 0;

  function toIdle() {
    state = TRIGGER_STATE.IDLE;
    highCount = 0;
    lowCount = 0;
  }

  return {
    /**
     * @param value number 0..1, or null when tracking is lost
     * @param t timestamp in ms
     * @returns {{state:string, fired:boolean, progress:number}}
     */
    update(value, t) {
      let fired = false;
      lastT = t;

      if (value === null || value === undefined || Number.isNaN(value)) {
        if (lostSince === null) lostSince = t;
        if (state === TRIGGER_STATE.CONFIRMING && t - lostSince > cfg.graceMs) toIdle();
        return { state, fired, progress: progressOf() };
      }
      lostSince = null;

      if (state === TRIGGER_STATE.LATCHED) {
        if (value < cfg.off) {
          lowCount += 1;
          if (lowCount >= cfg.releaseFrames) toIdle();
        } else {
          lowCount = 0;
        }
        return { state, fired, progress: progressOf() };
      }

      if (value >= cfg.on) {
        if (state === TRIGGER_STATE.IDLE) {
          state = TRIGGER_STATE.CONFIRMING;
          highCount = 0;
          highSince = t;
        }
        highCount += 1;
        const longEnough = highCount >= cfg.confirmFrames && t - highSince >= cfg.minHoldMs;
        if (longEnough && t - lastFire >= cfg.refractoryMs) {
          fired = true;
          lastFire = t;
          state = TRIGGER_STATE.LATCHED;
          lowCount = 0;
        }
      } else if (state === TRIGGER_STATE.CONFIRMING) {
        toIdle();
      }
      return { state, fired, progress: progressOf() };
    },
    reset() {
      toIdle();
      lostSince = null;
    },
    configure(next) {
      Object.assign(cfg, next);
    },
    get state() {
      return state;
    },
  };

  function progressOf() {
    if (state === TRIGGER_STATE.LATCHED) return 1;
    if (state === TRIGGER_STATE.CONFIRMING) {
      // both the frame count and the hold time must be reached
      const byFrames = highCount / cfg.confirmFrames;
      const byTime = cfg.minHoldMs > 0 ? (lastT - highSince) / cfg.minHoldMs : 1;
      return Math.min(1, byFrames, byTime);
    }
    return 0;
  }
}

/** Read one blendshape score from a {name: score} map. */
export function blendshapeValue(blendshapes, name) {
  if (!blendshapes) return null;
  const pair = PAIRED[name];
  if (pair) {
    const l = blendshapes[pair[0]];
    const r = blendshapes[pair[1]];
    if (typeof l !== 'number' || typeof r !== 'number') return null;
    return (l + r) / 2;
  }
  const v = blendshapes[name];
  return typeof v === 'number' ? v : null;
}

// Gestures made of a left + right blendshape (MediaPipe has no single score).
const PAIRED = Object.freeze({
  mouthSmile: ['mouthSmileLeft', 'mouthSmileRight'],
  browDown: ['browDownLeft', 'browDownRight'],
});

/** Both eyes closed score: the smaller of the two blink scores. */
export function eyesClosedValue(blendshapes) {
  if (!blendshapes) return null;
  const l = blendshapes.eyeBlinkLeft;
  const r = blendshapes.eyeBlinkRight;
  if (typeof l !== 'number' || typeof r !== 'number') return null;
  return Math.min(l, r);
}

/**
 * One-eye wink signals for the user's left and right eye.
 * A wink = one eye clearly closed while the other stays open. A normal blink
 * closes both eyes, so it never counts as a wink.
 * MediaPipe names the blendshapes from the face's point of view; `swap`
 * flips them if a camera reports them the other way round.
 * @returns {{left: 0|1|null, right: 0|1|null}} null when the face is not tracked
 */
export function winkValues(blendshapes, { closed = 0.5, open = 0.3, swap = false } = {}) {
  if (!blendshapes) return { left: null, right: null };
  let l = blendshapes.eyeBlinkLeft;
  let r = blendshapes.eyeBlinkRight;
  if (typeof l !== 'number' || typeof r !== 'number') return { left: null, right: null };
  if (swap) [l, r] = [r, l];
  return {
    left: l >= closed && r <= open ? 1 : 0,
    right: r >= closed && l <= open ? 1 : 0,
  };
}

/**
 * Fires once when `active` stays true for `holdMs` (with tracking-loss grace).
 * Used for "eyes closed 2 s = pause" and "open palm 1.5 s = pause".
 * Must become inactive for `releaseFrames` frames before it can fire again.
 */
// dropFrames (Dec 13, Ben): a closed-eye score wobbling around the line for one or
// two frames used to restart the 2 s timer, so the pause never came.
export function createHoldDetector({ holdMs = 2000, graceMs = 300, releaseFrames = 5, dropFrames = 4 } = {}) {
  let since = null;
  let dropCount = 0;
  let lostSince = null;
  let latched = false;
  let lowCount = 0;
  return {
    update(active, t) {
      if (active === null || active === undefined) {
        if (lostSince === null) lostSince = t;
        if (since !== null && t - lostSince > graceMs) since = null;
        return { fired: false, progress: since === null || latched ? 0 : Math.min(1, (t - since) / holdMs) };
      }
      lostSince = null;
      if (latched) {
        lowCount = active ? 0 : lowCount + 1;
        if (lowCount >= releaseFrames) {
          latched = false;
          since = null;
        }
        return { fired: false, progress: 0 };
      }
      if (!active) {
        dropCount += 1;
        if (since !== null && dropCount < dropFrames) return { fired: false, progress: Math.min(1, (t - since) / holdMs) };
        since = null;
        return { fired: false, progress: 0 };
      }
      dropCount = 0;
      if (since === null) since = t;
      const progress = Math.min(1, (t - since) / holdMs);
      if (progress >= 1) {
        latched = true;
        lowCount = 0;
        return { fired: true, progress: 1 };
      }
      return { fired: false, progress };
    },
    reset() {
      since = null;
      lostSince = null;
      latched = false;
      lowCount = 0;
    },
    configure(next) {
      if (next.holdMs) holdMs = next.holdMs;
    },
  };
}

/**
 * Personal "eyes closed" line (third usability test, 2026-12-12: a tester with
 * small eyes was paused again and again although his eyes were open; his
 * open-eye blink score sat close to the fixed 0.55 line).
 * It learns the user's normal open-eye score slowly and puts the "closed"
 * line `margin` above it, never below the user's setting and never above `max`.
 * A real close (score ~0.9) still counts; a narrow open eye no longer does.
 */
// Dec 13 (Ben): margin 0.25 with a 0.8 cap put the "closed" line above what his
// closed eyes reach (open ~0.61 when looking down), so the 2 s pause never fired.
export function createEyeBaseline({ alpha = 0.02, margin = 0.12, max = 0.72, learnBelow = 0.7 } = {}) {
  let base = null;
  function threshold(minThr) {
    if (base === null) return minThr;
    return Math.min(max, Math.max(minThr, base + margin));
  }
  return {
    /** Feed one eyes-closed score per frame (only open-eye frames teach it). */
    update(v, minThr) {
      if (typeof v !== 'number') return;
      // a real close (high score) does not move the baseline; a narrow open eye
      // above the fixed line still teaches it, or it could never learn
      if (v >= Math.max(threshold(minThr), learnBelow)) return;
      base = base === null ? v : base + alpha * (v - base);
    },
    threshold,
    get base() {
      return base;
    },
    reset() {
      base = null;
    },
  };
}

/**
 * Eyes-closed decision for one frame, or null when the face is not tracked.
 * Raising the eyebrows can make the eye score jump (third test), so while the
 * brows are clearly up the eyes never count as closed.
 */
export function eyesClosedNow(blendshapes, closedThr, browGuard = 0.7) {
  const v = eyesClosedValue(blendshapes);
  if (v === null) return null;
  const brow = typeof blendshapes.browInnerUp === 'number' ? blendshapes.browInnerUp : 0;
  if (brow >= browGuard) return false;
  return v >= closedThr;
}
