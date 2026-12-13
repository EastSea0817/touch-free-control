// The virtual cursor: a DOM element moved with transform (cheap, no canvas redraw).
//
// Smooth drawing (Ben, Dec 13: "the cursor is not smooth, it keeps stuttering"):
// the engine gives a new position only when a camera frame is processed
// (often 15-30 per second, and unevenly). Drawing that position directly
// makes the cursor jump in steps. Instead, every screen refresh (~60 Hz) the
// drawn cursor glides a little toward the newest position. Clicks and hover
// still use the engine's position; only the picture is smoothed.
const RING_LEN = 2 * Math.PI * 30;
export const GLIDE_MS = 45; // time constant of the glide (smaller = snappier)

/** One glide step: move `from` toward `to` for dt ms. Pure, for tests. */
export function glideStep(from, to, dt, tau = GLIDE_MS) {
  if (!from) return { ...to };
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  const x = from.x + (to.x - from.x) * k;
  const y = from.y + (to.y - from.y) * k;
  // close enough: land exactly so the cursor really stops
  if (Math.abs(to.x - x) < 0.3 && Math.abs(to.y - y) < 0.3) return { ...to };
  return { x, y };
}

export function createCursorOverlay(el) {
  const ring = el.querySelector('#dwell-ring');
  let lastDwell = -1;
  let clickTimer = null;
  let target = null;
  let drawn = null;
  let lastT = null;
  let raf = 0;
  const hasRaf = typeof requestAnimationFrame === 'function';
  function draw(p) {
    el.style.transform = `translate(${p.x}px, ${p.y}px)`;
  }
  function tick(now) {
    raf = 0;
    if (!target) return;
    const dt = lastT === null ? 16 : Math.min(100, now - lastT);
    lastT = now;
    drawn = glideStep(drawn, target, dt);
    draw(drawn);
    if (drawn.x !== target.x || drawn.y !== target.y) raf = requestAnimationFrame(tick);
    else lastT = null;
  }
  return {
    show(visible) {
      el.classList.toggle('hidden', !visible);
    },
    move(p) {
      target = { x: p.x, y: p.y };
      if (!hasRaf) {
        drawn = { ...target };
        draw(drawn);
        return;
      }
      if (!raf) raf = requestAnimationFrame(tick);
    },
    setDwell(progress) {
      const q = Math.round(progress * 50) / 50;
      if (q === lastDwell) return;
      lastDwell = q;
      ring.style.strokeDashoffset = String(RING_LEN * (1 - q));
    },
    setPaused(paused) {
      el.classList.toggle('paused', paused);
    },
    pulse() {
      el.classList.add('clicking');
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => el.classList.remove('clicking'), 250);
    },
  };
}
