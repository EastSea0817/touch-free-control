// First run of the desktop app (Ben's test, 2026-12-06): a new user opens
// Nohands with a normal mouse in hand. If the head suddenly takes over the
// cursor, that is scary. So:
//   - setup is a short guided path: how it works -> camera -> head range ->
//     click -> speed & start, and Nohands starts only when the user presses
//     "Start Nohands" at the end (after a 3-second countdown),
//   - later launches do NOT start by themselves, unless the user turned on
//     "Start Nohands when the app opens" (for someone who always uses it).
//
// Pure logic: no DOM, no Electron.

export const SETUP_STEPS = Object.freeze(['guide', 'camera', 'range', 'click', 'speed']);
export const START_COUNTDOWN_S = 3;

/** "Step 2 of 5" for a setup page, or '' for any other page. */
export function stepLabel(page) {
  const i = SETUP_STEPS.indexOf(page);
  return i < 0 ? '' : `Step ${i + 1} of ${SETUP_STEPS.length}`;
}

/** The setup page after this one (null after the last). */
export function nextStep(page) {
  const i = SETUP_STEPS.indexOf(page);
  return i < 0 || i === SETUP_STEPS.length - 1 ? null : SETUP_STEPS[i + 1];
}

/** Should mouse control switch on by itself when the app opens? */
export function shouldAutoStart({ onboarded, startOnLaunch }) {
  return !!(onboarded && startOnLaunch);
}

/**
 * Settings for this launch. A brand-new user starts with look-and-hold as the
 * only click (Ben, 2026-12-13: "the default click is just looking at a spot for
 * a few seconds"), plus the default face map for right click and scrolling.
 * Someone who already finished setup keeps what they chose.
 */
export function launchSettings(settings, onboarded) {
  return onboarded ? settings : { ...settings, faceClickEnabled: false, dwellEnabled: true };
}

/**
 * Is the click step done? Since v0.6.4 look-and-hold is pre-selected, so a
 * new user can go on without picking a face move (it is optional). Before,
 * a new user had to pick one (Ben, 2026-12-10).
 */
export function clickChoiceMade(settings) {
  return !!(settings.dwellEnabled || settings.faceClickEnabled);
}
