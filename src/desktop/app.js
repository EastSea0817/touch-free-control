// Desktop app wiring: camera -> MediaPipe -> the SAME input engine as the web
// prototype -> the REAL Windows mouse (through window.desktop from preload.cjs).
// Ideas from testing Google Project Gameface (Apache-2.0), rebuilt in JS:
// sidebar layout, step-by-step setup, per-gesture sensitivity with a live meter. My own additions:
// click lock, wink clicks, calibration, pre-start environment check,
// caregiver-once setup (after setup the app starts by itself).

import { createFaceTracker } from '../vision/faceTracker.js';
import { startCamera } from '../vision/camera.js';
import { createInputEngine } from '../core/inputEngine.js';
import { STATE } from '../core/inputController.js';
import { loadProfile, saveProfile } from '../data/profileStore.js';
import { createCalibration } from '../input/calibration.js';
import { createFeedback } from '../ui/feedback.js';
import { createCursorGate } from './cursorGate.js';
import { checkEnvironment, faceBox, averageBrightness } from './envCheck.js';
import { gestureMeters, stepSensitivity, clickIntent, GESTURE_HELP, DWELL_HELP } from './meters.js';
import { applySettingsPatch, canTurnOffDwell } from '../core/settings.js';
import { createSessionRecorder, addSession, describeSessions, diagnose, predictRisk, prescribe, sessionsCsv, clicksCsv } from '../core/usageStats.js';
import { loadStats, saveStats, clearStats } from '../data/statsStore.js';
import { createRestCoach } from '../core/restCoach.js';
import { restView, neckLabel, sameView } from './restView.js';
import { PICKABLE_GESTURES, EXTRA_ACTIONS, takenGestures, assignGesture, fireLevel } from '../input/gestures.js';
import { blendshapeValue } from '../input/faceClick.js';
import { createMissionBoard } from '../ui/missionBoard.js';
import { stepLabel, nextStep, shouldAutoStart, launchSettings, clickChoiceMade, START_COUNTDOWN_S } from './firstRun.js';

const $ = (s) => document.querySelector(s);
const desktop = window.desktop ?? null; // null when opened in a normal browser (tests)

// Since v0.6.4 the default click on the desktop is look-and-hold too: the
// real pointer resting still for the hold time clicks where it rests. The
// whole screen counts as a target (hitTest below), a ring at the pointer shows
// the progress, and after a click the pointer must move away before the next.

const profile = loadProfile();
let onboarded = profile.onboarded;
let settings = launchSettings({ ...profile.settings }, onboarded);
let range = profile.range;
let guideSeen = onboarded;
const PRACTICE_KEY = 'nohands.practiceDone.v1';
let practiceDone = (() => { try { return localStorage.getItem(PRACTICE_KEY) === '1'; } catch { return false; } })();
let board = null; // practice missions (created in bindUi)
let practicing = false; // the head moves a dot in the mission box; the real mouse stays normal

let screenInfo = { x: 0, y: 0, width: 1920, height: 1080 };
let tracker = null;
let engine = null;
let controlling = false; // true while the real mouse follows the head
let page = 'home';
let cameraChecked = false;
let calibration = null;
let lastVideoTime = -1;
let envOk = false;
let envFrames = 0;
let lastEnv = null;
const gate = createCursorGate();
const feedback = createFeedback(document.createElement('div'));
feedback.setMuted(!settings.sound);

// Neck clock ("5-minute neck" finding): counts real head work and SUGGESTS a
// rest. Same logic as the browser try-out (src/core/restCoach.js).
const coachOpts = (s) => ({ breakEveryMs: s.breakEveryMs, restMs: s.restMs, enabled: s.breakNudge });
const coach = createRestCoach(coachOpts(settings));
let nudgeOpen = false;
let shownView = null;

const video = $('#video'); // the small live view in the sidebar; tracking reads this one
const bigVideo = $('#video-big'); // the large preview on the camera page (same stream)
const canvas = document.createElement('canvas');
canvas.width = 64;
canvas.height = 36;
const ctx2d = canvas.getContext('2d', { willReadFrequently: true });

function save() {
  saveProfile({ settings, range, onboarded });
}

// ---------- usage insights (opt-in, numbers only, this computer only) ----------
let stats = loadStats();
let recorder = null;

function startRecording() {
  if (stats.optIn && !recorder) recorder = createSessionRecorder({ gesture: settings.faceClickEnabled ? settings.faceClickGesture : 'dwell', settings });
}

function stopRecording() {
  if (!recorder) return;
  stats.sessions = addSession(stats.sessions, recorder.finish());
  recorder = null;
  saveStats(stats);
}

// keep what was recorded if the window is closed while controlling
window.addEventListener('beforeunload', () => stopRecording());

