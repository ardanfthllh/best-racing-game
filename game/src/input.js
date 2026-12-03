// Keyboard and mouse input. The game is driven by arrows or WASD, Space
// for the handbrake, R to restart, P to pause and M to mute. The mouse only
// clicks buttons on the title and results screens, so a keyboard-only player
// loses nothing.
export function makeInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false },
  };
}

export function attachInput(input, canvas) {
  const keyName = (event) => {
    const k = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    return k === ' ' ? 'space' : k;
  };
  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) || key === 'space') {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.mouse.clicked = true;
  });
}

/** True while the key is held down. */
export function keyDown(input, ...names) {
  return names.some((name) => input.keys.has(name));
}

/** True once, on the frame the key went down; consumed by the caller. */
export function keyPressed(input, ...names) {
  for (const name of names) {
    if (input.pressed.has(name)) {
      input.pressed.delete(name);
      return true;
    }
  }
  return false;
}

/** True once, on the frame the canvas was clicked; consumed by the caller. */
export function mouseClicked(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.x, y: input.mouse.y };
}

/** Drop this frame's one-shot presses (call at the end of each update). */
export function endFrameInput(input) {
  input.pressed.clear();
}
