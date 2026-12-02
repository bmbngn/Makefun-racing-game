// Ember Ridge Rush — input: keyboard, touch buttons and mouse clicks, merged
// into one control state the game loop reads every frame.

export function createInput() {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false };

  const state = {
    keys,
    touch,
    // Menu actions the game loop consumes (edge-triggered).
    pressed: new Set(),
    // Mouse position for hover/click on menu cards.
    mouse: { x: 0, y: 0, clicked: false },
  };

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'drift',
    Enter: 'confirm',
    KeyR: 'restart',
    KeyP: 'pause',
    KeyM: 'mute',
    Escape: 'pause',
  };

  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[e.code];
    if (name) {
      e.preventDefault();
      if (!keys.has(name)) state.pressed.add(name);
      keys.add(name);
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) keys.delete(name);
  });
  window.addEventListener('blur', () => keys.clear());

  // Touch / pointer buttons: elements with [data-touch] toggle the named hold.
  const bindHold = (el, name) => {
    const on = (e) => {
      e.preventDefault();
      touch[name] = true;
    };
    const off = (e) => {
      e.preventDefault();
      touch[name] = false;
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  document.querySelectorAll('[data-touch]').forEach((el) => bindHold(el, el.dataset.touch));

  // Menu taps: elements with [data-action] fire a pressed action on tap.
  document.querySelectorAll('[data-action]').forEach((el) => {
    el.addEventListener('click', () => state.pressed.add(el.dataset.action));
  });

  // Mouse position over the canvas (for car-select hover).
  window.addEventListener('pointermove', (e) => {
    state.mouse.x = e.clientX;
    state.mouse.y = e.clientY;
  });
  window.addEventListener('pointerdown', (e) => {
    state.mouse.x = e.clientX;
    state.mouse.y = e.clientY;
    state.mouse.clicked = true;
  });

  return state;
}

// Driving controls merged from keyboard + touch. Returns
// { steer: -1..1, gas: 0..1, brake: 0..1, drift: bool }.
export function driveControls(input) {
  const k = input.keys;
  const t = input.touch;
  let steer = 0;
  if (k.has('left') || t.left) steer -= 1;
  if (k.has('right') || t.right) steer += 1;
  return {
    steer,
    gas: k.has('up') || t.gas ? 1 : 0,
    brake: k.has('down') || t.brake ? 1 : 0,
    drift: k.has('drift'),
  };
}

// Consume one pressed action (Enter, R, P, M, or a tapped [data-action]).
export function takePressed(input, name) {
  if (input.pressed.has(name)) {
    input.pressed.delete(name);
    return true;
  }
  return false;
}

export function clearPressed(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
