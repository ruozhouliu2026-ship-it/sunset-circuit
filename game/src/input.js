// Keyboard input: the held keys each frame, plus the actions that fire
// once per press (confirm, pause, restart, mute). Mouse is not needed to
// race, but a click on the canvas also confirms, for the title screen.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
};

/** Attach listeners to the window and return the live input state. */
export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  const pressed = new Set();
  const onKey = (event, down) => {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (action === ACTION_CONFIRM || action === ACTION_PAUSE || action === ACTION_RESTART || action === ACTION_MUTE) {
      if (down) pressed.add(action);
    } else {
      held[action] = down;
    }
  };
  window.addEventListener('keydown', (event) => onKey(event, true));
  window.addEventListener('keyup', (event) => onKey(event, false));
  canvas.addEventListener('pointerdown', () => pressed.add(ACTION_CONFIRM));
  return {
    held,
    /** True when the action was pressed since the last call. */
    consume(action) {
      if (!pressed.has(action)) return false;
      pressed.delete(action);
      return true;
    },
    /** Clear any queued presses (for example when a screen changes). */
    clear() {
      pressed.clear();
    },
  };
}
