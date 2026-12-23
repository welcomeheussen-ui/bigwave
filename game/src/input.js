// Tastatur + Touch. steer: -1 = die Welle hoch, +1 = die Welle runter.

export function createInput() {
  const keys = new Set();
  const touch = { up: false, down: false, tuck: false };
  let actionQueued = false;
  const listeners = {};

  const UP = ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'];
  const DOWN = ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'];

  window.addEventListener('keydown', (e) => {
    if (e.repeat) {
      if (UP.includes(e.code) || DOWN.includes(e.code) || e.code === 'Space') e.preventDefault();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') {
      actionQueued = true;
      e.preventDefault();
    }
    if (UP.includes(e.code) || DOWN.includes(e.code)) e.preventDefault();
    listeners[e.code]?.();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function bindHold(el, prop) {
    if (!el) return;
    const on = (e) => { e.preventDefault(); touch[prop] = true; el.classList.add('active'); };
    const off = (e) => { e.preventDefault(); touch[prop] = false; el.classList.remove('active'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }
  function bindTap(el) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      actionQueued = true;
      el.classList.add('active');
    });
    const off = () => el.classList.remove('active');
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }
  bindHold(document.getElementById('t-up'), 'up');
  bindHold(document.getElementById('t-down'), 'down');
  bindHold(document.getElementById('t-tuck'), 'tuck');
  bindTap(document.getElementById('t-action'));

  return {
    get steer() {
      let s = 0;
      if (touch.up || UP.some((k) => keys.has(k))) s -= 1;
      if (touch.down || DOWN.some((k) => keys.has(k))) s += 1;
      return s;
    },
    // Jetski-Modus: links/rechts lenken, hoch/runter = Gas/Bremse.
    // Touch: ▲ = links, ▼ = rechts (Buttons werden umbeschriftet), DUCK = Bremse.
    get turn() {
      let t = 0;
      if (touch.up || keys.has('ArrowLeft') || keys.has('KeyA')) t -= 1;
      if (touch.down || keys.has('ArrowRight') || keys.has('KeyD')) t += 1;
      return t;
    },
    get throttle() {
      let t = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) t += 1;
      if (touch.tuck || keys.has('ArrowDown') || keys.has('KeyS') || keys.has('ShiftLeft') || keys.has('ShiftRight')) t -= 1;
      return t;
    },
    get tuck() {
      return touch.tuck || keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    consumeAction() {
      const a = actionQueued;
      actionQueued = false;
      return a;
    },
    clearAction() { actionQueued = false; },
    on(code, fn) { listeners[code] = fn; },
  };
}
