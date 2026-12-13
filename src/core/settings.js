// All tunable numbers live here, not as scattered literals.
// Values are starting points from webcam demos; the Settings screen (Phase 3)
// will let the user change them, and profileStore saves them.

import { PICKABLE_GESTURES } from '../input/gestures.js';

export const MEDIAPIPE_VERSION = '1.1.1'; // keep in sync with package.json

export const DEFAULT_SETTINGS = Object.freeze({
  // Cursor
  // 1 = full speed; lower = turn the head more for the same movement.
  // 1.2 after the Windows webcam test (2026-12-10): at 0.8 I had to turn my head
  // too far. Smaller head turns are kinder to a tired neck.
  // 1.0 after the first usability test (Yurim, 2026-12-11): at 1.2 the cursor
  // was "too sensitive" and jumped while she aimed. downEase below makes up
  // for it where the neck hurts most (looking down).
  cursorSpeed: 1.0,
  smoothing: 0.65, // 0 = raw/fast, 1 = very smooth/slow (maps to One Euro min cutoff); was 0.5
  deadbandPx: 8, // the cursor ignores head wobble smaller than this (pixels)
  downEase: 0.75, // looking down: 25% smaller nod reaches the bottom (hardest move for the neck)
  upEase: 0.85, // looking up: 15% smaller tilt reaches the top (test 2: top corners hurt the chin)
  // Sticky buttons (test 2: "clickable things could pull the cursor a bit more";
  // the cursor kept drifting while clicking). Over a button the dead zone grows
  // to this size, so small head moves do not slide the cursor off it.
  stickyPx: 22,
  // Dwell click (fallback)
  dwellEnabled: true,
  dwellMs: 1200,
  dwellRadiusPx: 40,
  // Face click (optional). Since v0.6.4 (Ben, 2026-12-13) the default click is
  // dwell only: look at a spot and hold still = click. No face move clicks
  // until the user picks one in Settings ('' = none).
  faceClickEnabled: false,
  faceClickGesture: '', // '', 'eyesShut' or any id in src/input/gestures.js ('wink' for old profiles)
  // "Close eyes, then open" click (eyesShut): a close this long clicks on opening.
  // Shorter = a normal blink (ignored). Longer = no click (long close = pause).
  eyeClickMinMs: 500,
  eyeClickMaxMs: 1500,
  // Extra actions on other face moves (like Gameface). '' = off.
  // Default face map since v0.6.4 (Ben, 2026-12-13): pucker = right click,
  // open mouth (jaw goes down) = scroll down, raise eyebrows = scroll up.
  rightClickGesture: 'mouthPucker',
  scrollDownGesture: 'jawOpen',
  scrollUpGesture: 'browInnerUp',
  scrollRepeatMs: 350, // while a scroll move is held, scroll again this often
  // A scroll move must be held this long before the first scroll, so a quick
  // mouth opening while talking never scrolls (talking syllables are shorter).
  scrollHoldMs: 300,
  // Wink mode: left eye = left click, right eye = right click
  winkClosed: 0.5, // the closed eye must be at least this
  winkOpen: 0.3, // the other eye must stay below this (a normal blink closes both)
  winkHoldMs: 1500, // held this long so it is never mistaken for a blink (my choice; adjustable later)
  winkSwapEyes: false, // in case the camera reports the eyes the other way round
  faceClickOn: 0.5, // fire threshold
  faceClickOff: 0.25, // must fall below this (hysteresis) before the next click
  confirmFrames: 4,
  releaseFrames: 10,
  minHoldMs: 120,
  refractoryMs: 600,
  trackingGraceMs: 600,
  // Pause by closing both eyes
  eyesPauseEnabled: true,
  eyesClosedThreshold: 0.55,
  eyesPauseHoldMs: 2000,
  // Hand gestures (optional, off by default)
  handEnabled: false,
  handPauseHoldMs: 1500,
  // High-risk confirmation
  confirmTimeoutMs: 10000, // was 6 s: too short to read the question (first test)
  // Rest for the neck ("5-minute neck" finding: every tester's neck was stiff by minute 5)
  breakNudge: true, // suggest a short rest after a few minutes of head work
  breakEveryMs: 4 * 60 * 1000, // minutes of actual head movement before the nudge (just under 5)
  restMs: 20 * 1000, // how long a rest must last to count as a full rest
  // Low-movement mode: small head turns reach the whole screen
  lowMovement: false,
  // Audio
  sound: true,
  // Desktop app only: switch mouse control on as soon as the app opens.
  // Off by default: a new user starts with a normal mouse in hand (src/desktop/firstRun.js).
  startOnLaunch: false,
  // Bumped when defaults change so much that old saved values should go.
  settingsVersion: 3,
});

