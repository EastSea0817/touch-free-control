// Practice tutorial (Ben, 2026-12-10): pressing "Start Nohands" should not just
// switch the head mouse on. A new user first gets a short warm-up that grows
// step by step, so they get used to it gradually:
//   1. look around (no clicks)  2. big clicks  3. smaller clicks  4. rest.
// It opens on every Start until the user finishes it once (or skips it), and
// can be opened again from the sidebar.
// Ben (2026-12-10): during practice the NORMAL mouse stays normal. The head
// only moves a practice dot inside the box; Nohands takes over the real mouse
// only after practice, when the user presses Start Nohands (3 s countdown).
//
// Pure logic: no DOM, no Electron.

export const PRACTICE_STEPS = Object.freeze([
  {
    id: 'look',
    kind: 'hover',
    title: 'Look around',
    text: 'Turn your head slowly and touch each star with the pointer. No clicking yet.',
    size: 'big',
    spots: [[12, 18], [88, 18], [88, 82], [12, 82]],
  },
  {
    id: 'click',
    kind: 'click',
    title: 'Your first clicks',
    text: 'Point at a big circle, then use your click move. Take your time.',
    size: 'big',
    spots: [[20, 50], [50, 50], [80, 50]],
  },
  {
    id: 'aim',
    kind: 'click',
    title: 'Smaller targets',
    text: 'Same move, smaller circles. If the pointer is too fast, slow it down in Speed.',
    size: 'small',
    spots: [[15, 25], [85, 25], [30, 78], [70, 78]],
  },
  {
    id: 'rest',
    kind: 'pause',
    title: 'Rest',
    text: 'Close both eyes for 2 s: Nohands pauses. Rest your neck, then close them again to go on.',
    size: 'big',
    spots: [],
  },
]);

export function createPractice() {
  let index = 0;
  let hits = new Set();
  let sawPause = false;

  const step = () => PRACTICE_STEPS[index] ?? null;
  const done = () => index >= PRACTICE_STEPS.length;
  const advance = () => {
    index += 1;
    hits = new Set();
    sawPause = false;
  };

  return {
    view() {
      const s = step();
      return {
        done: done(),
        index,
        total: PRACTICE_STEPS.length,
        step: s,
        hits: [...hits],
        label: done() ? 'Practice done' : `Practice ${index + 1} of ${PRACTICE_STEPS.length}`,
        waitingForResume: !!(s && s.kind === 'pause' && sawPause),
      };
    },
    /** A target was touched (hover) or clicked. Returns true if the step moved on. */
    hit(i, how) {
      const s = step();
      if (!s || s.kind === 'pause' || how !== s.kind) return false;
      if (i < 0 || i >= s.spots.length) return false;
      hits.add(i);
      if (hits.size === s.spots.length) {
        advance();
        return true;
      }
      return false;
    },
    /** Feed the paused state every frame. Pause then resume finishes the rest step. */
    observePause(paused) {
      const s = step();
      if (!s || s.kind !== 'pause') return false;
      if (paused) sawPause = true;
      else if (sawPause) {
        advance();
        return true;
      }
      return false;
    },
    reset() {
      index = 0;
      hits = new Set();
      sawPause = false;
    },
  };
}

/** Should "Start Nohands" open the practice first? */
export function shouldPractice(practiceDone) {
  return !practiceDone;
}

/** Target size in px (diameter) for a practice step size. */
export const TARGET_PX = Object.freeze({ big: 120, small: 64 });

/**
 * Which target is the practice dot on? nx, ny = dot position 0..1 in the box,
 * w, h = box size in px. Returns the target index or -1. A little extra margin
 * makes it forgiving, like the real app.
 */
export function targetAt(step, nx, ny, w, h, margin = 8) {
  if (!step || !step.spots?.length) return -1;
  const r = TARGET_PX[step.size] / 2 + margin;
  for (let i = 0; i < step.spots.length; i++) {
    const [x, y] = step.spots[i];
    const dx = nx * w - (x / 100) * w;
    const dy = ny * h - (y / 100) * h;
    if (dx * dx + dy * dy <= r * r) return i;
  }
  return -1;
}
