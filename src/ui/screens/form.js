// Practice task (c): a mock form with a high-risk "Delete my account" button.
const TOPICS = ['Local news', 'Sports', 'Health'];
const FREQS = ['Daily', 'Weekly', 'Monthly'];

export function createFormScreen({ root, feedback, onTaskDone }) {
  const task = root.querySelector('#form-task');
  const state = { topic: null, freq: null };

  function choices(container, options, key) {
    const buttons = options.map((label) => {
      const b = document.createElement('button');
      b.className = 'btn btn-choice';
      b.textContent = label;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        state[key] = label;
        buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      });
      container.appendChild(b);
      return b;
    });
    return buttons;
  }
  const topicButtons = choices(root.querySelector('#form-topic'), TOPICS, 'topic');
  const freqButtons = choices(root.querySelector('#form-freq'), FREQS, 'freq');

  root.querySelector('#form-save').addEventListener('click', () => {
    if (!state.topic || !state.freq) {
      feedback.toast('Please choose a topic and how often first.', { kind: 'warn' });
      return;
    }
    // No fixed answer (Ben, Dec 13): any choice the user likes is saved.
    feedback.toast(`Saved: ${state.topic}, ${state.freq}`);
    task.textContent = `Saved: ${state.topic}, ${state.freq}. Change it any time.`;
    task.classList.add('done');
    onTaskDone?.('form');
  });

  const del = root.querySelector('#form-delete');
  del.dataset.confirmText = 'Delete my account? (Practice only: nothing real is deleted.)';
  del.addEventListener('click', () => {
    feedback.toast('Practice account deleted. In real life this could not be undone.', { kind: 'warn', ms: 3000 });
    reset();
  });

  function reset() {
    state.topic = null;
    state.freq = null;
    [...topicButtons, ...freqButtons].forEach((b) => b.setAttribute('aria-pressed', 'false'));
    task.textContent = 'Pick any topic and how often you want it, then press Save.';
    task.classList.remove('done');
  }

  return { reset };
}
