import { describe, it, expect } from 'vitest';
import { createRestCoach, SAMPLE_MS, MOVE_DEADBAND } from '../src/core/restCoach.js';

const MIN = 60 * 1000;
const FRAME = 50; // 20 fps is enough for these tests

// Feed the coach `ms` of frames. move=true swings the head left/right,
// move=false keeps it still with tiny tracking jitter.
function run(coach, { from, ms, move = true, paused = false, face = true }) {
  const events = { nudges: 0, rested: 0, last: null };
  for (let t = from; t < from + ms; t += FRAME) {
    const k = Math.floor(t / SAMPLE_MS);
    const yaw = move ? (k % 2 ? 0.05 : -0.05) : (k % 2 ? 0.001 : -0.001);
    const r = coach.update({ t, pose: face ? { yaw, pitch: 0 } : null, paused });
    if (r.nudge) events.nudges += 1;
    if (r.rested) events.rested += 1;
    events.last = r;
  }
  return { ...events, end: from + ms };
}

describe('rest coach (neck clock)', () => {
  it('counts only time when the head is really moving', () => {
    const c = createRestCoach({ breakEveryMs: 4 * MIN });
    const a = run(c, { from: 0, ms: MIN, move: true });
    expect(a.last.workMs).toBeGreaterThan(0.95 * MIN);
    const b = run(c, { from: a.end, ms: MIN, move: false }); // reading with a still head
    expect(b.last.workMs - a.last.workMs).toBeLessThan(0.01 * MIN);
  });

  it('ignores tracking jitter below the deadband and frames with no face', () => {
    const c = createRestCoach();
    expect(MOVE_DEADBAND).toBeGreaterThan(0.002);
    run(c, { from: 0, ms: MIN, move: false });
    run(c, { from: MIN, ms: MIN, face: false });
    expect(c.workMs).toBe(0);
  });

  it('nudges once after the set head-work time, before the 5-minute neck', () => {
    const c = createRestCoach({ breakEveryMs: 4 * MIN });
    const a = run(c, { from: 0, ms: 3.9 * MIN });
    expect(a.nudges).toBe(0);
    const b = run(c, { from: a.end, ms: 0.3 * MIN });
    expect(b.nudges).toBe(1);
    expect(b.last.load).toBeGreaterThanOrEqual(1);
  });

  it('never pauses by itself: the nudge is only a suggestion', () => {
    const c = createRestCoach({ breakEveryMs: MIN });
    const a = run(c, { from: 0, ms: 2 * MIN });
    expect(a.last.resting).toBe(false);
  });

  it('asks again only after the snooze time of more head work', () => {
    const c = createRestCoach({ breakEveryMs: MIN, snoozeMs: 2 * MIN });
    const a = run(c, { from: 0, ms: 1.1 * MIN });
    expect(a.nudges).toBe(1);
    c.snooze();
    const b = run(c, { from: a.end, ms: 1.8 * MIN });
    expect(b.nudges).toBe(0);
    const d = run(c, { from: b.end, ms: 0.4 * MIN });
    expect(d.nudges).toBe(1);
  });

  it('a full rest while paused resets the clock and fires "rested" once', () => {
    const c = createRestCoach({ breakEveryMs: MIN, restMs: 20000 });
    const a = run(c, { from: 0, ms: 1.2 * MIN });
    const r = run(c, { from: a.end, ms: 30000, paused: true });
    expect(r.rested).toBe(1);
    expect(r.last.restProgress).toBe(1);
    expect(r.last.workMs).toBe(0);
    const back = run(c, { from: r.end, ms: 0.5 * MIN });
    expect(back.nudges).toBe(0);
    expect(c.stats).toMatchObject({ rests: 1, fullRests: 1 });
  });

  it('a short rest gives back part of the clock, and does not nudge right away', () => {
    const c = createRestCoach({ breakEveryMs: 2 * MIN, restMs: 20000 });
    const a = run(c, { from: 0, ms: MIN });
    const before = c.workMs;
    const r = run(c, { from: a.end, ms: 10000, paused: true }); // half a rest
    expect(r.rested).toBe(0);
    const back = run(c, { from: r.end, ms: 1000, move: false });
    expect(c.workMs).toBeCloseTo(before / 2, -3);
    expect(back.nudges).toBe(0);
  });

  it('a long gap between frames (hidden tab) does not count as head work', () => {
    const c = createRestCoach();
    c.update({ t: 0, pose: { yaw: 0, pitch: 0 }, paused: false });
    c.update({ t: 10 * MIN, pose: { yaw: 0.1, pitch: 0 }, paused: false });
    expect(c.workMs).toBeLessThanOrEqual(1000);
  });

  it('turning the reminder off stops the nudge but keeps the clock', () => {
    const c = createRestCoach({ breakEveryMs: MIN, enabled: false });
    const a = run(c, { from: 0, ms: 2 * MIN });
    expect(a.nudges).toBe(0);
    expect(a.last.load).toBeGreaterThan(1.5);
  });
});
