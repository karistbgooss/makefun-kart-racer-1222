// race.js — the race state machine: title screen, countdown, racing,
// pause and results. It owns the world object (track, karts, items,
// particles, camera, timers) and advances it one frame at a time.

import { RACE, UI } from './config.js';
import { Track } from './track.js';
import { createKarts, stepKart, collideKarts, aiControl } from './karts.js';
import { createItems, updateItems, useItem } from './items.js';

export function createWorld() {
  const track = new Track();
  const world = {
    track,
    karts: createKarts(track),
    items: createItems(track),
    particles: [],
    events: [],
    time: 0,
    state: 'title', // title | countdown | racing | paused | finished
    countdown: 0,
    countdownShown: 3,
    raceTime: 0,
    message: null, // { text, until }
    results: null,
    camera: { x: 0, y: 0 },
    muted: false,
    frozen: false, // screenshot poses freeze the simulation
  };
  world.player = world.karts.find((k) => k.isPlayer);
  // Title screen camera looks at the start grid.
  const p = track.pointAt(0);
  world.camera.x = p[0];
  world.camera.y = p[1];
  return world;
}

export function startRace(world) {
  const fresh = createWorld();
  Object.assign(world, fresh);
  world.state = 'countdown';
  world.countdown = RACE.countdownSeconds;
  world.countdownShown = 3;
  world.events.push({ type: 'countdown', num: 3 });
}

function showMessage(world, text, seconds = 1.6) {
  world.message = { text, until: world.time + seconds };
}

function finishKart(world, kart) {
  kart.finished = true;
  kart.finishTime = world.raceTime;
  kart.lap = 4;
  if (kart.isPlayer) {
    world.state = 'finished';
    world.results = computeResults(world);
    world.events.push({ type: 'finish', kart });
    if (world.results[0].kart === kart) {
      for (let i = 0; i < 160; i++) {
        world.particles.push({
          kind: 'confetti',
          x: kart.x + (Math.random() - 0.5) * 500,
          y: kart.y + (Math.random() - 0.5) * 350,
          vx: (Math.random() - 0.5) * 60,
          vy: 40 + Math.random() * 80,
          life: 2 + Math.random() * 2,
          max: 4,
          color: ['#ff5a5a', '#ffd94d', '#43b581', '#5ec8e5', '#ef7fb0'][i % 5],
          rot: Math.random() * Math.PI,
        });
      }
    }
  }
}

export function computeResults(world) {
  const sorted = [...world.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return sorted.map((k, i) => ({
    pos: i + 1,
    kart: k,
    time: k.finished ? k.finishTime : null,
    bestLap: k.bestLap,
    score: k.score,
  }));
}

function updatePositions(world) {
  const sorted = [...world.karts].sort((a, b) => b.progress - a.progress);
  sorted.forEach((k, i) => {
    k.position = i + 1;
  });
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    if (p.vx !== undefined) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    if (p.kind === 'confetti') p.rot += dt * 4;
  }
}

// React to events the physics and items raised this frame: sounds, messages.
function handleEvents(world, audio) {
  for (const ev of world.events) {
    const k = ev.kart;
    if (ev.type === 'countdown' && audio) audio.beep(false);
    if (ev.type === 'go' && audio) audio.beep(true);
    if (ev.type === 'pickup' && audio && k.isPlayer) audio.pickup();
    if (ev.type === 'coin' && audio && k.isPlayer) audio.coin();
    if (ev.type === 'driftBoost' && audio && k.isPlayer) audio.boost();
    if (ev.type === 'pad' && audio && k.isPlayer) audio.boost();
    if (ev.type === 'item' && audio && k.isPlayer) {
      if (ev.kind === 'chili') audio.boost();
      else audio.pickup();
    }
    if (ev.type === 'spun' && audio && k.isPlayer) audio.spin();
    if (ev.type === 'shieldBlock' && k.isPlayer) showMessage(world, 'PERISAI MENAHAN SERANGAN!');
    if (ev.type === 'spun' && k.isPlayer) showMessage(world, 'KENA CANGKANG!');
    if (ev.type === 'bump' && audio && k.isPlayer) audio.bump();
    if (ev.type === 'wall' && audio && k.isPlayer) audio.bump();
    if (ev.type === 'shortcut' && k.isPlayer) showMessage(world, 'JALUR PINTAS!');
    if (ev.type === 'lap' && k.isPlayer) {
      if (k.lap === 3) showMessage(world, 'PUTARAN TERAKHIR!', 2);
      else if (k.lap <= 3) showMessage(world, `PUTARAN ${k.lap}/3`);
    }
    if (ev.type === 'finish' && audio) audio.fanfare();
    if (ev.type === 'driftBoost' && k.isPlayer) {
      showMessage(world, ev.tier === 2 ? 'MINI-TURBO MAKSIMAL!' : ev.tier === 1 ? 'MINI-TURBO!' : 'BOOST!', 1);
    }
  }
  world.events.length = 0;
}

