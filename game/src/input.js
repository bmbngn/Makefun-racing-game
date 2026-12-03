// input.js — keyboard, mouse and touch. The game reads a single control
// state every frame: { steer, gas, brake, drift } plus edge-triggered menu
// actions (pause, restart, mute, any key). Touch players get on-screen
// buttons drawn by the renderer and hit-tested here.

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    steer: 0, gas: 0, brake: 0, drift: false,
    paused: false, restart: false, mute: false, anyKey: false,
    mouse: { x: 0, y: 0, clicked: false, down: false },
    touch: { left: false, right: false, gas: false, brake: false, drift: false },
    isTouch: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'drift',
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(KEYMAP[e.code] || e.code);
    state.anyKey = true;
    if (e.code === 'KeyP') state.paused = true;
    if (e.code === 'KeyR') state.restart = true;
    if (e.code === 'KeyM') state.mute = true;
    if (e.code === 'Enter') keys.add('enter');
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(KEYMAP[e.code] || e.code);
    if (e.code === 'Enter') keys.delete('enter');
  });
  window.addEventListener('blur', () => keys.clear());

  function mousePos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }
  canvas.addEventListener('mousemove', (e) => { const p = mousePos(e); state.mouse.x = p.x; state.mouse.y = p.y; });
  canvas.addEventListener('mousedown', (e) => { const p = mousePos(e); state.mouse.x = p.x; state.mouse.y = p.y; state.mouse.down = true; state.mouse.clicked = true; });
  window.addEventListener('mouseup', () => { state.mouse.down = false; });
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    state.isTouch = true;
    const p = mousePos(e.touches[0]);
    state.mouse.x = p.x; state.mouse.y = p.y; state.mouse.clicked = true; state.mouse.down = true;
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const p = mousePos(e.touches[0]);
    state.mouse.x = p.x; state.mouse.y = p.y;
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => { e.preventDefault(); state.mouse.down = false; }, { passive: false });

  // Read the driving controls for this frame from keys + touch buttons.
  state.poll = () => {
    const left = keys.has('left') || state.touch.left;
    const right = keys.has('right') || state.touch.right;
    state.steer = (right ? 1 : 0) - (left ? 1 : 0);
    state.gas = (keys.has('up') || state.touch.gas) ? 1 : 0;
    state.brake = (keys.has('down') || state.touch.brake) ? 1 : 0;
    state.drift = keys.has('drift') || state.touch.drift;
  };

  // Edge-triggered actions, consumed once by the game loop.
  state.consume = (name) => {
    if (state[name]) { state[name] = false; return true; }
    return false;
  };
  state.consumeClick = () => {
    if (state.mouse.clicked) { state.mouse.clicked = false; return true; }
    return false;
  };
  state.consumeKey = () => {
    if (state.anyKey) { state.anyKey = false; return true; }
    return false;
  };
  return state;
}

// Hit-test helper for menu buttons: rects are in canvas pixels.
export function hitRect(mouse, rect) {
  return mouse.x >= rect.x && mouse.x <= rect.x + rect.w &&
    mouse.y >= rect.y && mouse.y <= rect.y + rect.h;
}
