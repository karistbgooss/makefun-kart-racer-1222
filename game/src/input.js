// input.js — keyboard and mouse state. Keys are tracked by code so both
// arrow keys and WASD work. Clicks are recorded with canvas coordinates so
// the race logic can test them against the on-screen buttons.

export class Input {
  constructor(canvas) {
    this.keys = {};
    this.pressed = {}; // keys pressed since the last frame was consumed
    this.click = null; // { x, y } of the latest click, consumed by the race
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      const gameKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyR', 'KeyP', 'KeyM', 'ShiftLeft', 'ShiftRight'];
      if (gameKeys.includes(e.code)) e.preventDefault();
      if (!this.keys[e.code]) this.pressed[e.code] = true;
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (canvas.width / r.width);
      const y = (e.clientY - r.top) * (canvas.height / r.height);
      this.click = { x, y };
    });
    // Any first gesture also unlocks audio (handled by main.js via ensure()).
    this.gesture = false;
    const mark = () => {
      this.gesture = true;
    };
    window.addEventListener('keydown', mark, { once: true });
    canvas.addEventListener('mousedown', mark, { once: true });
  }

  down(code) {
    return !!this.keys[code];
  }

  // True once for the frame the key went down.
  wasPressed(code) {
    return !!this.pressed[code];
  }

  // Driving controls for the player kart.
  drive() {
    const throttle = this.down('ArrowUp') || this.down('KeyW') ? 1 : this.down('ArrowDown') || this.down('KeyS') ? -1 : 0;
    const steer = (this.down('ArrowLeft') || this.down('KeyA') ? -1 : 0) + (this.down('ArrowRight') || this.down('KeyD') ? 1 : 0);
    return {
      throttle,
      steer,
      drift: this.down('Space'),
    };
  }

  endFrame() {
    this.pressed = {};
    this.click = null;
  }
}