// ---------- startup ----------
async function boot() {
  bindNav();
  go('home');
  renderStatus();
  if (desktop) {
    screenInfo = await desktop.getScreen();
    if (!(await desktop.mouseSupported())) $('#mouse-note').classList.remove('hidden');
    desktop.onShortcut((name) => {
      if (!engine) return;
      if (name === 'togglePause' && cancelCountdown()) return flash('Start cancelled.');
      if (name === 'togglePause') apply(engine.signal('togglePause', performance.now(), 'keyboard'));
      if (name === 'recenter') recenter();
      if (name === 'wrongClick') markWrongClick();
      if (name === 'restNow') restNow();
      if (name === 'restLater') restLater();
    });
  }
  try {
    await startCamera(video);
    bigVideo.srcObject = video.srcObject;
    bigVideo.play().catch(() => {});
    tracker = await createFaceTracker();
  } catch (err) {
    showError(err);
    return;
  }
  engine = createInputEngine({
    settings,
    range,
    screen: { width: screenInfo.width, height: screenInfo.height },
    // Look-and-hold needs a target: on the desktop any spot is one, but only
    // while Nohands drives the real mouse (or the practice dot). sticky: false,
    // so the bigger "sticky button" dead zone is not used everywhere.
    hitTest: () => ({ clickable: controlling || (practicing && page === 'practice'), sticky: false, key: null, risk: 'normal', role: null }),
  });
  bindUi();
  renderSettings();
  renderGestureChoice();
  // Never take over the mouse by surprise: only if the user chose
  // "Start Nohands when the app opens" (src/desktop/firstRun.js).
  if (shouldAutoStart({ onboarded, startOnLaunch: settings.startOnLaunch })) {
    setControl(true);
    flash('Nohands started. To stop: Ctrl+Alt+P or the Mouse control switch.');
  }
  renderStatus();
  // A timer, not requestAnimationFrame: rAF stops when the window is minimized
  // or hidden, but the mouse must keep working while other apps are in front.
  setInterval(loop, 1000 / 30);
}

function showError(err) {
  const msg = {
    permission: 'Camera permission was refused. Allow the camera for this app and restart it.',
    'no-camera': 'No camera was found. Connect a webcam and restart the app.',
    busy: 'The camera is used by another app (for example a video call). Close it and restart.',
  }[err?.code] ?? `Could not start: ${err?.message ?? err}. Check the internet connection (the face model is downloaded on first start).`;
  const el = $('#error');
  el.textContent = msg;
  el.classList.remove('hidden');
  renderStatus('error');
}

// ---------- main loop ----------
function loop() {
  if (!tracker || video.readyState < 2 || video.currentTime === lastVideoTime) return;
  lastVideoTime = video.currentTime;
  const t = performance.now();
  const face = tracker.detect(video, t);
  const frame = { t, face: face ? { pose: face.pose, blendshapes: face.blendshapes } : null, hand: null };

  if ((envFrames++ & 7) === 0) updateEnvironment(face);
  if (calibration) return stepCalibration(face, t);

  const r = engine.process(frame);
  if (page === 'click') {
    renderMeters(face?.blendshapes ?? null);
    renderExtraMeters(face?.blendshapes ?? null);
  }
  updateRest(r, face, t);

  if (controlling) {
    const paused = r.state === STATE.PAUSED;
    const intent = clickIntent(face?.blendshapes ?? null, settings, r.progress.face) ? 1 : 0;
    const g = gate.update(r.cursor, intent, paused);
    recorder?.frame({ face: !!face, cursor: r.cursor });
    if (g.move && desktop) desktop.moveMouse(g.move.x + screenInfo.x, g.move.y + screenInfo.y);
    showDwellRing(paused ? 0 : r.progress.dwell, g.clickAt);
    apply(r.actions, g.clickAt);
  } else if (practicing && page === 'practice') {
    showDwellRing(0);
    stepPractice(r);
  } else {
    showDwellRing(0);
    apply(r.actions.filter((a) => a.type !== 'click'));
  }
}

// Ring around the real pointer while a look-and-hold click fills up
// (electron/ring.html, click-through). Sent only when it changes visibly.
let ringSent = 0;
function showDwellRing(progress, at = null) {
  const p = progress > 0.05 && at ? Math.round(progress * 20) / 20 : 0;
  if (p === ringSent) return;
  ringSent = p;
  desktop?.dwellRing?.(p ? { x: at.x + screenInfo.x, y: at.y + screenInfo.y, progress: p } : null);
}

function apply(actions, clickAt = null) {
  for (const a of actions) {
    if (a.type === 'click' && controlling) {
      const p = clickAt ?? engine.cursor;
      desktop?.click(a.button === 'right' ? 'right' : 'left', p.x + screenInfo.x, p.y + screenInfo.y);
      feedback.beep(a.button === 'right' ? 'right' : 'click');
      recorder?.click();
    } else if (a.type === 'scroll' && controlling) {
      desktop?.scroll?.(a.dir);
      recorder?.click?.();
    } else if (a.type === 'state') {
      renderStatus();
    } else if (a.type === 'paused') {
      feedback.beep('pause');
      recorder?.pause();
      flash('Paused. Nothing will be clicked and the cursor stays still.');
    } else if (a.type === 'resumed') {
      feedback.beep('resume');
      flash('Resumed.');    } else if (a.type === 'eyeArmed') {
      feedback.beep('armed'); // "open your eyes now" (close-eyes click)
    }
  }
}

let flashTimer = null;
function flash(text) {
  const el = $('#flash');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => el.classList.add('hidden'), 2500);
}

