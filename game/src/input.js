// Keyboard and mouse, one turn per press. Arrows/WASD walk the cardinals,
// QEZC the diagonals; F/T/X arm a shove, a thrown stone or a crossbow shot
// and the next direction key looses it. Clicking a tile steps toward it.

const DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};

/**
 * Wire input to callbacks: onAction(action), onCommand(name) for
 * start/help/new-seed/retry, onTile(x, y) for map clicks.
 */
export function createInput(mapEl, { onAction, onCommand, onTile, getMode, setMode }) {
  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (DIRS[code]) {
      event.preventDefault();
      const [dx, dy] = DIRS[code];
      const mode = getMode();
      if (mode) {
        setMode(null);
        onAction({ type: mode, dx, dy });
      } else {
        onAction({ type: 'move', dx, dy });
      }
      return;
    }
    if (code === 'Period' || code === 'Space' || code === 'Numpad5') {
      event.preventDefault();
      onCommand('confirm-or-wait');
    } else if (code === 'Enter') onCommand('confirm');
    else if (code === 'KeyF') setMode('shove');
    else if (code === 'KeyT') setMode('throw');
    else if (code === 'KeyX') setMode('shoot');
    else if (code === 'KeyG') onAction({ type: 'take' });
    else if (code === 'KeyH' || code === 'Slash') onCommand('help');
    else if (code === 'KeyN') onCommand('new-seed');
    else if (code === 'KeyR') onCommand('retry');
    else if (code === 'Escape') { setMode(null); onCommand('escape'); }
    else if (/^Digit[1-6]$/.test(code)) {
      onAction({ type: 'use', index: Number(code.slice(5)) - 1 });
    }
  });

  mapEl.addEventListener('click', (event) => {
    const cell = event.target.closest('[data-x]');
    if (cell) onTile(Number(cell.dataset.x), Number(cell.dataset.y));
    else onCommand('confirm');
  });
  document.getElementById('overlay').addEventListener('click', () => onCommand('confirm'));
}
