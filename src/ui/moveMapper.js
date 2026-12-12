// One-screen move picker: every action (right click, scroll down, scroll up,
// optionally the main click) is a row of big emoji buttons, laid out side by
// side, with a live bar that shows how strongly I am making the picked move.
//
// Why: in the first usability test (Yurim, 2026-12-11) the tester only found
// out about right click and scroll moves deep in Settings. Her advice: let me
// try every face move and map it in ONE place, at the start and in practice.
// The choices come from moveChoices() in src/input/gestures.js (pure, tested).

import { EXTRA_ACTIONS, moveChoices, assignGesture } from '../input/gestures.js';

const ROWS = Object.freeze({
  faceClickGesture: { action: 'click', label: 'Click', emoji: '\u{1F446}' },
  ...Object.fromEntries(EXTRA_ACTIONS.map((a) => [a.key, { action: a.action, label: a.label, emoji: a.emoji }])),
});

/**
 * @param host element to draw into
 * @param keys which rows, e.g. ['rightClickGesture', 'scrollDownGesture']
 * @param getSettings () => settings
 * @param onChange (patch) => void   patch for app.updateSettings
 */
export function createMoveMapper({ host, keys, getSettings, onChange }) {
  function render() {
    const s = getSettings();
    host.replaceChildren(
      ...keys.map((key) => {
        const row = document.createElement('div');
        row.className = 'mm-row';
        const head = document.createElement('div');
        head.className = 'mm-head';
        head.innerHTML = `<b>${ROWS[key].emoji} ${ROWS[key].label}</b><span class="mm-meter" data-mm-meter="${ROWS[key].action}" aria-hidden="true"><span class="fill"></span></span>`;
        const chips = document.createElement('div');
        chips.className = 'mm-chips';
        chips.setAttribute('role', 'group');
        chips.setAttribute('aria-label', ROWS[key].label);
        for (const c of moveChoices(s, key)) {
          const b = document.createElement('button');
          b.className = 'btn mm-chip';
          b.setAttribute('aria-pressed', String(c.selected));
          b.innerHTML = `${c.emoji ? `<span class="mm-emoji" aria-hidden="true">${c.emoji}</span>` : ''}<span>${c.label}</span>${c.taken ? '<small>used</small>' : ''}`;
          if (c.taken) b.title = 'Used by another action: picking it here moves it.';
          b.addEventListener('click', () => {
            const next = assignGesture(getSettings(), key, c.id);
            const patch = {};
            for (const k of Object.keys(ROWS)) if (next[k] !== s[k]) patch[k] = next[k];
            patch[key] = c.id;
            onChange(patch);
            render();
          });
          chips.appendChild(b);
        }
        row.append(head, chips);
        return row;
      }),
    );
  }

  return {
    render,
    /** Live strength of each picked move, 0..1 (from the engine's extraLevels). */
    levels(levels = {}) {
      for (const el of host.querySelectorAll('[data-mm-meter]')) {
        const v = levels[el.dataset.mmMeter];
        el.classList.toggle('off', v === null || v === undefined);
        el.firstElementChild.style.width = `${Math.round(Math.min(1, v ?? 0) * 100)}%`;
      }
    },
  };
}
