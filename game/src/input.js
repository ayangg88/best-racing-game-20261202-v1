// Keyboard and pointer input. Held keys give throttle/steering; one-shot presses
// (confirm, pause, restart) are queued as bit flags and taken once by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

export function createInput(target) {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;
  const pointer = { x: 0, y: 0, down: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (RESTART.has(event.code)) { if (!event.repeat) actions |= ACTION_RESTART; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = false;
    pointer.down = false;
  });
  const rectOf = () => target.getBoundingClientRect();
  target.addEventListener('pointerdown', (event) => {
    const r = rectOf();
    pointer.x = event.clientX - r.left;
    pointer.y = event.clientY - r.top;
    pointer.down = true;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    const r = rectOf();
    pointer.x = event.clientX - r.left;
    pointer.y = event.clientY - r.top;
  });
  target.addEventListener('pointerup', () => { pointer.down = false; });
  target.addEventListener('pointercancel', () => { pointer.down = false; });

  return {
    held,
    pointer,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