// ---------- neck rest ----------
function updateRest(r, face, t) {
  const paused = r.state === STATE.PAUSED;
  // With mouse control off the head is not working, so that time counts as rest too.
  const c = coach.update({ t, pose: controlling ? face?.pose ?? null : null, paused: paused || !controlling });
  if (c.nudge && controlling && !paused) {
    nudgeOpen = true;
    feedback.beep('confirm');
  }
  if (paused) nudgeOpen = false; // the user took the rest
  if (c.rested && controlling) feedback.beep('resume');

  const view = restView({ controlling, paused, nudgeOpen, coach: c, restMs: settings.restMs });
  if (!sameView(view, shownView)) {
    shownView = view;
    desktop?.showOverlay(view);
  }
  const chip = $('#neck-chip');
  chip.querySelector('.fill').style.width = `${Math.round(Math.min(1, c.load) * 100)}%`;
  chip.classList.toggle('tired', c.load >= 1);
  chip.querySelector('.neck-text').textContent = neckLabel(c.workMs, settings.breakEveryMs);
}

function restNow() {
  nudgeOpen = false;
  if (engine && engine.controller.state !== STATE.PAUSED) apply(engine.signal('togglePause', performance.now(), 'mouse'));
}

function restLater() {
  nudgeOpen = false;
  coach.snooze();
  flash('OK. I will ask again in a couple of minutes.');
}

// ---------- status (sidebar card) ----------
function renderStatus(forced) {
  const paused = engine?.controller.state === STATE.PAUSED;
  const kind = forced ?? (!engine ? 'starting' : !controlling ? 'off' : paused ? 'paused' : 'on');
  $('#state').textContent = {
    starting: 'Starting the camera…',
    error: 'Something went wrong',
    off: 'Mouse control is off',
    paused: 'Paused',
    on: 'Controlling the mouse',
  }[kind];
  $('#status-card').dataset.kind = kind;
  const sw = $('#control-switch');
  sw.setAttribute('aria-checked', String(controlling));
  sw.disabled = !engine;
  const pause = $('#btn-pause');
  pause.textContent = paused ? 'Resume' : 'Pause';
  pause.classList.toggle('hidden', !controlling);
  $('#btn-begin').classList.toggle('hidden', onboarded);
  const start = $('#btn-start');
  start.classList.toggle('hidden', !onboarded);
  start.textContent = controlling ? 'Stop Nohands' : 'Start Nohands';
  start.classList.toggle('primary', !controlling);
  start.classList.toggle('tonal', controlling);
  renderStepMarks();
}

function renderStepMarks() {
  const done = { guide: guideSeen, camera: onboarded || cameraChecked, range: onboarded || !!range, click: onboarded, speed: onboarded };
  document.querySelectorAll('.step-mark').forEach((m) => {
    m.classList.toggle('done', !!done[m.dataset.for]);
    m.innerHTML = done[m.dataset.for] ? '<svg><use href="#i-check" /></svg>' : '';
  });
}

// Turning Nohands ON from a button: a short countdown first, so the pointer
// never jumps away while the user still holds the normal mouse.
let countdownTimer = null;
function startNohands() {
  if (controlling || countdownTimer || !engine) return;
  if (!practiceDone) return openPractice();
  const el = $('#countdown');
  let n = START_COUNTDOWN_S;
  const tick = () => {
    if (n === 0) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      el.classList.add('hidden');
      setControl(true);
      flash('Nohands is on. To stop: Ctrl+Alt+P, close both eyes for 2 s, or the Mouse control switch.');
      return;
    }
    el.innerHTML = `<span>Nohands starts in ${n}…<small>Let go of the mouse and look at the middle of the screen.</small><small>Changed your mind? Press Ctrl+Alt+P or the switch.</small></span>`;
    el.classList.remove('hidden');
    n -= 1;
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}

function cancelCountdown() {
  if (!countdownTimer) return false;
  clearInterval(countdownTimer);
  countdownTimer = null;
  $('#countdown').classList.add('hidden');
  return true;
}

function toggleControl() {
  if (cancelCountdown()) return;
  if (controlling) setControl(false);
  else startNohands();
}

function setControl(on) {
  controlling = on;
  gate.reset();
  if (on) startRecording();
  else stopRecording();
  if (!on) nudgeOpen = false;
  if (on) {
    feedback.unlockAudio();
    onboarded = true;
    save();
  }
  renderStatus();
}

// ---------- pages ----------
function go(name) {
  page = name;
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('hidden', p.dataset.page !== name));
  document.querySelectorAll('#nav [data-page]').forEach((b) => b.classList.toggle('cur', b.dataset.page === name));
  if (name === 'camera') $('#next-camera').disabled = !envOk;
  if (name === 'range') $('#range-status').textContent = range ? 'I have a saved range. Start again to replace it.' : '';
  if (name === 'click') renderGestureChoice();
  if (name !== 'practice') practicing = false;
  if (name === 'practice') {
    board?.render();
    renderPractice();
  }
  if (name === 'guide') {
    guideSeen = true;
    renderStepMarks();
  }
  const no = document.querySelector(`.page[data-page="${name}"] .step-no`);
  if (no) no.textContent = stepLabel(name);
  if (name === 'insights') renderInsights();
  $('.main').scrollTop = 0;
}

