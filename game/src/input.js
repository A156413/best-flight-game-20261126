// Skyline Courier — Ring Run: input. Keyboard and mouse, read every frame.
// Arrow keys (or WASD) fly the aircraft — left/right banks, up/down pitches
// (up climbs, the friendly way), W/S work the throttle — and Space or a click
// confirms, pauses and restarts. Dragging with the mouse steers the same way.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let drag = null;

  function keyDown(event) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
  }

  function keyUp(event) {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }

  function pointerDown(event) {
    drag = { x: event.clientX, y: event.clientY, roll: 0, pitch: 0 };
    canvas.setPointerCapture(event.pointerId);
  }

  function pointerMove(event) {
    if (!drag) return;
    drag.roll = (event.clientX - drag.x) / 160;
    drag.pitch = -(event.clientY - drag.y) / 160;
  }

  function pointerUp(event) {
    if (drag) {
      // A short click with no drag is a confirm (start, restart); a real drag
      // just steers and lets go without confirming.
      const moved = Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y);
      if (moved < 8) actions |= ACTION_CONFIRM;
    }
    drag = null;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);

  function direction() {
    let roll = 0;
    let pitch = 0;
    let throttle = 0;
    if (keys.has('ArrowLeft') || keys.has('a')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) roll += 1;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (keys.has('w')) throttle += 1;
    if (keys.has('s')) throttle -= 1;
    if (drag) {
      roll += Math.max(-1, Math.min(1, drag.roll));
      pitch += Math.max(-1, Math.min(1, drag.pitch));
    }
    return {
      roll: Math.max(-1, Math.min(1, roll)),
      pitch: Math.max(-1, Math.min(1, pitch)),
      throttle,
    };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { direction, takeActions };
}