export const SETTINGS_VERSION = 3;
// Version 3 (v0.6.4): new default face map. Extra moves still set to Off
// ('' was the old default) get the new defaults, unless that move is already
// the user's own click move or used by another action.
const NEW_MOVE_DEFAULTS_V3 = Object.freeze(['rightClickGesture', 'scrollDownGesture', 'scrollUpGesture']);
// Saved before version 2: cursor speed 1.2 / smoothing 0.5 were too twitchy,
// so these keys go back to the new defaults once.
const RESET_ON_UPGRADE = Object.freeze(['cursorSpeed', 'smoothing', 'confirmTimeoutMs']);

// Low-movement mode, in one place so it is easy to explain and test.
// gain: the head range needed for the whole screen shrinks by this factor.
// Higher gain also magnifies jitter, so smoothing gets a floor and the
// dwell circle grows a little.
export const LOW_MOVEMENT = Object.freeze({ gain: 1.8, minSmoothing: 0.7, dwellRadiusScale: 1.5 });

/** The movement numbers the engine really uses, after low-movement mode. */
export function motionSettings(s) {
  if (!s.lowMovement) return { cursorSpeed: s.cursorSpeed, smoothing: s.smoothing, dwellRadiusPx: s.dwellRadiusPx };
  return {
    cursorSpeed: s.cursorSpeed * LOW_MOVEMENT.gain,
    smoothing: Math.max(s.smoothing, LOW_MOVEMENT.minSmoothing),
    dwellRadiusPx: Math.round(s.dwellRadiusPx * LOW_MOVEMENT.dwellRadiusScale),
  };
}

/** Give the v3 default moves to extra actions that are Off, never taking a move in use. */
function fillNewMoveDefaults(out) {
  for (const key of NEW_MOVE_DEFAULTS_V3) {
    if (out[key]) continue;
    const id = DEFAULT_SETTINGS[key];
    const usedByClick = out.faceClickEnabled && out.faceClickGesture === id;
    const usedByOther = NEW_MOVE_DEFAULTS_V3.some((k) => k !== key && out[k] === id);
    if (!usedByClick && !usedByOther) out[key] = id;
  }
}

export function mergeSettings(saved) {
  const out = { ...DEFAULT_SETTINGS };
  if (saved && typeof saved === 'object') {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof saved[key] === typeof DEFAULT_SETTINGS[key]) out[key] = saved[key];
    }
    const savedVersion = typeof saved.settingsVersion === 'number' ? saved.settingsVersion : 1;
    if (savedVersion < 2) for (const key of RESET_ON_UPGRADE) out[key] = DEFAULT_SETTINGS[key];
    if (savedVersion < 3) fillNewMoveDefaults(out);
    // no face click picked: hold-still click is the only way to click, so it stays on
    if (!out.faceClickEnabled) out.dwellEnabled = true;
  }
  out.settingsVersion = SETTINGS_VERSION;
  return out;
}

// What the Settings screen can change. Every value is changed with big
// buttons, because sliders cannot be dragged with the virtual cursor.
// Order: the settings people change most come first (first usability test:
// "put cursor speed and the click move at the top").
// type 'scale': five big buttons in a row, 1..5 (tester: "a 1-5 scale laid
// out side by side instead of small - / + buttons").
const pickable = PICKABLE_GESTURES.map((g) => [g.id, g.label]);
export const SETTING_SPECS = Object.freeze([
  { key: 'cursorSpeed', label: 'Cursor speed', type: 'scale', levels: [0.6, 0.8, 1.0, 1.2, 1.4], ends: ['slow', 'fast'] },
  // no wink: in the third test the tester could not wink at all, so it left the lists
  { key: 'faceClickGesture', label: 'Click with', type: 'choice', options: [['', 'Look and hold (default)'], ['eyesShut', 'Close eyes, then open'], ...pickable] },
  { key: 'rightClickGesture', label: 'Right click with', type: 'choice', options: [['', 'Off'], ...pickable] },
  { key: 'scrollDownGesture', label: 'Scroll down with', type: 'choice', options: [['', 'Off'], ...pickable] },
  { key: 'scrollUpGesture', label: 'Scroll up with', type: 'choice', options: [['', 'Off'], ...pickable] },
  { key: 'smoothing', label: 'Cursor steadiness', type: 'scale', levels: [0.3, 0.5, 0.65, 0.8, 0.9], ends: ['quick', 'steady'] },
  { key: 'dwellEnabled', label: 'Hold-still click (keep the cursor still on a button)', type: 'bool' },
  { key: 'dwellMs', label: 'Hold-still time', type: 'scale', levels: [800, 1000, 1200, 1600, 2000], ends: ['short', 'long'] },
  { key: 'sound', label: 'Sounds', type: 'bool' },
  { key: 'lowMovement', label: 'Low-movement mode (small head turns move the cursor further)', type: 'bool' },
  { key: 'breakNudge', label: 'Remind me to rest my neck', type: 'bool' },
  { key: 'breakEveryMs', label: 'Rest reminder after this much head work', type: 'number', min: 60000, max: 600000, step: 60000, unit: 'min', scale: 60000, digits: 0 },
  { key: 'restMs', label: 'Length of a neck rest', type: 'number', min: 10000, max: 60000, step: 5000, unit: 's', scale: 1000, digits: 0 },
  { key: 'faceClickOn', label: 'Mouth/eyebrow click threshold (higher = harder to click)', type: 'number', min: 0.3, max: 0.85, step: 0.05, digits: 2 },
  { key: 'winkHoldMs', label: 'Wink hold time', type: 'number', min: 500, max: 3000, step: 250, unit: 's', scale: 1000, digits: 2 },
  { key: 'winkSwapEyes', label: 'Swap left/right eye', type: 'bool' },
  { key: 'eyesPauseHoldMs', label: 'Close both eyes to pause for', type: 'number', min: 1000, max: 4000, step: 500, unit: 's', scale: 1000, digits: 1 },
  { key: 'handEnabled', label: 'Extra, only if you can move a hand a little: hand gestures (fist = click, open palm = pause)', type: 'bool' },
]);