function bindNav() {
  document.addEventListener('click', (e) => {
    const n = e.target.closest('#nav [data-page], [data-go]');
    if (n) go(n.dataset.go ?? n.dataset.page);
  });
}

function recenter() {
  // forget the auto range: the next second of looking at the middle becomes the centre
  range = null;
  engine.recenter();
  gate.reset();
  save();
  renderStepMarks();
  flash('Re-centered. Look at the middle of the screen for a second.');
}

// ---------- environment check ----------
const CHECKS = {
  light: { codes: ['dark', 'bright'], ok: 'The light is good.' },
  distance: { codes: ['far', 'near'], ok: 'You are at a good distance.' },
  position: { codes: ['offCenter'], ok: 'Your face is in the middle.' },
};

function updateEnvironment(face) {
  let brightness = null;
  try {
    ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
    brightness = averageBrightness(ctx2d.getImageData(0, 0, canvas.width, canvas.height).data, 1);
  } catch {
    brightness = null;
  }
  const box = face ? faceBox(face.landmarks) : null;
  const env = checkEnvironment({ brightness, face: box });
  envOk = env.ok;
  if (recorder) {
    const code = (list) => env.hints.find((h) => list.includes(h.code))?.code;
    recorder.env({ light: code(['dark', 'bright']) ?? 'ok', distance: code(['far', 'near']) ?? 'ok' });
  }
  if (env.ok && !cameraChecked) {
    cameraChecked = true;
    renderStepMarks();
  }
  const key = env.hints.map((h) => h.code).join();
  if (key !== lastEnv) {
    lastEnv = key;
    const noFace = env.hints.find((h) => h.code === 'noFace');
    for (const [name, c] of Object.entries(CHECKS)) {
      const li = document.querySelector(`#checks [data-check="${name}"]`);
      const hint = env.hints.find((h) => c.codes.includes(h.code)) ?? (name !== 'light' ? noFace : null);
      li.dataset.state = hint ? 'bad' : 'ok';
      li.querySelector('[data-text]').textContent = hint ? hint.text : c.ok;
      li.querySelector('.ck-state').innerHTML = `<svg><use href="#${hint ? 'i-dot' : 'i-check'}" /></svg>`;
    }
  }
  const ff = $('#face-frame');
  ff.classList.toggle('good', env.ok);
  if (box) {
    ff.style.left = `${(box.cx - box.width / 2) * 100}%`;
    ff.style.width = `${box.width * 100}%`;
    ff.style.top = `${(box.cy - box.width * 0.75) * 100}%`;
    ff.style.height = `${box.width * 1.5 * 100}%`;
    ff.style.display = 'block';
  } else {
    ff.style.display = 'none';
  }
  if (page === 'camera') $('#next-camera').disabled = !env.ok;
}

// ---------- calibration (full screen) ----------
let controlBeforeCalibration = false;
async function startCalibration() {
  controlBeforeCalibration = controlling;
  controlling = false;
  if (desktop) await desktop.setFullScreen(true);
  calibration = createCalibration();
  $('#calibration').classList.remove('hidden');
}

async function endCalibration(newRange) {
  calibration = null;
  $('#calibration').classList.add('hidden');
  if (desktop) await desktop.setFullScreen(false);
  if (newRange) {
    range = newRange;
    engine.setRange(range);
    save();
  }
  controlling = controlBeforeCalibration;
  gate.reset();
  renderStatus();
  go(newRange || !onboarded ? 'click' : 'range');
  if (!newRange) flash('I could not finish the head range. I kept the previous one.');
}

function stepCalibration(face, t) {
  const r = calibration.feed(face?.pose ?? null, t);
  if (r.done) return endCalibration(r.failed ? null : r.range);
  const dot = $('#cal-dot');
  dot.style.left = `${r.step.screen.x * 100}%`;
  dot.style.top = `${r.step.screen.y * 100}%`;
  $('#cal-fill').style.transform = `scale(${r.progress})`;
  $('#cal-msg').textContent = !face
    ? 'I cannot see your face.'
    : r.waitingForMove
      ? `${r.step.arrow} Turn your head toward ${r.step.label} and look straight at the circle.`
      : `${r.step.arrow} Hold still… (${calibration.stepIndex + 1} / 5)`;
}

// ---------- gesture choice and meters ----------
const GESTURE_EMOJI = Object.freeze({
  '': '⏳', jawOpen: '😮', browInnerUp: '🤨', mouthSmile: '😁', mouthLeft: '😏', mouthRight: '😏', mouthPucker: '😗', browDown: '😠', wink: '😉', eyesShut: '😌',
});

