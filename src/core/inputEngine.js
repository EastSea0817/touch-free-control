// Glues the pure input pieces together: one frame of numbers in,
// cursor position + controller actions out. No DOM, no MediaPipe.
// The same engine runs on live camera frames and on recorded fixture frames,
// so the whole pipeline can be tested without a webcam.
//
// Frame format (also the recording/fixture format):
//   { t, face: null | { pose: {yaw, pitch}, blendshapes: {name: score} },
//        hand: null | { kind: 'fist' | 'palm' | 'none' } }

import { scaleRange, poseToScreen, rangeAroundCenter, averagePose, DEFAULT_RANGE } from '../input/headPointer.js';
import { createPointSmoother, createDeadband } from '../input/smoothing.js';
import { createDwell } from '../input/dwell.js';
import { createTrigger, createHoldDetector, blendshapeValue, eyesClosedValue, winkValues, createEyeBaseline, eyesClosedNow } from '../input/faceClick.js';
import { createInputController, STATE } from './inputController.js';
import { motionSettings } from './settings.js';
import { createGestureMap, LOCK_SHARE } from './gestureMap.js';
import { createEyeClick } from '../input/eyeClick.js';
import { EYES_SHUT, fireLevel } from '../input/gestures.js';

const AUTO_CENTER_FRAMES = 15;