// One frame of the race. `input` is the Input instance, `audio` the AudioSys.
export function updateWorld(world, dt, input, audio) {
  if (world.frozen) return;
  dt = Math.min(dt, 0.05);
  world.time += dt;

  // Title screen: wait for the MULAI click (or Enter).
  if (world.state === 'title') {
    if (input.click) {
      const b = UI.startButton;
      if (input.click.x >= b.x && input.click.x <= b.x + b.w && input.click.y >= b.y && input.click.y <= b.y + b.h) {
        startRace(world);
      }
    }
    if (input.wasPressed('Enter')) startRace(world);
    updateParticles(world, dt);
    return;
  }

  // Results screen: wait for MAIN LAGI (or R).
  if (world.state === 'finished') {
    if (input.wasPressed('KeyR')) startRace(world);
    if (input.click) {
      const b = UI.againButton;
      if (input.click.x >= b.x && input.click.x <= b.x + b.w && input.click.y >= b.y && input.click.y <= b.y + b.h) {
        startRace(world);
      }
    }
    updateParticles(world, dt);
    return;
  }

  // Pause toggle.
  if (input.wasPressed('KeyP')) {
    if (world.state === 'racing') world.state = 'paused';
    else if (world.state === 'paused') world.state = 'racing';
  }
  if (input.wasPressed('KeyM') && audio) {
    world.muted = audio.toggleMute();
  }
  if (world.state === 'paused') return;

  // Countdown: 3-2-1-GO, karts held on the grid.
  if (world.state === 'countdown') {
    const prev = world.countdown;
    world.countdown -= dt;
    for (const mark of [3, 2, 1]) {
      if (prev > mark && world.countdown <= mark) {
        world.countdownShown = mark;
        world.events.push({ type: 'countdown', num: mark });
      }
    }
    if (world.countdown <= 0) {
      world.state = 'racing';
      world.raceTime = 0;
      for (const k of world.karts) k.lapStart = 0;
      world.events.push({ type: 'go' });
      showMessage(world, 'GO!', 1);
    }
    updateParticles(world, dt);
    return;
  }

  // Racing.
  world.raceTime += dt;

  // Player controls: R restarts, E/Shift uses the held item.
  if (input.wasPressed('KeyR')) {
    startRace(world);
    return;
  }
  if ((input.wasPressed('KeyE') || input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight')) && world.player.item) {
    useItem(world.player, world);
  }

  const player = world.player;
  for (const k of world.karts) {
    if (k.finished) {
      // Finished karts coast gently past the line.
      stepKart(k, { throttle: 0, steer: 0, drift: false }, dt, world.track, world);
      continue;
    }
    let ctrl;
    if (k.isPlayer) ctrl = input.drive();
    else {
      ctrl = aiControl(k, dt, world.track, world, player);
      if (k.useItem) {
        useItem(k, world);
        k.useItem = null;
      }
    }
    stepKart(k, ctrl, dt, world.track, world);
    // Finish: lap 4 means three laps are done.
    if (k.lap > RACE.laps && !k.finished) finishKart(world, k);
  }
  collideKarts(world.karts, world);
  updateItems(world, dt, world.track);
  updatePositions(world);

  // Drift sparks behind a drifting kart, boost flames behind a boosting one.
  for (const k of world.karts) {
    if (k.drift && k.speed > 100) {
      const tier = k.driftTime >= 2.2 ? 2 : k.driftTime >= 1.1 ? 1 : 0;
      const colors = ['#7fd4ff', '#ffb347', '#ff7b2e'];
      world.particles.push({
        kind: 'spark',
        x: k.x - Math.cos(k.angle) * 26 + (Math.random() - 0.5) * 20,
        y: k.y - Math.sin(k.angle) * 26 + (Math.random() - 0.5) * 20,
        life: 0.35,
        max: 0.35,
        color: colors[tier],
      });
      if (k.isPlayer && Math.random() < 0.3 && audio) audio.drift();
    }
    if (k.boost > 0) {
      world.particles.push({
        kind: 'flame',
        x: k.x - Math.cos(k.angle) * 28,
        y: k.y - Math.sin(k.angle) * 28,
        life: 0.2,
        max: 0.2,
        color: '#ff9d2e',
      });
    }
  }

  updateParticles(world, dt);
  handleEvents(world, audio);

  // Engine sound follows the player.
  if (audio) audio.engine(Math.min(1, Math.abs(player.speed) / 560), true);

  // Camera follows the player smoothly.
  const cam = world.camera;
  cam.x += (player.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (player.y - cam.y) * Math.min(1, dt * 5);
}