function renderGestureCards() {
  const host = $('#gesture-choice');
  if (host.childElementCount) return;
  const cards = [
    { id: '', label: 'Look and hold (recommended)', hint: 'Keep the pointer still on a spot for about 1 second. No face move needed.' },
    ...PICKABLE_GESTURES.map((g) => ({ id: g.id, label: `${g.label} (optional)`, hint: g.hint })),
    { id: 'eyesShut', label: 'Close eyes, then open (optional)', hint: 'Close both eyes to freeze the pointer, open them to click.' }];
  host.innerHTML = cards
    .map((g) => `<button class="gesture" data-g="${g.id}"><span class="g-emoji" aria-hidden="true"${g.id === 'mouthRight' ? ' style="transform:scaleX(-1)"' : ''}>${GESTURE_EMOJI[g.id]}</span><b>${g.label}</b><small>${g.hint}</small></button>`)
    .join('');
}

function renderExtraMap() {
  const host = $('#extra-map');
  host.innerHTML = EXTRA_ACTIONS.map((a) => {
    const taken = takenGestures(settings, a.key);
    const chips = [['', 'Off'], ...PICKABLE_GESTURES.map((g) => [g.id, `${GESTURE_EMOJI[g.id]} ${g.label}`])]
      .map(([id, label]) => `<button class="x-chip${settings[a.key] === id ? ' sel' : ''}" data-x="${a.key}" data-id="${id}"${id && taken.has(id) ? ' disabled title="Already used"' : ''}>${label}</button>`)
      .join('');
    return `<div class="x-row"><b>${a.emoji} ${a.label}</b><div class="x-chips">${chips}</div>${
      settings[a.key] ? `<div class="x-meter" data-meter="${a.key}"><span class="fill"></span></div>` : ''}</div>`;
  }).join('');
}

function renderExtraMeters(bs) {
  for (const a of EXTRA_ACTIONS) {
    const m = document.querySelector(`[data-meter="${a.key}"]`);
    if (!m || !settings[a.key]) continue;
    const v = blendshapeValue(bs, settings[a.key]) ?? 0;
    m.querySelector('.fill').style.width = `${Math.round(Math.min(1, v) * 100)}%`;
    m.classList.toggle('pass', v >= fireLevel(settings[a.key], settings.faceClickOn));
  }
}

function renderGestureChoice() {
  renderGestureCards();
  renderExtraMap();
  const faceClick = !!(settings.faceClickEnabled && settings.faceClickGesture);
  document.querySelectorAll('#gesture-choice [data-g]').forEach((b) => {
    const sel = faceClick ? b.dataset.g === settings.faceClickGesture : b.dataset.g === '';
    b.classList.toggle('sel', sel);
    b.setAttribute('aria-pressed', String(sel));
  });
  $('#gesture-help').textContent = faceClick ? GESTURE_HELP[settings.faceClickGesture] ?? '' : DWELL_HELP;
  $('#meters').classList.toggle('hidden', !faceClick);
  $('#next-click').disabled = !clickChoiceMade(settings);
}

function renderMeters(blendshapes) {
  const host = $('#meters');
  const meters = gestureMeters(blendshapes, settings);
  if (host.dataset.sig !== settings.faceClickGesture) {
    host.dataset.sig = settings.faceClickGesture;
    host.innerHTML = meters
      .map(
        (m) => `<div class="meter" data-id="${m.id}">
          <div class="meter-label"><span>${m.label}</span><span class="meter-state"></span></div>
          <div class="meter-row">
            <button class="pm" data-id="${m.id}" data-d="-1" aria-label="Easier to click">−</button>
            <div class="bar"><div class="fill"></div><div class="line"></div></div>
            <button class="pm" data-id="${m.id}" data-d="1" aria-label="Harder to click">+</button>
          </div></div>`,
      )
      .join('');
  }
  for (const m of meters) {
    const el = host.querySelector(`.meter[data-id="${m.id}"]`);
    if (!el) continue;
    const pass = m.value !== null && m.value >= m.threshold;
    el.querySelector('.fill').style.width = `${Math.round((m.value ?? 0) * 100)}%`;
    el.querySelector('.line').style.left = `${Math.round(m.threshold * 100)}%`;
    const st = el.querySelector('.meter-state');
    st.textContent = m.value === null ? 'I cannot see your face' : pass ? 'Click' : '';
    st.classList.toggle('muted', !pass);
    el.classList.toggle('pass', pass);
  }
}