// A right-click / scroll move must last this long before it holds the cursor.
export const EXTRA_LOCK_MS = 200;
export function createInputEngine({ settings, range = null, screen, hitTest }) {
  let cfg = { ...settings };
  let userRange = range; // from 5-point calibration
  let autoRange = null; // from the first second of tracking
  const centerSamples = [];

  let motion = motionSettings(cfg); // low-movement mode applied
  const smoother = createPointSmoother(motion.smoothing);
  const deadband = createDeadband(cfg.deadbandPx ?? 0);
  const dwell = createDwell({ dwellMs: cfg.dwellMs, radiusPx: motion.dwellRadiusPx });
  const faceTrigger = createTrigger(faceTriggerOpts(cfg));
  const winkLeft = createTrigger(winkTriggerOpts(cfg));
  const winkRight = createTrigger(winkTriggerOpts(cfg));
  const eyesHold = createHoldDetector({ holdMs: cfg.eyesPauseHoldMs });
  const fistTrigger = createTrigger({ on: 0.5, off: 0.5, confirmFrames: 4, releaseFrames: 8, minHoldMs: 150, refractoryMs: cfg.refractoryMs, graceMs: cfg.trackingGraceMs });
  const palmHold = createHoldDetector({ holdMs: cfg.handPauseHoldMs });
  const controller = createInputController({ confirmTimeoutMs: cfg.confirmTimeoutMs });
  const gestureMap = createGestureMap(cfg);
  const eyeClick = createEyeClick(eyeClickOpts(cfg));
  const eyeBase = createEyeBaseline(); // personal "eyes closed" line (small eyes)

  let cursor = { x: screen.width / 2, y: screen.height / 2 };
  let onButton = false; // was the cursor over something clickable last frame?
  let extraHighSince = null; // when a right-click / scroll move started (for the lock delay)
  let cursorAtMoveStart = null; // where the cursor was when that move started

  function currentRange() {
    return userRange || autoRange || DEFAULT_RANGE;
  }

  function signalToEvent(source, hit, t, button = 'left') {
    if (button === 'right') return { type: 'click', source, t, button, risk: 'normal', targetId: hit?.key ?? null };
    if (controller.state === STATE.CONFIRMING && hit?.role === 'confirm') return { type: 'confirm', source, t };
    if (controller.state === STATE.CONFIRMING && hit?.role === 'cancel') return { type: 'cancel', source, t };
    if (controller.state === STATE.ACTIVE && hit?.role === 'pause') return { type: 'togglePause', source, t };
    return { type: 'click', source, t, risk: hit?.risk ?? 'normal', targetId: hit?.key ?? null };
  }

  return {
    controller,
    get cursor() {
      return { ...cursor };
    },
    get range() {
      return currentRange();
    },
    setScreen(s) {
      screen = s;
    },
    setRange(r) {
      userRange = r;
      smoother.reset();
      deadband.reset();
    },
    /** Forget every range: the next second of looking ahead becomes the new centre. */
    recenter() {
      userRange = null;
      autoRange = null;
      centerSamples.length = 0;
      smoother.reset();
      deadband.reset();
    },
    configure(next) {
      cfg = { ...cfg, ...next };
      motion = motionSettings(cfg);
      smoother.setStrength(motion.smoothing);
      deadband.setRadius(cfg.deadbandPx ?? 0);
      dwell.configure({ dwellMs: cfg.dwellMs, radiusPx: motion.dwellRadiusPx });
      faceTrigger.configure(faceTriggerOpts(cfg));
      winkLeft.configure(winkTriggerOpts(cfg));
      winkRight.configure(winkTriggerOpts(cfg));
      eyesHold.configure({ holdMs: cfg.eyesPauseHoldMs });
      palmHold.configure({ holdMs: cfg.handPauseHoldMs });
      controller.configure({ confirmTimeoutMs: cfg.confirmTimeoutMs });
      gestureMap.configure(cfg);
      eyeClick.configure(eyeClickOpts(cfg));
    },
    /** Point the cursor somewhere directly (dev mode: real mouse). */
    setCursor(p) {
      cursor = { ...p };
      deadband.reset();
    },
    /** Inject a signal directly (dev mode: keyboard shortcuts and real mouse clicks). */
    signal(kind, t, source = 'keyboard') {
      if (kind === 'togglePause') return controller.handle({ type: 'togglePause', source, t });
      const actions = controller.handle(signalToEvent(source, hitTest(cursor), t));
      if (actions.some((x) => x.type === 'click' || x.type === 'confirmStart')) dwell.requireLeave(cursor);
      return actions;
    },
    /**
     * @param frame see format above
     * @param opts { moveCursor: boolean } false while the real mouse drives the cursor
     */
    process(frame, { moveCursor = true } = {}) {
      const { t } = frame;
      const actions = [];
      const face = frame.face;

      // Click lock: while the mouth/eyebrow click gesture is in progress, the
      // cursor holds still, so a click lands where the user aimed even if the
      // head nods a little while opening the mouth.
      const eyesMode = cfg.faceClickEnabled && cfg.faceClickGesture === EYES_SHUT;
      const lockLevel = cfg.faceClickEnabled && cfg.faceClickGesture !== 'wink' && !eyesMode && face
        ? blendshapeValue(face.blendshapes, cfg.faceClickGesture)
        : null;
      // "Close eyes, then open": closing the eyes freezes the pointer; opening clicks.
      // eyes closed this frame, against the user's own open-eye level
      if (face) eyeBase.update(eyesClosedValue(face.blendshapes), cfg.eyesClosedThreshold);
      const closedThr = eyeBase.threshold(cfg.eyesClosedThreshold);
      const eyesShut = face ? eyesClosedNow(face.blendshapes, closedThr) : null;
      let eye = { locked: false, fired: false, progress: 0 };
      if (eyesMode) {
        eye = eyeClick.update(eyesShut, t);
      } else {
        eyeClick.reset();
      }
      // The same hold while a right-click or scroll move is being made
      // (default map: open mouth = scroll down; the jaw drop nods the head).
      const extraShare = face ? gestureMap.share(face.blendshapes) : null;
      // Hold the cursor only once the move has lasted EXTRA_LOCK_MS. Talking
      // opens the jaw and lifts the brows for a moment; an instant lock froze
      // the cursor on every syllable, so it moved in jerks (Ben, Dec 13).
      const extraHigh = cfg.clickLock !== false && extraShare !== null && extraShare >= LOCK_SHARE;
      // While waiting, the cursor keeps following the head; once the lock
      // starts, it goes back to where the move began, so the nod that comes
      // with opening the mouth still does not drag it.
      if (!extraHigh) {
        extraHighSince = null;
        cursorAtMoveStart = null;
      } else if (extraHighSince === null) {
        extraHighSince = t;
        cursorAtMoveStart = { ...cursor };
      }
      const extraLock = extraHigh && t - extraHighSince >= EXTRA_LOCK_MS;
      if (extraLock && cursorAtMoveStart) {
        cursor = cursorAtMoveStart;
        cursorAtMoveStart = null;
      }
      const clickLock = eye.locked || extraLock || (cfg.clickLock !== false && lockLevel !== null && lockLevel >= cfg.faceClickOff);

      // 1. Cursor
      if (face?.pose) {
        if (!autoRange && !userRange) {
          centerSamples.push(face.pose);
          if (centerSamples.length >= AUTO_CENTER_FRAMES) autoRange = rangeAroundCenter(averagePose(centerSamples));
        }
        if (moveCursor && !clickLock) {
          const target = poseToScreen(face.pose, scaleRange(currentRange(), motion.cursorSpeed, cfg.downEase ?? 1, cfg.upEase ?? 1), screen);
          // sticky buttons: a bigger dead zone while over something clickable
          deadband.setRadius(onButton ? Math.max(cfg.deadbandPx ?? 0, cfg.stickyPx ?? 0) : cfg.deadbandPx ?? 0);
          cursor = deadband.filter(smoother.filter(target, t));
        }
      }
      const hit = hitTest(cursor);
      onButton = !!hit?.clickable && hit.sticky !== false;
      const paused = controller.state === STATE.PAUSED;

      // 2. Dwell (fallback click). Never runs while paused.
      let dwellProgress = 0;
      // Dwell only while the cursor is really being driven (face tracked, or
      // the real mouse in dev mode): a frozen cursor must never dwell-click.
      const cursorLive = !!face?.pose || !moveCursor;
      // (no dwell while the eyes are shut for an eye click: one click, not two)
      // (and no dwell while a scroll / right-click move is being made: the
      // dwell timer starts again once the face relaxes)
      if (cfg.dwellEnabled && !paused && cursorLive && !eye.locked && !extraLock) {
        const d = dwell.update(cursor, t, !!hit?.clickable, hit?.key ?? null);
        dwellProgress = d.progress;
        if (d.fired) actions.push(...controller.handle(signalToEvent('dwell', hit, t)));
      } else if (extraLock && !paused) {
        dwell.restart();
      } else {
        dwell.reset();
      }

      // 3. Face click
      let faceProgress = 0;
      let faceLevel = null;
      if (cfg.faceClickEnabled && cfg.faceClickGesture === 'wink') {
        const w = face ? winkValues(face.blendshapes, { closed: cfg.winkClosed, open: cfg.winkOpen, swap: cfg.winkSwapEyes }) : { left: null, right: null };
        const l = winkLeft.update(w.left, t);
        const r = winkRight.update(w.right, t);
        faceProgress = Math.max(l.progress, r.progress);
        faceLevel = face ? faceProgress : null;
        if (l.fired) actions.push(...controller.handle(signalToEvent('wink', hit, t)));
        if (r.fired) actions.push(...controller.handle(signalToEvent('wink', hit, t, 'right')));
      } else if (eyesMode) {
        faceProgress = eye.progress;
        faceLevel = face ? eyesClosedValue(face.blendshapes) : null;
        if (eye.armedNow && !paused) actions.push({ type: 'eyeArmed', t }); // "open your eyes now" sound
        if (eye.fired) actions.push(...controller.handle(signalToEvent('eyes', hit, t)));
      } else if (cfg.faceClickEnabled) {
        faceLevel = face ? blendshapeValue(face.blendshapes, cfg.faceClickGesture) : null;
        const r = faceTrigger.update(faceLevel, t);
        faceProgress = r.progress;
        if (r.fired) actions.push(...controller.handle(signalToEvent('face', hit, t)));
      }

      // 3b. Extra moves (Gameface-style map): right click, scroll down / up
      // Since v0.6.4 these work without a face click too (the default click
      // is look-and-hold; the default map gives pucker/mouth/eyebrows jobs).
      const g = gestureMap.update(face ? face.blendshapes : null, t, { paused });
      const extraLevels = g.levels;
      for (const x of g.actions) {
        if (x.type === 'rightClick') actions.push(...controller.handle(signalToEvent('face', hit, t, 'right')));
        else actions.push({ type: 'scroll', dir: x.dir, t });
      }

      // 4. Pause by closing both eyes (works in every state)
      let eyesProgress = 0;
      const pauseByEyes = cfg.eyesPauseEnabled || !cfg.handEnabled; // always keep one pause signal
      if (pauseByEyes) {
        const r = eyesHold.update(eyesShut, t);
        eyesProgress = r.progress;
        if (r.fired) actions.push(...controller.handle({ type: 'togglePause', source: 'eyes', t }));
      }

      // 5. Hand gestures (optional)
      let handKind = null;
      let palmProgress = 0;
      if (cfg.handEnabled) {
        handKind = frame.hand ? frame.hand.kind : null;
        const fist = fistTrigger.update(handKind === null ? null : handKind === 'fist' ? 1 : 0, t);
        if (fist.fired) actions.push(...controller.handle(signalToEvent('hand', hit, t)));
        const palm = palmHold.update(handKind === null ? null : handKind === 'palm', t);
        palmProgress = palm.progress;
        if (palm.fired) actions.push(...controller.handle({ type: 'togglePause', source: 'hand', t }));
      }

      actions.push(...controller.handle({ type: 'tick', t }));
      // after any click, a resting cursor must not dwell-click whatever appears under it
      if (actions.some((x) => x.type === 'click' || x.type === 'confirmStart')) dwell.requireLeave(cursor);

      return {
        cursor: { ...cursor },
        hit,
        state: controller.state,
        actions,
        detected: { face: !!face, hand: handKind },
        progress: { dwell: dwellProgress, face: faceProgress, eyes: eyesProgress, palm: palmProgress },
        faceLevel,
        extraLevels,
        eyesThreshold: closedThr,
      };
    },
  };
}

function winkTriggerOpts(cfg) {
  // the wink signal is 0 or 1, so on/off are both 0.5
  return {
    on: 0.5,
    off: 0.5,
    confirmFrames: cfg.confirmFrames,
    releaseFrames: 6,
    minHoldMs: cfg.winkHoldMs,
    refractoryMs: cfg.refractoryMs,
    graceMs: cfg.trackingGraceMs,
  };
}

function eyeClickOpts(cfg) {
  // a close long enough to pause must never also click
  return { minMs: cfg.eyeClickMinMs, maxMs: Math.min(cfg.eyeClickMaxMs, cfg.eyesPauseHoldMs - 300), graceMs: cfg.trackingGraceMs };
}

function faceTriggerOpts(cfg) {
  return {
    on: fireLevel(cfg.faceClickGesture, cfg.faceClickOn), // stricter for touchy moves (smile)
    off: cfg.faceClickOff,
    confirmFrames: cfg.confirmFrames,
    releaseFrames: cfg.releaseFrames,
    minHoldMs: cfg.minHoldMs,
    refractoryMs: cfg.refractoryMs,
    graceMs: cfg.trackingGraceMs,
  };
}
