// Face moves a user can pick, like Google Project Gameface (Apache-2.0) does:
// any move can be bound to an action. Gameface's idea, my own list and code.
// Each id is a MediaPipe blendshape (or a left+right pair, see faceClick.js).
// Wink is handled separately (it needs one eye closed and the other open).

// emoji: shown next to every move (first tester asked for a picture per move).
// minLevel: a stricter fire level for moves that fire too easily.
// pickable: false hides a move from the pick lists (it still works if a user
// already picked it). From the first usability test (Yurim, 2026-12-11):
// smile fired from normal smiling, so it needs a big smile (0.8); pucker
// fired a little too easily (0.6); mouth-to-side and lower-eyebrows were
// hardly recognised, so they are hidden.
export const FACE_GESTURES = Object.freeze([
  { id: 'jawOpen', label: 'Open mouth', emoji: '\u{1F62E}', hint: 'Hold your mouth open briefly.', pickable: true },
  // test 2: hard to see with small eyes or hair over the brows, so the hint says so
  { id: 'browInnerUp', label: 'Raise eyebrows', emoji: '\u{1F928}', hint: 'Raise your eyebrows in one quick move. Hard to see with hair over the brows: then pick another move.', pickable: true },
  { id: 'mouthPucker', label: 'Pucker lips', emoji: '\u{1F617}', hint: 'Push your lips forward like a kiss.', pickable: true, minLevel: 0.6 },
  // hidden after test 2: even a big smile was not recognised from a normal distance
  { id: 'mouthSmile', label: 'Big smile', emoji: '\u{1F601}', hint: 'Smile very wide for a moment (a normal smile is ignored).', pickable: false, minLevel: 0.8 },
  { id: 'mouthLeft', label: 'Mouth to one side', emoji: '\u{1F60F}', hint: 'Pull your mouth to the left for a moment.', pickable: false },
  { id: 'mouthRight', label: 'Mouth to other side', emoji: '\u{1F60F}', hint: 'Pull your mouth to the right for a moment.', pickable: false },
  { id: 'browDown', label: 'Lower eyebrows', emoji: '\u{1F620}', hint: 'Frown: pull your eyebrows down.', pickable: false },
]);

/** Moves offered in the pick lists (the reliable ones). */
export const PICKABLE_GESTURES = Object.freeze(FACE_GESTURES.filter((g) => g.pickable));

const SPECIAL_EMOJI = Object.freeze({ wink: '\u{1F609}', eyesShut: '\u{1F60C}' });
// The default click (v0.6.4): no face move, look at a spot and hold still.
export const LOOK_AND_HOLD = Object.freeze({ id: '', label: 'Look and hold (default)', emoji: '\u23F3' });

/** Emoji for a move id ('' for none). */
export function gestureEmoji(id) {
  return SPECIAL_EMOJI[id] ?? FACE_GESTURES.find((g) => g.id === id)?.emoji ?? '';
}

/** The level a move must reach to fire: the user's threshold, or stricter for touchy moves. */
export function fireLevel(id, userOn) {
  const min = FACE_GESTURES.find((g) => g.id === id)?.minLevel ?? 0;
  return Math.max(userOn, min);
}

/**
 * Choices for one action row (Click / Right click / Scroll down / Scroll up),
 * for a one-screen move picker. Each: { id, label, emoji, selected, taken }.
 * A move used by another action is "taken" (picking it moves it here).
 */
export function moveChoices(settings, key) {
  const taken = takenGestures(settings, key);
  const list = key === 'faceClickGesture'
    ? [LOOK_AND_HOLD, { id: EYES_SHUT, label: 'Close eyes, then open' }, ...PICKABLE_GESTURES] // wink hidden after test 3 (many people cannot wink)
    : [{ id: '', label: 'Off' }, ...PICKABLE_GESTURES];
  // keep a hidden move visible if the user already picked it
  const cur = settings[key];
  if (cur && !list.some((g) => g.id === cur)) list.push(FACE_GESTURES.find((g) => g.id === cur) ?? { id: cur, label: cur });
  const isSelected = (id) => {
    if (key !== 'faceClickGesture') return cur === id;
    if (!id) return !settings.faceClickEnabled; // "Look and hold" = no face click
    return !!settings.faceClickEnabled && cur === id;
  };
  return list.map((g) => ({ id: g.id, label: g.label, emoji: g.emoji ?? gestureEmoji(g.id), selected: isSelected(g.id), taken: !!g.id && taken.has(g.id) }));
}

/** One line for the status bar: which move does what right now. */
export function movesSummary(settings) {
  const parts = [];
  if (settings.faceClickEnabled) {
    if (settings.faceClickGesture === 'wink') parts.push(`Click ${gestureEmoji('wink')} left wink`, `Right click ${gestureEmoji('wink')} right wink`);
    else parts.push(`Click ${gestureEmoji(settings.faceClickGesture)} ${gestureLabel(settings.faceClickGesture)}`);
  } else if (settings.dwellEnabled) parts.push(`Click ${LOOK_AND_HOLD.emoji} look and hold`);
  else parts.push('Click: none');
  for (const a of EXTRA_ACTIONS) {
    if (a.action === 'rightClick' && settings.faceClickEnabled && settings.faceClickGesture === 'wink') continue;
    if (settings[a.key]) parts.push(`${a.label} ${gestureEmoji(settings[a.key])} ${gestureLabel(settings[a.key])}`);
  }
  if (settings.dwellEnabled && settings.faceClickEnabled) parts.push('Hold still = click');
  return parts.join(' \u00B7 ');
}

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
  const click = settings.faceClickEnabled !== false ? settings.faceClickGesture : '';
  if (exceptKey !== 'faceClickGesture' && click && click !== 'wink' && click !== EYES_SHUT) taken.add(click);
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
