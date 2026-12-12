// Toasts, click highlight and optional click sounds (Web Audio tone, no TTS).
export function createFeedback(toastRoot) {
  let audio = null;
  let muted = false;

  function ensureAudio() {
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audio = new Ctx();
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  }

  return {
    toast(text, { kind = 'info', ms = 1800 } = {}) {
      const el = document.createElement('div');
      el.className = `toast ${kind === 'warn' ? 'warn' : ''}`;
      el.textContent = text;
      toastRoot.appendChild(el);
      while (toastRoot.children.length > 3) toastRoot.firstChild.remove();
      setTimeout(() => el.remove(), ms);
    },
    highlight(el) {
      if (!el) return;
      el.classList.add('tfc-clicked');
      setTimeout(() => el.classList.remove('tfc-clicked'), 450);
    },
    /** Call on the first real user gesture so the browser allows sound. */
    unlockAudio() {
      if (!muted) ensureAudio();
    },
    beep(kind = 'click') {
      if (muted) return;
      const ctx = ensureAudio();
      if (!ctx || ctx.state !== 'running') return;
      let at = ctx.currentTime;
      for (const [freq, len] of beepPattern(kind)) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.15, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + len + 0.01);
        at += len + 0.03;
      }
    },
    setMuted(m) {
      muted = m;
    },
    get muted() {
      return muted;
    },
  };
}

/**
 * Tones for each sound: [frequency Hz, length s]. Pure, so it can be tested.
 * First tester (2026-12-11): the "open your eyes now" cue and the pause/rest
 * sound must not sound alike, because both come from closing the eyes.
 *   armed  = two quick HIGH pings ("open now", close-eyes click)
 *   pause  = slow falling LOW tones (rest)      resume = rising tones
 */
export function beepPattern(kind) {
  switch (kind) {
    case 'armed': return [[1320, 0.06], [1760, 0.08]];
    case 'pause': return [[520, 0.16], [330, 0.28]];
    case 'resume': return [[440, 0.12], [660, 0.16]];
    case 'right': return [[740, 0.12]];
    case 'confirm': return [[520, 0.12]];
    case 'cancel': return [[260, 0.12]];
    case 'click': return [[880, 0.12]];
    default: return [[600, 0.12]];
  }
}
