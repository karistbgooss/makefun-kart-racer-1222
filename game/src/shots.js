// shots.js — deterministic screenshot poses. Reading ?shot=start|play|chaos|end
// (and &seed=1) from the URL freezes the race into an exact, repeatable
// tableau: same kart positions, same items, same particles every time. With
// no ?shot parameter the game runs normally and is fully playable.

import { CHECKPOINTS, mulberry32 } from './config.js';
import { computeResults } from './race.js';

// How many checkpoints a kart at lap fraction `frac` has already passed
// this lap (checkpoint 0 is the start line itself).
function passedThisLap(frac) {
  let n = 0;
  for (const f of CHECKPOINTS) if (frac > f) n++;
  return n;
}

// Place a kart at a lap fraction with a lateral offset, and fill in the
// lap / checkpoint / progress bookkeeping to match.
function placeKart(world, kart, frac, lap, lat) {
  const track = world.track;
  const s = frac * track.length;
  const p = track.pointAt(s);
  const n = track.normalAt(s);
  kart.x = p[0] + n[0] * lat;
  kart.y = p[1] + n[1] * lat;
  kart.angle = track.angleAt(s);
  kart.s = s;
  kart.lap = lap;
  kart.cpPassed = (lap - 1) * 8 + passedThisLap(frac);
  // Next checkpoint index.
  let next = 0;
  for (let i = 0; i < CHECKPOINTS.length; i++) {
    if (CHECKPOINTS[i] > frac) {
      next = i;
      break;
    }
  }
  kart.cp = next;
  const cp = track.checkpoints[next];
  const d = cp ? Math.hypot(kart.x - cp.x, kart.y - cp.y) : 0;
  kart.progress = Math.min(kart.cpPassed, 24) + Math.max(0, 1 - d / 900);
  kart.speed = 0;
  kart.drift = false;
  kart.boost = 0;
  kart.spin = 0;
}

function assignPositions(world) {
  const sorted = [...world.karts].sort((a, b) => b.progress - a.progress);
  sorted.forEach((k, i) => {
    k.position = i + 1;
  });
}

function focusCamera(world, kart) {
  world.camera.x = kart.x;
  world.camera.y = kart.y;
}

function byName(world, name) {
  return world.karts.find((k) => k.name === name);
}

