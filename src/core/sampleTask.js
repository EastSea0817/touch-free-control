// The short sample task for the browser try-out: one task anyone can finish
// in about 3 minutes, with a neck rest built into the middle.
//
//   1. email   - pick a quick reply to a short email and press Send
//                (no second-signal confirm on Send: testers got stuck on it, PR #17)
//   2. rest    - a 20-second neck rest: close both eyes for 2 s to pause.
//                The user may skip it: the user keeps the deciding.
//   3. targets - hit 3 targets (low-movement mode can be switched on here)
//   4. done    - summary + "How does your neck feel?"
//
// Pure logic: no DOM. The screen (src/ui/screens/task.js) draws it.

export const TASK_STEPS = Object.freeze(['email', 'rest', 'targets', 'done']);
export const TARGETS_NEEDED = 3;
export const REPLIES = Object.freeze(['Sounds good, see you at 3!', 'Can we move it to Friday?', 'Sorry, I can’t make it.']);
export const FEELINGS = Object.freeze({ fine: 'Fine', tired: 'A bit tired', sore: 'Sore' });

export function createSampleTask({ targetsNeeded = TARGETS_NEEDED } = {}) {
  let s;
  function reset(t = 0) {
    s = {
      step: 'email',
      startedAt: t,
      finishedAt: null,
      reply: null,
      sent: false,
      restMs: 0,
      restSkipped: false,
      hits: 0,
      misses: 0,
      lowMovement: false,
      feel: null,
    };
  }
  reset();

  const go = (step) => {
    s.step = step;
  };

  return {
    get state() {
      return { ...s };
    },
    get step() {
      return s.step;
    },
    start(t) {
      reset(t);
    },
    chooseReply(text) {
      if (s.step !== 'email' || !REPLIES.includes(text)) return false;
      s.reply = text;
      return true;
    },
    /** Send only works once a reply is chosen. Returns false when it did nothing. */
    send() {
      if (s.step !== 'email' || !s.reply) return false;
      s.sent = true;
      go('rest');
      return true;
    },
    /** A full rest finished (from the rest coach). */
    restDone(ms) {
      if (s.step !== 'rest') return false;
      s.restMs = ms;
      go('targets');
      return true;
    },
    skipRest() {
      if (s.step !== 'rest') return false;
      s.restSkipped = true;
      go('targets');
      return true;
    },
    setLowMovement(on) {
      s.lowMovement = !!on;
    },
    hit(t) {
      if (s.step !== 'targets') return false;
      s.hits += 1;
      if (s.hits >= targetsNeeded) {
        s.finishedAt = t;
        go('done');
      }
      return true;
    },
    miss() {
      if (s.step === 'targets') s.misses += 1;
    },
    setFeel(key) {
      if (s.step !== 'done' || !(key in FEELINGS)) return false;
      s.feel = key;
      return true;
    },
    summary() {
      return summarize(s);
    },
  };
}

/** One plain line a classmate can read out or paste (no face data). */
export function summarize(s) {
  const secs = s.finishedAt === null ? null : Math.round((s.finishedAt - s.startedAt) / 1000);
  const parts = [
    secs === null ? 'not finished' : `finished in ${formatDuration(secs)}`,
    s.restSkipped ? 'rest skipped' : `rested ${Math.round(s.restMs / 1000)} s`,
    `${s.hits} target${s.hits === 1 ? '' : 's'}, ${s.misses} miss${s.misses === 1 ? '' : 'es'}`,
    `low-movement ${s.lowMovement ? 'on' : 'off'}`,
  ];
  if (s.feel) parts.push(`neck: ${FEELINGS[s.feel].toLowerCase()}`);
  return parts.join(' · ');
}

export function formatDuration(totalSecs) {
  const m = Math.floor(totalSecs / 60);
  const sec = totalSecs % 60;
  return m ? `${m} min ${sec} s` : `${sec} s`;
}
