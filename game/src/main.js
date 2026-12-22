// main.js — wiring and the game loop. Creates the canvas, the world, the
// input and the audio, applies a screenshot pose when the URL asks for one,
// then runs requestAnimationFrame: update the race, draw the frame.

import { createWorld, updateWorld } from './race.js';
import { draw } from './render.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { applyShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = createWorld();
const input = new Input(canvas);
const audio = new AudioSys();

const shot = shotFromUrl();
if (shot) {
  applyShot(world, shot);
}

// First gesture unlocks audio (browsers block sound before interaction).
const unlock = () => audio.ensure();
window.addEventListener('keydown', unlock);
canvas.addEventListener('mousedown', unlock);

let last = performance.now();

function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  updateWorld(world, dt, input, audio);
  draw(ctx, world);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