// ---------- settings (big − / + buttons) ----------
const SETTINGS_ROWS = [
  { key: 'cursorSpeed', label: 'Cursor speed', help: 'How far the cursor moves when I turn my head.', step: 0.1, min: 0.4, max: 1.6, fmt: (v) => `${v.toFixed(1)}×` },
  { key: 'smoothing', label: 'Smoothing', help: 'Higher is steadier but a little slower.', step: 0.1, min: 0, max: 1, fmt: (v) => v.toFixed(1) },
  { key: 'dwellMs', label: 'Look-and-hold time', help: 'How long I keep the pointer still for a click.', step: 200, min: 600, max: 3000, fmt: (v) => `${(v / 1000).toFixed(1)} s` },
  { key: 'winkHoldMs', label: 'Wink hold time', help: 'How long I keep one eye closed to click.', step: 250, min: 500, max: 3000, fmt: (v) => `${(v / 1000).toFixed(2)} s` },
  { key: 'eyesPauseHoldMs', label: 'Pause hold time', help: 'How long I close both eyes to pause.', step: 500, min: 1000, max: 4000, fmt: (v) => `${(v / 1000).toFixed(1)} s` },
];
const REST_ROWS = [
  { key: 'breakEveryMs', label: 'Suggest a rest after', help: 'Minutes of real head movement. Reading with a still head does not count.', step: 60000, min: 120000, max: 600000, fmt: (v) => `${Math.round(v / 60000)} min` },
];
const TOGGLES = [
  { id: 'dwell', key: 'dwellEnabled', label: 'Look-and-hold click', help: 'Keep the pointer still to click. Stays on while it is your only click.' },
  { id: 'swap', key: 'winkSwapEyes', label: 'Swap left and right eye', help: 'Use this if the camera image is not mirrored.' },
  { id: 'sound', key: 'sound', label: 'Click sounds', help: 'A short sound for each click and pause.' },
];
const SPEED_ROWS = [SETTINGS_ROWS[0]];
const SPEED_TOGGLES = [
  { id: 'lowmove', key: 'lowMovement', label: 'Low-movement mode', help: 'Small head turns move the pointer further (1.8×), a little steadier.' },
  { id: 'autostart', key: 'startOnLaunch', label: 'Start Nohands when the app opens', help: 'For someone who always uses Nohands. Off: start it yourself with the switch.' },
];
const REST_TOGGLES = [
  { id: 'nudge', key: 'breakNudge', label: 'Neck rest reminder', help: 'A small card over every program suggests a 20 s rest. It never pauses by itself.' },
  { id: 'lowmove', key: 'lowMovement', label: 'Low-movement mode', help: 'Small head turns move the cursor further (1.8×), a little steadier.' },
];
const ALL_ROWS = [...SETTINGS_ROWS, ...REST_ROWS];
const ALL_TOGGLES = [...TOGGLES, ...REST_TOGGLES, ...SPEED_TOGGLES];

const stepperHtml = (rows) =>
  rows
    .map(
      (r) => `<div class="set-row"><div class="set-text"><b>${r.label}</b><small>${r.help}</small></div>
        <div class="stepper">
          <button class="pm" data-set="${r.key}" data-d="-1" aria-label="Less">−</button>
          <div class="step-mid"><output data-v="${r.key}">${r.fmt(settings[r.key])}</output><div class="mini-track"><span data-t="${r.key}"></span></div></div>
          <button class="pm" data-set="${r.key}" data-d="1" aria-label="More">+</button>
        </div></div>`,
    )
    .join('');
const toggleHtml = (toggles) =>
  toggles
    .map(
      (t) => `<div class="set-row"><div class="set-text"><b>${t.label}</b><small>${t.help}</small></div>
        <button class="switch" data-toggle="${t.key}" role="switch" aria-checked="${!!settings[t.key]}" aria-label="${t.label}"><span></span></button></div>`,
    )
    .join('');

function renderSettings() {
  $('#settings').innerHTML = stepperHtml(SETTINGS_ROWS) + toggleHtml(TOGGLES);
  $('#rest-settings').innerHTML = toggleHtml(REST_TOGGLES) + stepperHtml(REST_ROWS);
  $('#speed-settings').innerHTML = stepperHtml(SPEED_ROWS) + toggleHtml(SPEED_TOGGLES);
  ALL_ROWS.forEach(renderTrack);
}

// the same setting can appear on two pages (speed on Cursor and on Speed & start)
function renderTrack(row) {
  document.querySelectorAll(`[data-v="${row.key}"]`).forEach((el) => (el.textContent = row.fmt(settings[row.key])));
  document.querySelectorAll(`[data-t="${row.key}"]`).forEach((el) => (el.style.width = `${((settings[row.key] - row.min) / (row.max - row.min)) * 100}%`));
}

function renderToggle(key) {
  document.querySelectorAll(`.switch[data-toggle="${key}"]`).forEach((el) => el.setAttribute('aria-checked', String(!!settings[key])));
}

function setSettings(next) {
  settings = { ...settings, ...next };
  engine.configure(settings);
  feedback.setMuted(!settings.sound);
  coach.configure(coachOpts(settings));
  if (!settings.breakNudge) nudgeOpen = false;
  save();
}

// ---------- practice missions ----------
// The head moves a dot inside the mission box only. The normal mouse keeps
// working the whole time; nothing outside the box is moved or clicked.
function openPractice() {
  if (controlling) setControl(false); // practice never drives the real mouse
  practicing = true;
  go('practice');
}

function finishPractice() {
  practiceDone = true;
  try { localStorage.setItem(PRACTICE_KEY, '1'); } catch { /* private mode */ }
}

function practiceDot() {
  const box = document.querySelector('#practice-board #mb-box');
  if (!box) return null;
  let dot = box.querySelector('.p-dot');
  if (!dot) {
    dot = document.createElement('span');
    dot.className = 'p-dot';
    dot.setAttribute('aria-hidden', 'true');
    box.appendChild(dot);
  }
  return { box, dot };
}

