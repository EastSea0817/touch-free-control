// Sample task screen: email -> neck rest -> 3 targets -> done.
// The logic is in src/core/sampleTask.js; this file only draws it.
import { createSampleTask, REPLIES, FEELINGS, TASK_STEPS, TARGETS_NEEDED } from '../../core/sampleTask.js';

export function createTaskScreen({ root, app, feedback }) {
  const task = createSampleTask();
  const $ = (sel) => root.querySelector(sel);
  const steps = [...root.querySelectorAll('.task-step')];
  const pills = [...root.querySelectorAll('.task-steps li')];
  let wasPaused = false;
  let fullRest = false; // a full rest happened during the current pause

  // 1. Email
  const replyButtons = REPLIES.map((text) => {
    const b = document.createElement('button');
    b.className = 'btn btn-choice';
    b.textContent = text;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      task.chooseReply(text);
      $('#task-send').disabled = false;
      replyButtons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    $('#task-replies').appendChild(b);
    return b;
  });
  $('#task-send').dataset.confirmText = 'Send this reply to Mina?';
  $('#task-send').addEventListener('click', () => {
    if (!task.send()) {
      feedback.toast('Choose a reply first.', { kind: 'warn' });
      return;
    }
    feedback.toast('Reply sent to Mina ✓', { ms: 2500 });
    show();
  });

  // 2. Rest
  $('#task-skip-rest').addEventListener('click', () => {
    task.skipRest();
    app.toast('Rest skipped. Your choice.');
    show();
  });

  // 3. Targets
  const targets = ['1', '2', '3', '4', '5', '6'].map((label, i) => {
    const b = document.createElement('button');
    b.className = 'target';
    b.textContent = label;
    b.addEventListener('click', () => {
      if (i !== goal) {
        task.miss();
        feedback.toast('Try the highlighted target.', { kind: 'warn' });
        return;
      }
      task.hit(performance.now());
      b.classList.add('done');
      setTimeout(() => b.classList.remove('done'), 500);
      pickGoal();
      show();
    });
    $('#task-targets').appendChild(b);
    return b;
  });
  let goal = 0;
  function pickGoal() {
    targets[goal].classList.remove('goal');
    let next = goal;
    while (next === goal) next = Math.floor(Math.random() * targets.length);
    goal = next;
    targets[goal].classList.add('goal');
  }
  $('#task-lowmove').addEventListener('click', () => app.setLowMovement(!app.settings.lowMovement));

  // 4. Done
  for (const [key, label] of Object.entries(FEELINGS)) {
    const b = document.createElement('button');
    b.className = 'btn btn-choice';
    b.textContent = { fine: '🙂 ', tired: '😐 ', sore: '😣 ' }[key] + label;
    b.dataset.feel = key;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      task.setFeel(key);
      root.querySelectorAll('[data-feel]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      app.log('taskResult', task.summary());
      $('#task-summary').textContent = task.summary();
      $('#task-thanks').textContent =
        key === 'fine' ? 'Thank you! Please tell Donghae what felt easy or hard.' : 'Thank you for telling me. Low-movement mode and a longer rest (Settings) may help. Please tell Donghae what felt hard.';
    });
    $('#task-feel').appendChild(b);
  }
  $('#task-again').addEventListener('click', () => start());

  function show() {
    const step = task.step;
    steps.forEach((el) => el.classList.toggle('hidden', el.dataset.step !== step));
    const idx = TASK_STEPS.indexOf(step);
    pills.forEach((p, i) => {
      p.classList.toggle('now', i === idx);
      p.classList.toggle('past', i < idx);
    });
    $('#task-hits').textContent = `${task.state.hits} / ${TARGETS_NEEDED}`;
    if (step === 'rest') $('.rest-secs').textContent = `(${Math.round(app.settings.restMs / 1000)} s)`;
    if (step === 'done') {
      app.log('taskDone', task.summary());
      $('#task-summary').textContent = task.summary();
    }
    renderLowMove();
    window.scrollTo(0, 0);
  }

  function renderLowMove() {
    task.setLowMovement(app.settings.lowMovement);
  }

  function start() {
    task.start(performance.now());
    replyButtons.forEach((x) => x.setAttribute('aria-pressed', 'false'));
    $('#task-send').disabled = true; // choose a reply first
    root.querySelectorAll('[data-feel]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    $('#task-thanks').textContent = '';
    targets.forEach((t) => t.classList.remove('goal'));
    goal = 0;
    targets[goal].classList.add('goal');
    wasPaused = false;
    fullRest = false;
    app.log('taskStart');
    show();
  }

  return {
    start,
    /** Called every frame while this screen is open. */
    update({ paused, restProgress, rested, restMs }) {
      if (task.step !== 'rest') {
        wasPaused = paused;
        return;
      }
      const fill = $('#task-rest-fill');
      fill.style.width = `${Math.round(restProgress * 100)}%`;
      $('.rest-bar').classList.toggle('full', restProgress >= 1);
      const left = Math.ceil(((1 - restProgress) * restMs) / 1000);
      $('#task-rest-status').textContent = !paused
        ? wasPaused
          ? 'You came back early. Pause again to finish the rest, or skip it.'
          : 'Waiting for you to pause (close both eyes for 2 s).'
        : restProgress >= 1
          ? 'Rested ✓ Close both eyes for 2 s to continue.'
          : `Resting… ${left} s left. Nothing can be clicked.`;
      if (rested) {
        fullRest = true;
        feedback.beep('resume');
      }
      if (paused && !wasPaused) fullRest = false;
      // the rest step ends when the user comes back from a FULL rest
      if (wasPaused && !paused && fullRest) {
        fullRest = false;
        task.restDone(restMs);
        show();
      }
      wasPaused = paused;
    },
    get step() {
      return task.step;
    },
    renderLowMove,
  };
}
