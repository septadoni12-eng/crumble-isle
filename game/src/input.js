// Keyboard and mouse for the play screen: held directions and jump, the two mouse buttons, the
// four hotbar keys or the wheel, and one-frame presses (start, restart, mute). Mouse positions are
// mapped through the letterboxing so they always mean the same pixel of the 1280x720 surface.

import { HOTBAR } from './config.js';

const MOVE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
const SLOT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];

export function createInput(canvas, view) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, left: false, right: false };
  let clicks = 0;
  let wheelSteps = 0;

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.left = false;
    mouse.right = false;
  });

  function pointAt(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / view.width, rect.height / view.height) || 1;
    const drawnW = view.width * scale;
    const drawnH = view.height * scale;
    const left = rect.left + (rect.width - drawnW) / 2;
    const top = rect.top + (rect.height - drawnH) / 2;
    mouse.x = Math.max(0, Math.min(view.width, (event.clientX - left) / scale));
    mouse.y = Math.max(0, Math.min(view.height, (event.clientY - top) / scale));
  }

  canvas.addEventListener('pointermove', pointAt);
  canvas.addEventListener('pointerdown', (event) => {
    pointAt(event);
    if (event.button === 0) mouse.left = true;
    if (event.button === 2) mouse.right = true;
    clicks += 1;
    canvas.setPointerCapture?.(event.pointerId);
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.left = false;
    if (event.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      wheelSteps += Math.sign(event.deltaY);
    },
    { passive: false },
  );

  /** Read the input for this frame and clear the one-frame presses. */
  function poll() {
    let slot = -1;
    for (let i = 0; i < HOTBAR.length; i += 1) {
      if (pressed.has(SLOT_KEYS[i])) slot = i;
    }
    const wheel = wheelSteps;
    wheelSteps = 0;
    const confirm = pressed.has('Enter') || pressed.has('Space') || clicks > 0;
    const frame = {
      move: (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0),
      jump: keys.has('Space') || keys.has('KeyW') || keys.has('ArrowUp'),
      dig: mouse.left,
      place: mouse.right,
      slot,
      wheel,
      confirm,
      restart: pressed.has('KeyR'),
      mute: pressed.has('KeyM'),
      clicked: clicks > 0,
      mouse: { x: mouse.x, y: mouse.y },
    };
    pressed.clear();
    clicks = 0;
    return frame;
  }

  return { poll, mouse };
}
