// "Close eyes, then open" click. Pure: numbers in, decisions out.
//
// Ben's idea (2026-12-11): move the pointer with the head, close both eyes to
// freeze it, open them to click. Only the face is used, no hands.
//
//   closed < minMs            -> a normal blink: nothing happens
//   minMs <= closed <= maxMs  -> click when the eyes open again
//   closed > maxMs            -> no click (a long close is the pause/rest signal)
//
// While the eyes are closed the pointer is locked, so the click lands where the
// user was looking before closing them.

export function createEyeClick({ minMs = 500, maxMs = 1500, graceMs = 300 } = {}) {
  let cfg = { minMs, maxMs, graceMs };
  let since = null; // when the eyes closed
  let lostSince = null;
  let wasArmed = false;

  function reset() {
    since = null;
    lostSince = null;
    wasArmed = false;
  }

  // armed: opening the eyes now would click. armedNow: true only on the frame
  // it becomes armed, so the app can play ONE "open your eyes now" sound
  // (first tester, 2026-12-11: "I did not know when to open my eyes").
  function armState(t) {
    const held = t - since;
    const armed = held >= cfg.minMs && held <= cfg.maxMs;
    const armedNow = armed && !wasArmed;
    wasArmed = armed;
    return { armed, armedNow };
  }

  return {
    configure(next) {
      cfg = { ...cfg, ...next };
    },
    reset,
    /**
     * @param closed true / false, or null when the face is not tracked
     * @returns { locked, fired, progress, armed, armedNow } progress 0..1 toward a valid click
     */
    update(closed, t) {
      if (closed === null || closed === undefined) {
        // brief tracking loss: keep the state; a longer one cancels
        if (since === null) return { locked: false, fired: false, progress: 0, armed: false, armedNow: false };
        if (lostSince === null) lostSince = t;
        if (t - lostSince > cfg.graceMs) {
          reset();
          return { locked: false, fired: false, progress: 0, armed: false, armedNow: false };
        }
        return { locked: true, fired: false, progress: progressAt(t), armed: wasArmed, armedNow: false };
      }
      lostSince = null;
      if (closed) {
        if (since === null) since = t;
        return { locked: true, fired: false, progress: progressAt(t), ...armState(t) };
      }
      // eyes open
      if (since === null) return { locked: false, fired: false, progress: 0, armed: false, armedNow: false };
      const held = t - since;
      reset();
      const fired = held >= cfg.minMs && held <= cfg.maxMs;
      // on the click frame the pointer is still locked, so it clicks where it was
      return { locked: fired, fired, progress: 0, armed: false, armedNow: false };
    },
  };

  function progressAt(t) {
    const held = t - since;
    if (held > cfg.maxMs) return 0; // too long: this will not click
    return Math.min(1, held / cfg.minMs);
  }
}