/** Which of the 5 levels (0..4) is closest to the value. */
export function levelIndex(spec, value) {
  let best = 0;
  spec.levels.forEach((v, i) => {
    if (Math.abs(v - value) < Math.abs(spec.levels[best] - value)) best = i;
  });
  return best;
}

/**
 * Hold-still click is the safety net: with no face move picked it is the only
 * way to click, so it cannot be switched off then (first test: switching it
 * off in the guide left the tester unable to click anything).
 */
export function canTurnOffDwell(settings) {
  return !!settings.faceClickEnabled;
}

/** Set a 'scale' setting to level i (0..4). Returns NEW settings. */
export function setLevel(settings, key, i) {
  const spec = SETTING_SPECS.find((s) => s.key === key);
  if (!spec || spec.type !== 'scale') return settings;
  const k = Math.min(spec.levels.length - 1, Math.max(0, i));
  return { ...settings, [key]: spec.levels[k] };
}

const round = (v, digits = 4) => Math.round(v * 10 ** digits) / 10 ** digits;

/**
 * Change one setting by one step. dir = +1 / -1 (numbers and choices) or
 * anything for booleans (toggle). Returns a NEW settings object.
 */
export function stepSetting(settings, key, dir = 1) {
  const spec = SETTING_SPECS.find((s) => s.key === key);
  if (!spec) return settings;
  const next = { ...settings };
  if (key === 'dwellEnabled' && settings.dwellEnabled && !canTurnOffDwell(settings)) return settings;
  if (spec.type === 'scale') return setLevel(settings, key, levelIndex(spec, settings[key]) + (dir >= 0 ? 1 : -1));
  if (spec.type === 'bool') {
    next[key] = !settings[key];
  } else if (spec.type === 'choice') {
    const ids = spec.options.map(([id]) => id);
    const i = Math.max(0, ids.indexOf(settings[key]));
    next[key] = ids[(i + (dir >= 0 ? 1 : -1) + ids.length) % ids.length];
  } else {
    const v = settings[key] + (dir >= 0 ? spec.step : -spec.step);
    next[key] = round(Math.min(spec.max, Math.max(spec.min, v)));
  }
  if (['rightClickGesture', 'scrollDownGesture', 'scrollUpGesture'].includes(key)) {
    // never two actions on one move: skip moves that are taken
    const taken = new Set([settings.faceClickEnabled ? settings.faceClickGesture : '', ...['rightClickGesture', 'scrollDownGesture', 'scrollUpGesture'].filter((k) => k !== key).map((k) => settings[k])].filter(Boolean));
    const ids = spec.options.map(([id]) => id);
    let i = Math.max(0, ids.indexOf(settings[key]));
    for (let n = 0; n < ids.length; n++) {
      i = (i + (dir >= 0 ? 1 : -1) + ids.length) % ids.length;
      if (!taken.has(ids[i])) break;
    }
    next[key] = ids[i];
  }
  if (key === 'faceClickOn') next.faceClickOff = round(next.faceClickOn / 2); // keep hysteresis
  return next;
}

export function formatSetting(spec, value) {
  if (spec.type === 'bool') return value ? 'On' : 'Off';
  if (spec.type === 'choice') return spec.options.find(([id]) => id === value)?.[1] ?? String(value);
  if (spec.type === 'scale') return `${levelIndex(spec, value) + 1} of ${spec.levels.length}`;
  const v = spec.scale ? value / spec.scale : value;
  return `${v.toFixed(spec.digits ?? 2)}${spec.unit ? ' ' + spec.unit : ''}`;
}

/**
 * Apply a settings change. Picking a click move ("Click with") also turns the
 * face click on; picking "Look and hold" ('') turns it off and keeps the
 * hold-still click on (then it is the only way to click).
 */
export function applySettingsPatch(settings, patch) {
  const next = { ...settings, ...patch };
  if ('faceClickGesture' in patch) {
    if (patch.faceClickGesture) next.faceClickEnabled = true;
    else {
      next.faceClickEnabled = false;
      next.dwellEnabled = true;
    }
  }
  return next;
}
