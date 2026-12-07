// Pocket Cup Soccer — keyboard and mouse input, read once per frame.
// Movement: WASD or arrow keys. Space (or Z): shoot. X (or K): pass.
// Shift: sprint. C (or Q): switch controlled player. P: pause. M: mute.
// R: restart after full time. Enter: start. Mouse click: pass toward the click.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'shoot',
    KeyZ: 'shoot',
    KeyX: 'pass',
    KeyK: 'pass',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    KeyC: 'switch',
    KeyQ: 'switch',
    KeyP: 'pause',
    Escape: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
    Enter: 'start',
  };

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'shoot', 'pass', 'start'].includes(action)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(action);
    keys.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onBlur() {
    keys.clear();
  }
  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }
  function onMouseMove(e) {
    const p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
  }
  function onMouseDown(e) {
    const p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Held movement vector, normalised. */
    move() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.sqrt(2);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    down(action) {
      return keys.has(action);
    },
    /** True once, on the frame the key went down. */
    wasPressed(action) {
      return pressed.has(action);
    },
    mouse() {
      return mouse;
    },
    /** Clear the one-frame edge state; call at the end of each update. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
