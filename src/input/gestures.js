// Face moves a user can pick, like Google Project Gameface (Apache-2.0) does:
// any move can be bound to an action. Gameface's idea, my own list and code.
// Each id is a MediaPipe blendshape (or a left+right pair, see faceClick.js).
// Wink is handled separately (it needs one eye closed and the other open).

export const FACE_GESTURES = Object.freeze([
  { id: 'jawOpen', label: 'Open mouth', hint: 'Hold your mouth open briefly.' },
  { id: 'browInnerUp', label: 'Raise eyebrows', hint: 'Raise your eyebrows and hold them briefly.' },
  { id: 'mouthSmile', label: 'Smile', hint: 'Smile wide for a moment.' },
  { id: 'mouthLeft', label: 'Mouth to one side', hint: 'Pull your mouth to the left for a moment.' },
  { id: 'mouthRight', label: 'Mouth to other side', hint: 'Pull your mouth to the right for a moment.' },
  { id: 'mouthPucker', label: 'Pucker lips', hint: 'Push your lips forward like a kiss.' },
  { id: 'browDown', label: 'Lower eyebrows', hint: 'Frown: pull your eyebrows down.' },
]);

// Close both eyes ~0.5-1.5 s, open = click (pointer frozen while closed). See eyeClick.js.
export const EYES_SHUT = 'eyesShut';

export const GESTURE_IDS = Object.freeze(FACE_GESTURES.map((g) => g.id));

export function gestureLabel(id) {
  if (id === 'wink') return 'Wink';
  if (id === EYES_SHUT) return 'Close eyes, then open';
  return FACE_GESTURES.find((g) => g.id === id)?.label ?? 'Off';
}

// Extra actions besides the main (left) click.
export const EXTRA_ACTIONS = Object.freeze([
  { key: 'rightClickGesture', action: 'rightClick', label: 'Right click', emoji: '🖱️' },
  { key: 'scrollDownGesture', action: 'scrollDown', label: 'Scroll down', emoji: '⬇️' },
  { key: 'scrollUpGesture', action: 'scrollUp', label: 'Scroll up', emoji: '⬆️' },
]);

/**
 * Moves already in use, so one move never does two things.
 * Returns the set of gesture ids taken by OTHER keys than `exceptKey`.
 */
export function takenGestures(settings, exceptKey = null) {
  const taken = new Set();
  if (exceptKey !== 'faceClickGesture' && settings.faceClickGesture !== 'wink' && settings.faceClickGesture !== EYES_SHUT) taken.add(settings.faceClickGesture);
  for (const a of EXTRA_ACTIONS) if (a.key !== exceptKey && settings[a.key]) taken.add(settings[a.key]);
  return taken;
}

/**
 * Set `key` to gesture `id` ('' = off). If another action used that move,
 * that action is switched off, so there are never two actions on one move.
 * Returns NEW settings.
 */
export function assignGesture(settings, key, id) {
  const next = { ...settings, [key]: id };
  if (!id || id === 'wink' || id === EYES_SHUT) return next;
  for (const a of EXTRA_ACTIONS) if (a.key !== key && next[a.key] === id) next[a.key] = '';
  return next;
}