function stepPractice(r) {
  if (!board) return;
  board.paused(r.state === STATE.PAUSED);
  const d = practiceDot();
  if (!d) return;
  const nx = Math.min(1, Math.max(0, r.cursor.x / screenInfo.width));
  const ny = Math.min(1, Math.max(0, r.cursor.y / screenInfo.height));
  d.dot.style.left = `${nx * 100}%`;
  d.dot.style.top = `${ny * 100}%`;
  const rect = d.box.getBoundingClientRect();
  const cx = rect.left + nx * rect.width;
  const cy = rect.top + ny * rect.height;
  board.pointer(cx, cy);
  for (const a of r.actions) {
    if (a.type === 'click') {
      const el = document.elementFromPoint(cx, cy);
      const opts = { bubbles: true, cancelable: true, clientX: cx, clientY: cy };
      if (!el || !d.box.contains(el)) feedback.beep(a.button === 'right' ? 'right' : 'click');
      else if (a.button === 'right') el.dispatchEvent(new MouseEvent('contextmenu', { ...opts, button: 2 }));
      else el.dispatchEvent(new MouseEvent('click', opts));
    } else if (a.type === 'scroll') {
      board.scroll(a.dir);
    } else {
      apply([a]);
    }
  }
}

function renderPractice() {
  if (!board) return;
  const start = $('#practice-start');
  const skip = $('#practice-skip');
  if (board.finished) {
    if (!practiceDone) finishPractice();
    practicing = false;
    $('#practice-text').textContent = 'Now Nohands can move your real mouse in every app. Press Start Nohands when you are ready: you get a 3-second countdown first.';
    start.textContent = 'Start Nohands';
    start.classList.remove('hidden');
    skip.textContent = 'Not now';
    return;
  }
  $('#practice-text').textContent = practicing
    ? 'Your normal mouse keeps working. Only the dot in the box follows your head, so nothing else gets clicked.'
    : 'A short warm-up before Nohands moves your real mouse. Your normal mouse keeps working.';
  start.textContent = 'Begin practice';
  start.classList.toggle('hidden', practicing);
  skip.textContent = 'Skip practice';
}

function bindPractice() {
  board = createMissionBoard({
    root: $('#practice-board'),
    getSettings: () => settings,
    feedback: { beep: (k) => feedback.beep(k), toast: (t) => flash(t) },
    onSetup: () => go('click'),
    onFinished: () => setTimeout(renderPractice, 0),
  });
  board.render();
  $('#practice-start').onclick = () => {
    if (board.finished) return startNohands();
    openPractice();
  };
  $('#practice-skip').onclick = () => {
    const wasDone = board.finished;
    finishPractice();
    practicing = false;
    if (wasDone) return go('home');
    startNohands(); // skipped: straight to the 3-second countdown
  };
}

function bindUi() {
  bindPractice();
  $('#btn-begin').onclick = () => go('guide');
  $('#next-guide').onclick = () => go(nextStep('guide'));
  $('#btn-start').onclick = () => toggleControl();
  $('#control-switch').onclick = () => toggleControl();
  $('#btn-start-nohands').onclick = () => {
    if (controlling) return go('home');
    startNohands();
  };
  $('#next-camera').onclick = () => go(nextStep('camera'));
  $('#cal-start').onclick = () => startCalibration();
  $('#cal-skip').onclick = () => go('click');
  $('#next-click').onclick = () => go(nextStep('click'));
  $('#btn-pause').onclick = () => apply(engine.signal('togglePause', performance.now(), 'mouse'));
  $('#btn-recenter').onclick = () => recenter();
  $('#btn-setup').onclick = () => go('guide');
  $('#stats-optin').onclick = () => setOptIn(!stats.optIn);
  $('#btn-wrong').onclick = () => markWrongClick();
  $('#btn-export').onclick = () => exportCsv();
  $('#btn-clear-stats').onclick = () => {
    stopRecording();
    stats = { optIn: stats.optIn, sessions: [] };
    clearStats();
    saveStats(stats);
    startRecordingIfControlling();
    renderInsights();
    flash('Your usage numbers were deleted.');
  };
  setInterval(() => {
    if (page === 'insights') renderInsights();
  }, 2000);

  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]');
    if (x) {
      setSettings(assignGesture(settings, x.dataset.x, x.dataset.id));
      renderGestureChoice();
      return;
    }
    const g = e.target.closest('[data-g]');
    if (g) {
      // the main click move cannot also be an extra action ('' = look and hold)
      const id = g.dataset.g;
      const freed = id ? Object.fromEntries(EXTRA_ACTIONS.filter((a) => settings[a.key] === id).map((a) => [a.key, ''])) : {};
      setSettings(applySettingsPatch(settings, { ...freed, faceClickGesture: id }));
      renderGestureChoice();
      renderToggle('dwellEnabled');
      return;
    }
    const pm = e.target.closest('.pm[data-id]');
    if (pm) {
      setSettings(stepSensitivity(settings, pm.dataset.id, Number(pm.dataset.d)));
      return;
    }
    const s = e.target.closest('.pm[data-set]');
    if (s) {
      const row = ALL_ROWS.find((r) => r.key === s.dataset.set);
      const v = Math.round((settings[row.key] + row.step * Number(s.dataset.d)) * 1000) / 1000;
      setSettings({ [row.key]: Math.min(row.max, Math.max(row.min, v)) });
      renderTrack(row);
      return;
    }
    const key = e.target.closest('.switch[data-toggle]')?.dataset.toggle;
    const t = key && ALL_TOGGLES.find((x) => x.key === key);
    if (t) {
      if (t.key === 'dwellEnabled' && settings.dwellEnabled && !canTurnOffDwell(settings)) {
        flash('Look-and-hold stays on: it is your only way to click. Pick a face click first (Click gestures).');
        return;
      }
      setSettings({ [t.key]: !settings[t.key] });
      renderToggle(t.key);
      if (t.key === 'lowMovement') flash(settings.lowMovement ? 'Low-movement mode on: small head turns move the cursor further.' : 'Low-movement mode off.');
    }
  });
}

