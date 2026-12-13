// Start-up guide: privacy -> camera check -> choose how to click.
// Every step works with the virtual cursor (dwell is on by default).
import { createMoveMapper } from '../moveMapper.js';
import { assignGesture, EXTRA_ACTIONS, gestureLabel } from '../../input/gestures.js';

// Face width in units of the video height: about 0.25-0.6 at a normal laptop distance.
const FACE_MIN = 0.22;
const FACE_MAX = 0.75;

const CLICK_HINTS = {
  wink: 'wink your left eye and hold it until the ring is full (right eye = right click)',
  jawOpen: 'open your mouth for a moment',
  browInnerUp: 'raise your eyebrows for a moment',
  eyesShut: 'close both eyes for about a second, then open them',
};

/**
 * "How to press a button" line. The default click (v0.6.4) is look-and-hold:
 * no face move clicks until the user picks one in Settings.
 */
export function howToPressText(s) {
  const ways = [];
  if (s.dwellEnabled) ways.push('look at it and hold the cursor still for about 1 second');
  if (s.faceClickEnabled) ways.push(CLICK_HINTS[s.faceClickGesture] ?? CLICK_HINTS.wink);
  if (s.handEnabled) ways.push('make a fist');
  let text = 'Move the cursor by turning your head.';
  if (ways.length) text += ` To press a button, ${ways.join(', or ')}.`;
  const extras = EXTRA_ACTIONS.filter((a) => s[a.key]).map((a) => `${gestureLabel(s[a.key]).toLowerCase()} = ${a.label.toLowerCase()}`);
  if (extras.length) text += ` Hold a face move for a moment: ${extras.join(', ')}.`;
  return text;
}

/** Text for the two extra-option buttons: on/off plus what the option actually does. */
export function optionLabels(s) {
  return {
    dwell: { on: !!s.dwellEnabled, icon: '⏳', title: `Extra: hold-still (dwell) click: ${s.dwellEnabled ? 'on' : 'off'}`, help: 'Keep the cursor still on a button for a moment (about 1 s) to click it. Good when a face move is tiring.' },
    hand: { on: !!s.handEnabled, icon: '✊ 🖐️', title: `Extra: hand gestures: ${s.handEnabled ? 'on' : 'off'}`, help: 'For people who can move a hand a little: show a fist ✊ to click, hold an open palm 🖐️ to pause.' },
  };
}

export function cameraCheck(frame) {
  const face = frame?.face;
  if (!face) return { face: false, distance: null, center: null };
  const w = face.pose.faceWidth;
  const distance = w < FACE_MIN ? 'far' : w > FACE_MAX ? 'near' : 'ok';
  const nose = face.landmarks?.[1];
  const center = nose ? Math.abs(nose.x - 0.5) < 0.2 && Math.abs(nose.y - 0.5) < 0.25 : null;
  return { face: true, distance, center };
}

export function createOnboarding({ root, app }) {
  const steps = [...root.querySelectorAll('.onb-step')];
  let step = 1;
  // Step 3 also maps right click and scroll moves on the same screen
  // (first tester: "let me try and set every move in one place at the start").
  const mapper = createMoveMapper({
    host: root.querySelector('#onb-moves'),
    keys: ['rightClickGesture', 'scrollDownGesture', 'scrollUpGesture'],
    getSettings: () => app.settings,
    onChange: (patch) => app.updateSettings(patch),
  });

  function show(n) {
    step = n;
    steps.forEach((s) => s.classList.toggle('hidden', Number(s.dataset.step) !== n));
    render();
  }

  function render() {
    const s = app.settings;
    root.querySelectorAll('[data-gesture]').forEach((b) => b.setAttribute('aria-pressed', String(!!s.faceClickEnabled && b.dataset.gesture === s.faceClickGesture)));
    const labels = optionLabels(s);
    for (const [id, l] of [['#onb-dwell', labels.dwell], ['#onb-hand', labels.hand]]) {
      const b = root.querySelector(id);
      if (!b) continue; // hand gestures are only in Settings now (Nohands is for people who cannot use their hands)
      const icon = Object.assign(document.createElement('span'), { className: 'choice-icon', textContent: l.icon });
      icon.setAttribute('aria-hidden', 'true');
      b.replaceChildren(icon, Object.assign(document.createElement('strong'), { textContent: l.title }), Object.assign(document.createElement('span'), { textContent: l.help }));
      b.setAttribute('aria-pressed', String(l.on));
    }
    mapper.render();
  }

  root.querySelectorAll('[data-onb-next]').forEach((b) => b.addEventListener('click', () => show(Math.min(3, step + 1))));
  root.querySelectorAll('[data-onb-back]').forEach((b) => b.addEventListener('click', () => show(Math.max(1, step - 1))));
  root.querySelectorAll('[data-gesture]').forEach((b) =>
    b.addEventListener('click', () => {
      // a move picked for clicking is taken away from right click / scroll
      const n = assignGesture(app.settings, 'faceClickGesture', b.dataset.gesture);
      app.updateSettings({ faceClickGesture: n.faceClickGesture, faceClickEnabled: true, rightClickGesture: n.rightClickGesture, scrollDownGesture: n.scrollDownGesture, scrollUpGesture: n.scrollUpGesture });
      render();
    }),
  );
  // (the dwell on/off button left the guide: switching it off with no face
  // move picked left the first tester unable to click anything)
  root.querySelector('#onb-dwell')?.addEventListener('click', () => {
    app.updateSettings({ dwellEnabled: !app.settings.dwellEnabled });
    render();
  });
  root.querySelector('#onb-hand')?.addEventListener('click', async () => {
    await app.setHandEnabled(!app.settings.handEnabled);
    render();
  });
  root.querySelector('#onb-calibrate').addEventListener('click', () => {
    app.finishOnboarding();
    app.startCalibration();
  });
  root.querySelector('#onb-skip').addEventListener('click', () => app.finishOnboarding());

  const marks = {
    face: root.querySelector('#chk-face'),
    distance: root.querySelector('#chk-distance'),
    center: root.querySelector('#chk-center'),
  };
  let lastKey = '';
  function setCheck(el, ok, text) {
    el.className = ok === null ? '' : ok ? 'ok' : 'bad';
    el.querySelector('.mark').textContent = ok === null ? '…' : ok ? '✓' : '✗';
    if (text) el.lastChild.textContent = ` ${text}`;
  }

  return {
    start() {
      show(1);
    },
    /** called every frame while the guide is open */
    update(frame, levels) {
      if (step === 3) mapper.levels(levels);
      if (step !== 2) return;
      const c = cameraCheck(frame);
      const key = JSON.stringify(c);
      if (key === lastKey) return;
      lastKey = key;
      setCheck(marks.face, c.face, c.face ? 'I can see your face' : 'I cannot see your face yet');
      setCheck(
        marks.distance,
        c.distance === null ? null : c.distance === 'ok',
        c.distance === 'far' ? 'Please move a little closer' : c.distance === 'near' ? 'Please move a little farther back' : 'Your distance from the camera is good',
      );
      setCheck(marks.center, c.center, c.center === false ? 'Please move toward the middle of the camera view' : 'Your face is near the middle of the camera view');
    },
    render,
  };
}
