// Shows one screen at a time. Screens are <section id="screen-NAME">.
// Keeps a short history so a Back button can return to the previous screen
// (first tester: going Home and back in again was tiring).
export function createRouter(onShow) {
  let current = null;
  const history = [];
  function show(name) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== `screen-${name}`);
    current = name;
    window.scrollTo(0, 0);
    onShow?.(name);
  }
  return {
    go(name) {
      if (current && current !== name) {
        history.push(current);
        if (history.length > 20) history.shift();
      }
      show(name);
    },
    /** Previous screen, or Home when there is none. */
    back() {
      let prev = history.pop();
      while (prev === current && history.length) prev = history.pop();
      show(prev && prev !== current ? prev : 'home');
    },
    get current() {
      return current;
    },
  };
}
