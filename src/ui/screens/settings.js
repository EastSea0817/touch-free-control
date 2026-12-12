// Settings ("rules") screen. Big buttons only (sliders cannot be dragged
// with the virtual cursor). After the first usability test (2026-12-11):
//   - scale settings (cursor speed...) are 5 buttons in a row, 1..5
//   - face-move settings are emoji buttons in a row, not a "Change" cycle
//   - the most used settings come first (order in SETTING_SPECS)
import { SETTING_SPECS, formatSetting, stepSetting, setLevel, levelIndex, canTurnOffDwell } from '../../core/settings.js';
import { createMoveMapper } from '../moveMapper.js';

const MOVE_KEYS = ['faceClickGesture', 'rightClickGesture', 'scrollDownGesture', 'scrollUpGesture'];

export function createSettingsScreen({ root, app }) {
  const list = root.querySelector('#settings-list');
  const valueEls = {};
  const scaleRows = {};
  let mapper = null;

  for (const spec of SETTING_SPECS) {
    if (MOVE_KEYS.includes(spec.key)) {
      if (spec.key !== MOVE_KEYS[0]) continue;
      // all four move rows in one block, right after cursor speed
      const host = document.createElement('div');
      host.className = 'move-mapper setting-moves';
      list.appendChild(host);
      mapper = createMoveMapper({ host, keys: MOVE_KEYS, getSettings: () => app.settings, onChange: (patch) => app.updateSettings(patch) });
      continue;
    }
    const row = document.createElement('div');
    row.className = 'setting-row';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = spec.label;
    row.appendChild(name);
    const value = document.createElement('span');
    value.className = 'value';
    valueEls[spec.key] = value;

    if (spec.type === 'scale') {
      row.classList.add('setting-scale');
      const scale = document.createElement('div');
      scale.className = 'scale';
      scale.setAttribute('role', 'group');
      scale.setAttribute('aria-label', spec.label);
      scaleRows[spec.key] = spec.levels.map((_, i) => {
        const b = document.createElement('button');
        b.className = 'btn scale-btn';
        const end = i === 0 ? spec.ends[0] : i === spec.levels.length - 1 ? spec.ends[1] : '';
        b.innerHTML = `<strong>${i + 1}</strong>${end ? `<small>${end}</small>` : ''}`;
        b.setAttribute('aria-label', `${spec.label} ${i + 1} of ${spec.levels.length}${end ? ` (${end})` : ''}`);
        b.addEventListener('click', () => {
          app.updateSettings({ [spec.key]: setLevel(app.settings, spec.key, i)[spec.key] });
          render();
        });
        scale.appendChild(b);
        return b;
      });
      row.appendChild(scale);
    } else if (spec.type === 'bool' || spec.type === 'choice') {
      row.appendChild(value);
      const b = document.createElement('button');
      b.className = 'btn btn-wide';
      b.textContent = spec.type === 'bool' ? 'Turn on/off' : 'Change';
      b.addEventListener('click', () => change(spec.key, 1));
      row.appendChild(b);
    } else {
      const minus = document.createElement('button');
      minus.className = 'btn';
      minus.textContent = '\u2212';
      minus.setAttribute('aria-label', `Less ${spec.label}`);
      minus.addEventListener('click', () => change(spec.key, -1));
      const plus = document.createElement('button');
      plus.className = 'btn';
      plus.textContent = '+';
      plus.setAttribute('aria-label', `More ${spec.label}`);
      plus.addEventListener('click', () => change(spec.key, 1));
      row.append(minus, value, plus);
    }
    list.appendChild(row);
  }

  async function change(key, dir) {
    if (key === 'handEnabled') {
      await app.setHandEnabled(!app.settings.handEnabled);
    } else if (key === 'dwellEnabled' && app.settings.dwellEnabled && !canTurnOffDwell(app.settings)) {
      app.toast('Hold-still click stays on until you pick a face move for clicking: it is your only way to click.');
    } else {
      const next = stepSetting(app.settings, key, dir);
      app.updateSettings(next);
    }
    render();
  }

  function render() {
    for (const spec of SETTING_SPECS) {
      if (valueEls[spec.key]) valueEls[spec.key].textContent = formatSetting(spec, app.settings[spec.key]);
      if (scaleRows[spec.key]) {
        const k = levelIndex(spec, app.settings[spec.key]);
        scaleRows[spec.key].forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
      }
    }
    mapper?.render();
  }

  root.querySelector('#settings-calibrate').addEventListener('click', () => app.startCalibration());
  root.querySelector('#settings-reset').dataset.confirmText = 'Reset all my settings and my calibration?';
  root.querySelector('#settings-reset').addEventListener('click', () => {
    app.resetProfile();
    render();
  });

  // Clipboard access can be refused (for example for clicks made with the
  // virtual cursor), so the report is also shown in a box to copy by hand.
  const report = root.querySelector('#debug-report');
  root.querySelector('#settings-debug').addEventListener('click', async () => {
    report.value = app.debugReport();
    report.classList.remove('hidden');
    try {
      await navigator.clipboard.writeText(report.value);
      app.toast('Debug info copied. Paste it into a message or a GitHub issue.');
    } catch {
      report.select();
      app.toast('Select the text in the box below and copy it.');
    }
  });

  return { render, levels: (l) => mapper?.levels(l) };
}
