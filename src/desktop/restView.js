// What the small "neck rest" window shows on top of every program.
//
// Why a separate window: in the desktop app the user works in OTHER programs
// (email, browser, Word), so a rest nudge inside the Nohands window would
// never be seen. The overlay is a small always-on-top card at the bottom of
// the screen that never takes the keyboard focus, and its two buttons can be
// clicked with the head mouse like any other button.
//
// Pure logic (no DOM, no Electron): app.js passes the rest coach result in,
// gets a plain object out, and sends it to the overlay window.

/**
 * @param {object} p
 * @param {boolean} p.controlling   is the real mouse following the head?
 * @param {boolean} p.paused        is the engine paused (eyes closed 2 s, Pause button, Ctrl+Alt+P)?
 * @param {boolean} p.nudgeOpen     did the coach nudge, and the user has not answered yet?
 * @param {{workMs:number, restProgress:number}} p.coach  latest rest coach result
 * @param {number} p.restMs         length of a full rest
 * @returns {null | {mode:'nudge'|'rest'|'done', title:string, text:string, progress:number, buttons:string[]}}
 *   null = hide the overlay.
 */
export function restView({ controlling, paused, nudgeOpen, coach, restMs }) {
  if (!controlling) return null;
  if (paused) {
    const progress = Math.min(1, Math.max(0, coach.restProgress));
    if (progress >= 1) {
      return {
        mode: 'done',
        title: 'Neck rest done ✓',
        text: 'Close both eyes for 2 s to continue.',
        progress: 1,
        buttons: [],
      };
    }
    const left = Math.ceil(((1 - progress) * restMs) / 1000);
    return {
      mode: 'rest',
      title: `Resting · ${left} s`,
      text: 'Nothing will be clicked. Let your head hang loose and breathe out.',
      progress,
      buttons: [],
    };
  }
  if (nudgeOpen) {
    const min = Math.max(1, Math.round(coach.workMs / 60000));
    return {
      mode: 'nudge',
      title: 'Time for a neck rest?',
      text: `Your head has worked for about ${min} min. Close both eyes for 2 s to rest for ${Math.round(restMs / 1000)} s.`,
      progress: 0,
      buttons: ['rest', 'later'],
    };
  }
  return null;
}

/** Short label for the neck meter in the status bar, e.g. "Neck 2.5 / 4 min". */
export function neckLabel(workMs, breakEveryMs) {
  return `Neck ${(workMs / 60000).toFixed(1)} / ${Math.round(breakEveryMs / 60000)} min`;
}

/** True when two views would look the same (so the overlay is not re-sent 30 times a second). */
export function sameView(a, b) {
  if (a === null || b === null) return a === b;
  return a.mode === b.mode && a.title === b.title && a.text === b.text && Math.round(a.progress * 50) === Math.round(b.progress * 50);
}
