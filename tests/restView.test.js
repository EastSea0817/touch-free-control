import { describe, it, expect } from 'vitest';
import { restView, neckLabel, sameView } from '../src/desktop/restView.js';
import { createRestCoach } from '../src/core/restCoach.js';
import { DEFAULT_SETTINGS, mergeSettings, motionSettings } from '../src/core/settings.js';

const base = { controlling: true, paused: false, nudgeOpen: false, coach: { workMs: 0, restProgress: 0 }, restMs: 20000 };

describe('desktop neck rest card (restView)', () => {
  it('is hidden while the user works and no nudge is open', () => {
    expect(restView(base)).toBeNull();
  });

  it('is never shown while mouse control is off', () => {
    expect(restView({ ...base, controlling: false, nudgeOpen: true })).toBeNull();
    expect(restView({ ...base, controlling: false, paused: true })).toBeNull();
  });

  it('shows the nudge with Rest now / Later and the real head-work minutes', () => {
    const v = restView({ ...base, nudgeOpen: true, coach: { workMs: 4.2 * 60000, restProgress: 0 } });
    expect(v.mode).toBe('nudge');
    expect(v.buttons).toEqual(['rest', 'later']);
    expect(v.text).toContain('about 4 min');
    expect(v.text).toContain('20 s');
  });

  it('shows a countdown while paused, with no buttons (nothing to aim at while resting)', () => {
    const v = restView({ ...base, paused: true, coach: { workMs: 0, restProgress: 0.25 } });
    expect(v.mode).toBe('rest');
    expect(v.title).toBe('Resting · 15 s');
    expect(v.buttons).toEqual([]);
    expect(v.progress).toBe(0.25);
  });

  it('pausing wins over an open nudge (the user took the rest)', () => {
    expect(restView({ ...base, paused: true, nudgeOpen: true, coach: { workMs: 0, restProgress: 0.1 } }).mode).toBe('rest');
  });

  it('says how to continue once the rest is full', () => {
    const v = restView({ ...base, paused: true, coach: { workMs: 0, restProgress: 1 } });
    expect(v.mode).toBe('done');
    expect(v.text).toContain('Close both eyes');
  });

  it('neckLabel shows minutes of head work against the limit', () => {
    expect(neckLabel(150000, 240000)).toBe('Neck 2.5 / 4 min');
  });

  it('sameView ignores tiny progress changes so the card is not re-sent every frame', () => {
    const a = restView({ ...base, paused: true, coach: { workMs: 0, restProgress: 0.500 } });
    const b = restView({ ...base, paused: true, coach: { workMs: 0, restProgress: 0.501 } });
    expect(sameView(a, b)).toBe(true);
    expect(sameView(a, null)).toBe(false);
    expect(sameView(null, null)).toBe(true);
    const c = restView({ ...base, paused: true, coach: { workMs: 0, restProgress: 0.6 } });
    expect(sameView(a, c)).toBe(false);
  });
});

describe('desktop flow: 4 min of head work -> card -> eyes-closed rest -> clock reset', () => {
  // the same wiring as src/desktop/app.js updateRest(), without Electron
  function run(steps) {
    const coach = createRestCoach({ breakEveryMs: DEFAULT_SETTINGS.breakEveryMs, restMs: DEFAULT_SETTINGS.restMs });
    let nudgeOpen = false;
    let t = 0;
    let last = null;
    const seen = [];
    for (const s of steps) {
      for (let i = 0; i < s.ms / 100; i++) {
        t += 100;
        const pose = s.moving ? { yaw: (Math.floor(t / 300) % 2) * 0.05, pitch: 0 } : { yaw: 0, pitch: 0 }; // steady pointing back and forth
        const c = coach.update({ t, pose, paused: s.paused });
        if (c.nudge && !s.paused) nudgeOpen = true;
        if (s.paused) nudgeOpen = false;
        last = restView({ controlling: true, paused: s.paused, nudgeOpen, coach: c, restMs: DEFAULT_SETTINGS.restMs });
        if (last && seen.at(-1) !== last.mode) seen.push(last.mode);
      }
    }
    return { seen, last, coach };
  }

  it('reading with a still head never brings the card', () => {
    const { seen } = run([{ ms: 6 * 60000, moving: false, paused: false }]);
    expect(seen).toEqual([]);
  });

  it('moving the head for just over 4 min brings the nudge, a 20 s pause completes the rest', () => {
    const { seen, coach } = run([
      { ms: 4.1 * 60000, moving: true, paused: false },
      { ms: 21000, moving: false, paused: true },
    ]);
    expect(seen).toEqual(['nudge', 'rest', 'done']);
    expect(coach.workMs).toBe(0);
    expect(coach.stats.fullRests).toBe(1);
  });

  it('the card disappears when the user resumes after the rest', () => {
    const { last } = run([
      { ms: 4.1 * 60000, moving: true, paused: false },
      { ms: 21000, moving: false, paused: true },
      { ms: 1000, moving: true, paused: false },
    ]);
    expect(last).toBeNull();
  });
});

describe('desktop settings for rest', () => {
  it('an older saved profile (before rest features) gets the rest defaults', () => {
    const s = mergeSettings({ cursorSpeed: 1.2, faceClickGesture: 'jawOpen' });
    expect(s.breakNudge).toBe(true);
    expect(s.breakEveryMs).toBe(240000);
    expect(s.lowMovement).toBe(false);
    // saved before settings version 2: the twitchy 1.2 goes back to the calmer default once
    expect(s.cursorSpeed).toBe(1);
    expect(mergeSettings({ cursorSpeed: 1.2, settingsVersion: 2 }).cursorSpeed).toBe(1.2);
  });

  it('low-movement mode gives the real mouse the same 1.8x gain as the browser try-out', () => {
    const m = motionSettings({ ...DEFAULT_SETTINGS, dwellEnabled: false, lowMovement: true });
    expect(m.cursorSpeed).toBeCloseTo(DEFAULT_SETTINGS.cursorSpeed * 1.8);
    expect(m.smoothing).toBeGreaterThanOrEqual(0.7);
  });
});
