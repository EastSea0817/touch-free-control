// Practice missions (Ben, 2026-12-10): a checklist of short missions and mini
// games, in the desktop app AND the browser try-out, so a new user gets used
// to every move step by step:
//   ⭐ look around · 🎯 first clicks · 🫧 bubble game · 🎁 right click ·
//   🐱 scroll hunt · 😌 rest.
// Default moves (v0.6.4): look and hold = click, pucker = right click, open
// mouth = scroll down, raise eyebrows = scroll up. If the user switched right
// click or scroll Off, those missions say so and can be skipped.
//
// Pure logic: no DOM. The board (src/ui/missionBoard.js) draws it.

export const BUBBLES = 6;

export const MISSIONS = Object.freeze([
  { id: 'look', emoji: '⭐', title: 'Look around', task: 'Touch the 4 stars with the pointer. No clicking yet.', kind: 'hover', goal: 4 },
  { id: 'click', emoji: '🎯', title: 'First clicks', task: 'Look at a big circle and hold the pointer still until the ring is full: that clicks. 3 circles.', kind: 'click', goal: 3 },
  { id: 'bubbles', emoji: '🫧', title: 'Bubble pop', task: `Mini game: pop ${BUBBLES} bubbles as fast as you can. They get smaller!`, kind: 'click', goal: BUBBLES, game: true },
  { id: 'right', emoji: '🎁', title: 'Right click', task: 'Right-click the gift to open it: pucker your lips (like a kiss) and hold a moment.', kind: 'rightClick', goal: 1, needs: 'right' },
  { id: 'scroll', emoji: '🐱', title: 'Scroll hunt', task: 'A cat is hiding at the bottom of the list. Open your mouth and hold it to scroll down (raise your eyebrows to scroll up), then CLICK the cat ("Found me!"): look at it and hold still.', kind: 'click', goal: 1, needs: 'scroll' },
  { id: 'rest', emoji: '😌', title: 'Rest your neck', task: 'Close both eyes for 2 s: Nohands pauses. Then close them again to go on.', kind: 'pause', goal: 1 },
]);

/** Which extra moves does the user have? */
export function abilities(settings) {
  return {
    right: settings.faceClickGesture === 'wink' || !!settings.rightClickGesture,
    scroll: !!settings.scrollDownGesture,
  };
}

/** Random bubble spots (percent of the box), each one smaller than the last. */
export function bubbleLayout(rand = Math.random) {
  const out = [];
  for (let i = 0; i < BUBBLES; i++) {
    const size = Math.round(120 - (i * (120 - 56)) / (BUBBLES - 1));
    out.push({ x: 12 + rand() * 76, y: 15 + rand() * 70, size });
  }
  return out;
}

export function createMissions() {
  let index = 0;
  const done = new Set();
  const skipped = new Set();
  let hits = new Set();
  let count = 0;
  let sawPause = false;
  let startedAt = null;
  let lastTime = null;

  const cur = () => MISSIONS[index] ?? null;
  const finished = () => MISSIONS.every((m) => done.has(m.id) || skipped.has(m.id));

  function enter(i) {
    index = i;
    hits = new Set();
    count = 0;
    sawPause = false;
    startedAt = null;
  }
  function complete(t) {
    const m = cur();
    if (m.game && startedAt !== null && t !== undefined) lastTime = t - startedAt;
    done.add(m.id);
    // next mission that is not done yet (wraps around)
    for (let k = 1; k <= MISSIONS.length; k++) {
      const j = (index + k) % MISSIONS.length;
      if (!done.has(MISSIONS[j].id) && !skipped.has(MISSIONS[j].id)) return enter(j);
    }
    enter(MISSIONS.length); // all done
  }

  return {
    view() {
      return {
        mission: cur(),
        index,
        hits: [...hits],
        count,
        done: [...done],
        skipped: [...skipped],
        finished: finished(),
        progress: `${done.size} / ${MISSIONS.length}`,
        waitingForResume: !!(cur()?.kind === 'pause' && sawPause),
        lastTime,
      };
    },
    /** Jump to a mission from the checklist. */
    open(id) {
      const i = MISSIONS.findIndex((m) => m.id === id);
      if (i >= 0) {
        skipped.delete(id);
        enter(i);
      }
    },
    skip() {
      const m = cur();
      if (!m) return;
      skipped.add(m.id);
      complete.call(null);
      done.delete(m.id);
    },
    /** The game clock starts when the first bubble is shown. */
    start(t) {
      if (startedAt === null) startedAt = t;
    },
    /**
     * Something in the box was touched / clicked / right-clicked.
     * how: 'hover' | 'click' | 'rightClick'. i: target index (bubble = order).
     * Returns true when the mission was completed.
     */
    hit(i, how, t) {
      const m = cur();
      if (!m || how !== m.kind) return false;
      if (m.game) {
        if (i !== count) return false; // only the bubble on screen counts
        count += 1;
        if (count >= m.goal) {
          complete(t);
          return true;
        }
        return false;
      }
      if (i < 0 || i >= m.goal) return false;
      hits.add(i);
      if (hits.size >= m.goal) {
        complete(t);
        return true;
      }
      return false;
    },
    /** Feed the paused state each frame: pause, then resume = rest done. */
    observePause(paused) {
      const m = cur();
      if (!m || m.kind !== 'pause') return false;
      if (paused) sawPause = true;
      else if (sawPause) {
        complete();
        return true;
      }
      return false;
    },
    reset() {
      done.clear();
      skipped.clear();
      lastTime = null;
      enter(0);
    },
  };
}
