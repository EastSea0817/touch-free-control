// Rest coach: counts how long the head has really been WORKING, and suggests
// a short rest before the neck gets stiff.
//
// Why: in all three of my test sessions the neck was stiff by minute 5
// ("5-minute neck"). The root cause was that the design treated head movement
// as free. So the app now keeps a "neck clock":
//   - time only counts while the head is actually moving (reading a page with
//     a still head does not count),
//   - after `breakEveryMs` of head work it NUDGES once (a suggestion, never an
//     automatic pause: the user keeps the deciding),
//   - any pause counts as rest (closing both eyes for 2 s is the pause signal),
//     and a rest of `restMs` resets the clock. A shorter rest resets part of it.
//
// Pure logic: no DOM, no timers. Feed it one update per frame.

export const SAMPLE_MS = 250; // compare head positions every quarter second
// Head turn (yaw + pitch, in face-size units) in one sample that counts as
// "moving". The full default range is 0.36 wide, so 0.01 is under 3% of it:
// big enough to ignore tracking jitter, small enough to count slow pointing.
export const MOVE_DEADBAND = 0.01;
export const SNOOZE_MS = 2 * 60 * 1000; // "Later" = ask again after 2 more minutes of head work
const MAX_STEP_MS = 1000; // a stalled tab or lost face must not count as one long movement

export function createRestCoach({ breakEveryMs = 240000, restMs = 20000, enabled = true, snoozeMs = SNOOZE_MS } = {}) {
  let cfg = { breakEveryMs, restMs, enabled, snoozeMs };
  let workMs = 0;
  let nextNudgeAt = cfg.breakEveryMs;
  let lastPose = null;
  let lastSampleT = null;
  let lastT = null;
  let restMsNow = 0; // length of the current pause
  let restComplete = false;
  const stats = { nudges: 0, rests: 0, fullRests: 0, totalRestMs: 0 };

  function endPause() {
    if (restMsNow > 0) {
      stats.rests += 1;
      stats.totalRestMs += restMsNow;
      if (!restComplete) {
        // a partial rest gives back part of the clock
        workMs = Math.max(0, workMs * (1 - restMsNow / cfg.restMs));
        // never nudge again the moment you come back from a short rest
        nextNudgeAt = workMs < cfg.breakEveryMs ? cfg.breakEveryMs : workMs + cfg.snoozeMs;
      }
    }
    restMsNow = 0;
    restComplete = false;
  }

  return {
    /**
     * @param {{t:number, pose: null|{yaw:number,pitch:number}, paused:boolean}} input
     * @returns {{workMs:number, load:number, nudge:boolean, resting:boolean, restProgress:number, rested:boolean}}
     *   nudge and rested are one-frame events.
     */
    update({ t, pose, paused }) {
      const dt = lastT === null ? 0 : Math.min(MAX_STEP_MS, Math.max(0, t - lastT));
      lastT = t;
      let nudge = false;
      let rested = false;

      if (paused) {
        restMsNow += dt;
        lastPose = null; // start a fresh motion sample after the rest
        if (!restComplete && restMsNow >= cfg.restMs) {
          restComplete = true;
          rested = true;
          stats.fullRests += 1;
          workMs = 0;
          nextNudgeAt = cfg.breakEveryMs;
        }
      } else {
        if (restMsNow > 0 || restComplete) endPause();
        if (pose) {
          if (lastPose === null) {
            lastPose = pose;
            lastSampleT = t;
          } else if (t - lastSampleT >= SAMPLE_MS) {
            const moved = Math.abs(pose.yaw - lastPose.yaw) + Math.abs(pose.pitch - lastPose.pitch);
            if (moved > MOVE_DEADBAND) workMs += Math.min(MAX_STEP_MS, t - lastSampleT);
            lastPose = pose;
            lastSampleT = t;
          }
        } else {
          lastPose = null;
        }
        if (cfg.enabled && workMs >= nextNudgeAt) {
          nudge = true;
          stats.nudges += 1;
          nextNudgeAt = workMs + cfg.snoozeMs; // if ignored, ask again later (not every frame)
        }
      }

      return {
        workMs,
        load: workMs / cfg.breakEveryMs,
        nudge,
        resting: !!paused,
        restProgress: paused ? Math.min(1, restMsNow / cfg.restMs) : 0,
        rested,
      };
    },
    /** "Later": ask again after `snoozeMs` more of head work. */
    snooze() {
      nextNudgeAt = workMs + cfg.snoozeMs;
    },
    configure(next) {
      cfg = { ...cfg, ...next };
      if (workMs < cfg.breakEveryMs) nextNudgeAt = cfg.breakEveryMs;
    },
    reset() {
      workMs = 0;
      nextNudgeAt = cfg.breakEveryMs;
      lastPose = null;
      restMsNow = 0;
      restComplete = false;
    },
    get stats() {
      return { ...stats, totalRestMs: stats.totalRestMs + restMsNow };
    },
    get workMs() {
      return workMs;
    },
  };
}