const POSES = {
  // All eight karts on the grid, countdown showing "3", lanterns and stalls
  // in view, HUD reading PUTARAN 1/3, position 8/8.
  start(world) {
    world.state = 'countdown';
    world.countdown = 3.0;
    world.countdownShown = 3;
    world.raceTime = 0;
    world.time = 0;
    assignPositions(world);
    const p = world.player;
    focusCamera(world, p);
  },

  // Mid-race, lap 2: the player drifting through the chicane with boost
  // flames and orange sparks, an item box and coins ahead, running 3rd.
  play(world) {
    world.state = 'racing';
    world.raceTime = 62.4;
    world.time = 62.4;
    const p = world.player;
    placeKart(world, p, 0.47, 2, -30);
    p.speed = 480;
    p.drift = true;
    p.driftTime = 1.6;
    p.driftDir = 1;
    p.boost = 0.6;
    p.boostPower = 180;
    p.item = 'chili';
    p.coins = 3;
    p.score = 40;
    p.bestLap = 61.2;
    placeKart(world, byName(world, 'Sate'), 0.53, 2, 40);
    byName(world, 'Sate').speed = 470;
    placeKart(world, byName(world, 'Krupuk'), 0.52, 2, -70);
    byName(world, 'Krupuk').speed = 465;
    placeKart(world, byName(world, 'Es Teh'), 0.44, 2, 50);
    placeKart(world, byName(world, 'Gorengan'), 0.4, 2, -40);
    placeKart(world, byName(world, 'Odong'), 0.36, 2, 60);
    placeKart(world, byName(world, 'Bajaj'), 0.3, 2, -50);
    placeKart(world, byName(world, 'Kancil'), 0.24, 2, 30);
    // Drift sparks + boost flames behind the player.
    const rng = mulberry32(1);
    for (let i = 0; i < 14; i++) {
      world.particles.push({
        kind: 'spark',
        x: p.x - Math.cos(p.angle) * 26 + (rng() - 0.5) * 30,
        y: p.y - Math.sin(p.angle) * 26 + (rng() - 0.5) * 30,
        life: 0.35,
        max: 0.35,
        color: ['#7fd4ff', '#ffb347', '#ff7b2e'][i % 3],
      });
    }
    for (let i = 0; i < 6; i++) {
      world.particles.push({
        kind: 'flame',
        x: p.x - Math.cos(p.angle) * (28 + i * 8),
        y: p.y - Math.sin(p.angle) * (28 + i * 8),
        life: 0.2,
        max: 0.2,
        color: '#ff9d2e',
      });
    }
    world.message = { text: 'MINI-TURBO!', until: world.time + 2 };
    assignPositions(world);
    focusCamera(world, p);
  },

  // Lap 3 chaos: a shell flying, one rival spinning with dizzy stars, an oil
  // slick on the road, the player shielded by an umbrella, running 2nd.
  chaos(world) {
    world.state = 'racing';
    world.raceTime = 128.7;
    world.time = 128.7;
    const p = world.player;
    placeKart(world, p, 0.65, 3, -20);
    p.speed = 430;
    p.shield = true;
    p.item = 'shell';
    p.coins = 5;
    p.score = 90;
    p.bestLap = 58.2;
    // A shell in flight just ahead of the player.
    world.items.shells.push({
      x: p.x + Math.cos(p.angle) * 130,
      y: p.y + Math.sin(p.angle) * 130,
      angle: p.angle,
      owner: p,
      life: 2,
    });
    // Sate spinning after being hit.
    const sate = byName(world, 'Sate');
    placeKart(world, sate, 0.62, 3, 45);
    sate.spin = 1.0;
    sate.speed = 60;
    // An oil slick on the road ahead.
    const oilPos = world.track.pointAt(0.6 * world.track.length);
    world.items.oils.push({ x: oilPos[0], y: oilPos[1], age: 2, owner: sate, grace: 0 });
    placeKart(world, byName(world, 'Krupuk'), 0.72, 3, -50);
    byName(world, 'Krupuk').speed = 480;
    placeKart(world, byName(world, 'Es Teh'), 0.58, 3, 55);
    placeKart(world, byName(world, 'Gorengan'), 0.52, 3, -45);
    placeKart(world, byName(world, 'Odong'), 0.46, 3, 40);
    placeKart(world, byName(world, 'Bajaj'), 0.4, 3, -55);
    placeKart(world, byName(world, 'Kancil'), 0.34, 3, 25);
    world.message = { text: 'KENA CANGKANG!', until: world.time + 2 };
    assignPositions(world);
    focusCamera(world, p);
  },

  // The finish: the player crosses the checker line first, "JUARA 1!" with
  // confetti and the full results table.
  end(world) {
    world.state = 'finished';
    world.raceTime = 187.3;
    world.time = 187.3;
    const p = world.player;
    placeKart(world, p, 0.03, 4, 0);
    p.speed = 320;
    p.finished = true;
    p.finishTime = 187.3;
    p.lap = 4;
    p.bestLap = 58.2;
    p.lapTimes = [61.5, 62.8, 63.0];
    p.coins = 7;
    p.score = 120;
    p.cpPassed = 24;
    p.progress = 100 - p.finishTime / 1000;
    const others = [
      ['Sate', 0.9, 190.1],
      ['Krupuk', 0.84, 193.4],
      ['Es Teh', 0.78, 0],
      ['Gorengan', 0.7, 0],
      ['Odong', 0.62, 0],
      ['Bajaj', 0.55, 0],
      ['Kancil', 0.47, 0],
    ];
    others.forEach(([name, frac, finishTime], i) => {
      const k = byName(world, name);
      placeKart(world, k, frac, 3, i % 2 === 0 ? 50 : -50);
      k.bestLap = 60 + i * 1.7;
      k.lapTimes = [62 + i, 63 + i, 64 + i];
      if (finishTime) {
        k.finished = true;
        k.finishTime = finishTime;
        k.lap = 4;
        k.cpPassed = 24;
        k.progress = 100 - finishTime / 1000;
      }
    });
    world.results = computeResults(world);
    // Confetti frozen mid-air around the finish line.
    const rng = mulberry32(1);
    for (let i = 0; i < 130; i++) {
      world.particles.push({
        kind: 'confetti',
        x: p.x + (rng() - 0.5) * 700,
        y: p.y + (rng() - 0.5) * 480,
        vx: 0,
        vy: 0,
        life: 4,
        max: 4,
        color: ['#ff5a5a', '#ffd94d', '#43b581', '#5ec8e5', '#ef7fb0'][i % 5],
        rot: rng() * Math.PI,
      });
    }
    assignPositions(world);
    focusCamera(world, p);
  },
};

// Apply a pose by name, then freeze the simulation so the frame never moves.
export function applyShot(world, name) {
  const pose = POSES[name];
  if (!pose) return false;
  pose(world);
  world.frozen = true;
  return true;
}

export function shotFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('shot');
  } catch {
    return null;
  }
}
