// Draws the practice missions (src/core/missions.js): a checklist on the left,
// the mission box on the right. Shared by the desktop app and the browser
// try-out. The page tells the board where the pointer is (pointer()), and real
// click / contextmenu events on the targets count as clicks / right clicks.

import './missions.css';
import { createMissions, MISSIONS, bubbleLayout, abilities } from '../core/missions.js';
import { createMoveMapper } from './moveMapper.js';
import { gestureEmoji, gestureLabel } from '../input/gestures.js';

const BEST_KEY = 'nohands.bubbleBest.v1';

// onAssign(patch): if given, a missing right-click / scroll move is picked
// right inside the mission box (browser try-out). Without it, a "Set it up"
// button calls onSetup (desktop app). First tester (2026-12-11): jumping to
// the Settings screen in the middle of practice was confusing.
export function createMissionBoard({ root, getSettings, feedback, onSetup, onFinished, onAssign, onHome }) {
  const m = createMissions();
  let bubbles = bubbleLayout();
  let lastHover = null;
  let best = readBest();
  let mapper = null;

  root.innerHTML = `
    <div class="mb">
      <aside class="mb-list" aria-label="Practice missions">
        <div class="mb-progress"><b>Missions</b><span id="mb-progress"></span></div>
        <ol id="mb-items"></ol>
      </aside>
      <div class="mb-main">
        <div class="mb-head"><b id="mb-title"></b><p id="mb-task"></p></div>
        <div class="mb-box" id="mb-box"></div>
        <div class="mb-foot"><span id="mb-note" class="mb-note"></span><button class="mb-skip" id="mb-skip" data-clickable>Skip this one</button></div>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const box = $('#mb-box');

  function readBest() {
    try {
      const v = Number(localStorage.getItem(BEST_KEY));
      return v > 0 ? v : null;
    } catch {
      return null;
    }
  }

  function render() {
    const v = m.view();
    const can = abilities(getSettings());
    $('#mb-progress').textContent = v.progress;
    $('#mb-items').innerHTML = MISSIONS.map((x, i) => {
      const isDone = v.done.includes(x.id);
      const isSkip = v.skipped.includes(x.id);
      const cur = !v.finished && i === v.index;
      return `<li><button class="mb-item${cur ? ' cur' : ''}${isDone ? ' done' : ''}" data-mission="${x.id}" data-clickable>
        <span class="mb-check" aria-hidden="true">${isDone ? '☑' : '☐'}</span><span>${x.emoji} ${x.title}${isSkip ? ' <small>(skipped)</small>' : ''}</span></button></li>`;
    }).join('');

    if (v.finished) {
      const time = v.lastTime ? ` Bubble pop: ${(v.lastTime / 1000).toFixed(1)} s.` : '';
      $('#mb-title').textContent = '🎉 All missions done';
      $('#mb-task').textContent = `You know every move now.${time} Rest whenever your neck asks for it.`;
      // test 2: say what to do next (Home or Settings) at the end
      box.innerHTML = `<div class="mb-center"><div><b>\u{1F3C6}</b>Well done!<br /><span class="mb-next">Next: try the other practice pages from Home, or fine-tune your moves in Settings.</span>
        <div class="mb-end">${onHome ? '<button class="mb-btn" id="mb-home" data-clickable>\u{1F3E0} Home</button>' : ''}${onSetup ? '<button class="mb-btn" id="mb-setup" data-clickable>\u2699\uFE0F Settings</button>' : ''}</div></div></div>`;
      $('#mb-skip').classList.add('hidden');
      onFinished?.();
      return;
    }
    const x = v.mission;
    $('#mb-title').textContent = `${x.emoji} ${x.title}`;
    $('#mb-task').textContent = x.task;
    $('#mb-note').textContent = '';
    $('#mb-skip').classList.toggle('hidden', !x.needs);

    mapper = null;
    if (x.needs && !can[x.needs] && onAssign) {
      const key = x.needs === 'right' ? 'rightClickGesture' : 'scrollDownGesture';
      const s = getSettings();
      const why = x.needs === 'right'
        ? (s.faceClickEnabled ? `Your click move (${gestureEmoji(s.faceClickGesture)} ${gestureLabel(s.faceClickGesture)}) only does a left click. ` : '') + 'Right click needs a different move. Pick one here and try it.'
        : 'Scrolling needs its own face move. Pick one here and try it.';
      box.innerHTML = `<div class="mb-pick"><p>${why}</p><div class="move-mapper" id="mb-mapper"></div></div>`;
      mapper = createMoveMapper({ host: box.querySelector('#mb-mapper'), keys: [key], getSettings, onChange: (patch) => { onAssign(patch); render(); } });
      mapper.render();
      return;
    }
    if (x.needs && !can[x.needs]) {
      const what = x.needs === 'right' ? 'Right click' : 'Scroll down';
      box.innerHTML = `<div class="mb-center"><div><b>${x.emoji}</b>First pick a face move for <em>${what}</em> in Click gestures (More actions).<br />
        <button class="mb-btn" id="mb-setup" data-clickable>Set it up</button></div></div>`;
      return;
    }
    if (x.id === 'look') {
      const spots = [[12, 18], [88, 18], [88, 82], [12, 82]];
      box.innerHTML = spots.map(([l, t], i) => target(i, l, t, 110, v.hits.includes(i) ? '✓' : '★', v.hits.includes(i))).join('');
    } else if (x.id === 'click') {
      const spots = [[20, 50], [50, 50], [80, 50]];
      box.innerHTML = spots.map(([l, t], i) => target(i, l, t, 120, v.hits.includes(i) ? '✓' : String(i + 1), v.hits.includes(i))).join('');
    } else if (x.id === 'bubbles') {
      if (v.count === 0) bubbles = bubbleLayout();
      const b = bubbles[v.count];
      box.innerHTML = `<div class="mb-score">🫧 ${v.count} / ${x.goal}${best ? ` · best ${(best / 1000).toFixed(1)} s` : ''}</div>` + target(v.count, b.x, b.y, b.size, '', false, 'bubble');
      m.start(performance.now());
    } else if (x.id === 'right') {
      box.innerHTML = target(0, 50, 50, 130, '🎁', false, 'gift');
      $('#mb-note').textContent = `A normal click does nothing here: use your right-click move (${gestureEmoji(getSettings().rightClickGesture)} ${gestureLabel(getSettings().rightClickGesture)}).`;
    } else if (x.id === 'scroll') {
      const rows = ['🌳 Tree', '🌷 Flower', '🚲 Bike', '☕ Coffee', '📚 Books', '🎈 Balloon', '🍎 Apple', '🎵 Music', '⚽ Ball', '🌙 Moon', '🧦 Socks', '🪴 Plant'];
      box.innerHTML = `<div class="mb-scroll" id="mb-scroll">${rows.map((r) => `<div class="mb-row">${r}</div>`).join('')}
        <div class="mb-row cat">${target(0, 50, 50, 96, '🐱', false, 'cat')}<span>Found me!</span></div></div>`;
      $('#mb-note').textContent = 'Point inside the list and use your scroll-down move. When you see the cat, click it.';
    } else if (x.id === 'rest') {
      box.innerHTML = `<div class="mb-center"><div><b>${v.waitingForResume ? '😴' : '😌'}</b>${
        v.waitingForResume ? 'Resting… close your eyes again to go on.' : 'Close both eyes for 2 seconds.'}</div></div>`;
    }
  }

  function target(i, x, y, size, label, hit, kind = 'dot') {
    return `<button class="mb-t ${kind}${hit ? ' hit' : ''}" data-mt="${i}" data-clickable style="left:${x}%;top:${y}%;width:${size}px;height:${size}px;font-size:${Math.round(size / 2.6)}px" aria-label="Target ${i + 1}">${label}</button>`;
  }

  function handle(i, how) {
    const before = m.view();
    const x = before.mission;
    if (!x) return;
    const t = performance.now();
    const doneNow = m.hit(i, how, t);
    if (how !== 'hover') feedback?.beep?.(how === 'rightClick' ? 'right' : 'click');
    else feedback?.beep?.('confirm');
    if (doneNow && x.id === 'bubbles') {
      const time = m.view().lastTime;
      if (time && (!best || time < best)) {
        best = time;
        try { localStorage.setItem(BEST_KEY, String(Math.round(time))); } catch { /* private mode */ }
      }
    }
    if (doneNow) feedback?.toast?.(`☑ ${x.title} done!`);
    render();
  }

  root.addEventListener('click', (e) => {
    const item = e.target.closest('[data-mission]');
    if (item) {
      m.open(item.dataset.mission);
      return render();
    }
    if (e.target.closest('#mb-setup')) return onSetup?.();
    if (e.target.closest('#mb-home')) return onHome?.();
    if (e.target.closest('#mb-skip')) {
      m.skip();
      return render();
    }
    const t = e.target.closest('[data-mt]');
    if (t) handle(Number(t.dataset.mt), 'click');
  });
  root.addEventListener('contextmenu', (e) => {
    const t = e.target.closest('[data-mt]');
    if (!t) return;
    e.preventDefault();
    handle(Number(t.dataset.mt), 'rightClick');
  });

  return {
    render,
    reset() {
      m.reset();
      render();
    },
    get finished() {
      return m.view().finished;
    },
    /** Pointer position in page (client) coordinates, every frame. */
    pointer(x, y) {
      const v = m.view();
      if (v.finished || v.mission?.kind !== 'hover') return;
      const el = document.elementFromPoint(x, y)?.closest?.('[data-mt]');
      const key = el && box.contains(el) ? el.dataset.mt : null;
      if (key !== null && key !== lastHover && !v.hits.includes(Number(key))) handle(Number(key), 'hover');
      lastHover = key;
    },
    /** Paused state every frame (rest mission). */
    paused(p) {
      const before = m.view().waitingForResume;
      const changed = m.observePause(p);
      if (changed) feedback?.toast?.('☑ Rest done!');
      if (changed || before !== m.view().waitingForResume) render();
    },
    /** Live strength of the picked moves (for the inline picker's bars). */
    levels(l) {
      mapper?.levels(l);
    },
    /** A scroll move. Returns true if the board used it (scroll hunt is open). */
    scroll(dir) {
      const s = root.querySelector('#mb-scroll');
      if (!s || s.closest('.hidden')) return false;
      s.scrollBy({ top: dir * 160, behavior: 'smooth' });
      return true;
    },
  };
}