// ---------- My insights page (Lesson 23: descriptive, diagnostic, predictive, prescriptive) ----------
function startRecordingIfControlling() {
  if (controlling) startRecording();
}

function setOptIn(on) {
  stats.optIn = on;
  if (on) startRecordingIfControlling();
  else stopRecording();
  saveStats(stats);
  renderInsights();
}

function markWrongClick() {
  if (!recorder) return flash(stats.optIn ? 'Start mouse control first.' : 'Turn on "Keep usage numbers" in My insights first.');
  flash(recorder.markWrong() ? 'Thanks. I noted that the last click was wrong.' : 'There was no click in the last 15 seconds.');
  if (page === 'insights') renderInsights();
}

function esc(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function renderInsights() {
  $('#stats-optin').setAttribute('aria-checked', String(stats.optIn));
  $('#insights-body').classList.toggle('off', !stats.optIn);
  // include the running session so the numbers move while you use the app
  const live = recorder ? { ...recorder.session, clicks: recorder.session.clicks.slice() } : null;
  const sessions = live ? [...stats.sessions, live] : stats.sessions;

  // 1. Descriptive
  const d = describeSessions(sessions);
  const kpi = (v, label) => `<div class="kpi"><b>${v}</b><small>${label}</small></div>`;
  $('#ins-kpis').innerHTML =
    kpi(d.successRate === null ? '–' : `${d.successRate}%`, 'clicks that were right') +
    kpi(d.wrongPer10, 'wrong clicks / 10 min') +
    kpi(d.minutes, `minutes in ${d.sessions} session${d.sessions === 1 ? '' : 's'}`);
  const max = Math.max(1, ...d.recent.map((r) => r.clicks));
  $('#ins-bars').innerHTML = d.recent.length
    ? d.recent
        .map((r) => {
          const ok = ((r.clicks - r.wrong) / max) * 100;
          const bad = (r.wrong / max) * 100;
          return `<div class="bar-col" title="${r.clicks} clicks, ${r.wrong} wrong, ${r.minutes} min"><div class="bad" style="height:${bad}%"></div><div class="ok" style="height:${ok}%"></div></div>`;
        })
        .join('')
    : '<p class="muted">No sessions yet.</p>';

  // 2. Diagnostic
  const dx = diagnose(sessions);
  $('#ins-why').innerHTML = dx.findings.length
    ? dx.findings.map((f) => `<li><span>${esc(f.text)}<small>${f.wrongRate}% wrong vs ${f.baseRate}% otherwise</small></span></li>`).join('')
    : `<li><span>${dx.enough ? 'Nothing stands out. Clicks go wrong about equally everywhere.' : 'Need more clicks to compare situations.'}<small>Based on ${dx.clicksUsed} clicks.</small></span></li>`;

  // 3. Predictive
  const risk = predictRisk(live);
  const label = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' }[risk.level] ?? 'Waiting';
  $('#ins-risk').innerHTML = live
    ? `<span class="risk-badge" data-level="${risk.level ?? ''}">${label}</span><span>${esc(risk.reason)}</span>`
    : '<span class="muted">Start mouse control to see how this session is going.</span>';

  // 4. Prescriptive (the user approves every change)
  const todo = prescribe({ summary: d, findings: dx.findings, risk, settings, current: live });
  $('#ins-todo').innerHTML = todo.length
    ? todo
        .map(
          (t, i) => `<li><span>${esc(t.text)}<small>${esc(t.why)}</small></span>${
            t.patch ? `<button class="btn tonal" data-apply="${i}">Apply</button>` : t.go ? `<button class="btn text" data-go="${t.go}">Open</button>` : ''
          }</li>`,
        )
        .join('')
    : '<li><span>No changes needed right now.</span></li>';
  $('#ins-todo').onclick = (e) => {
    const b = e.target.closest('[data-apply]');
    if (!b) return;
    const t = todo[Number(b.dataset.apply)];
    setSettings(t.patch);
    renderSettings();
    renderGestureChoice();
    flash(`Applied: ${t.text}`);
    renderInsights();
  };
}

function exportCsv() {
  const all = recorder ? [...stats.sessions, recorder.session] : stats.sessions;
  for (const [name, text] of [
    ['nohands-sessions.csv', sessionsCsv(all)],
    ['nohands-clicks.csv', clicksCsv(all)],
  ]) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}

boot();
