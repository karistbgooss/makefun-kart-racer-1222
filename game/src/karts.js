// karts.js — kart physics and the AI drivers. A kart is a top-down vehicle:
// position, heading, forward speed, drift state, boost and spin timers, an
// item slot and a shield. The player and the AI share the same physics; the
// AI only differs in how steering and throttle are chosen.

import { PHYSICS, RACERS, RACE } from './config.js';

export function createKarts(track) {
  const karts = [];
  // Grid order: front row first. The player (Klepon) starts last, 8th.
  const order = [0, 1, 2, 3, 4, 5, 6, 7];
  const startS = 0;
  order.forEach((ri, idx) => {
    const def = RACERS[ri];
    const row = Math.floor(idx / RACE.gridCols);
    const col = idx % RACE.gridCols;
    const s = track.length + startS - 30 - row * RACE.gridRowGap;
    const p = track.pointAt(s);
    const a = track.angleAt(s);
    const n = track.normalAt(s);
    const lat = (col === 0 ? -1 : 1) * (RACE.gridColGap / 2);
    karts.push({
      name: def.name,
      color: def.color,
      dark: def.dark,
      skill: def.skill,
      isPlayer: !!def.player,
      x: p[0] + n[0] * lat,
      y: p[1] + n[1] * lat,
      angle: a,
      speed: 0,
      s,
      lap: 1,
      cp: 1, // next checkpoint index (0 is the start line, already behind us)
      cpPassed: 0,
      finished: false,
      finishTime: 0,
      lapStart: 0,
      lapTimes: [],
      bestLap: 0,
      drift: false,
      driftTime: 0,
      driftDir: 0,
      boost: 0, // seconds of boost left
      boostPower: 0, // extra top speed while boosting
      spin: 0, // seconds of spinning left (0 = not spinning)
      shield: false,
      item: null,
      coins: 0,
      score: 0,
      offTrack: false,
      inAlley: false,
      progress: 0, // ranking value: (lap-1)*8 + checkpoints + fraction
      position: 8,
      // AI-only state
      aiOffset: (ri * 37) % 110 - 55,
      aiItemTimer: 2 + ri * 0.7,
      aiTargetSpeed: 1,
      justUsedItem: null,
    });
  });
  return karts;
}

// Normalise an angle to [-PI, PI].
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// One physics step for a kart. `ctrl` is { throttle: -1..1, steer: -1..1,
// drift: bool } for the player, or computed by the AI for rivals.
export function stepKart(k, ctrl, dt, track, world) {
  const P = PHYSICS;
  if (k.finished) {
    // Finished karts coast gently past the line and slow down.
    k.speed = Math.max(0, k.speed - 300 * dt);
  } else if (k.spin > 0) {
    // Spinning: the kart rotates in place and loses speed, no steering.
    k.spin -= dt;
    k.angle += 9 * dt;
    k.speed = Math.max(0, k.speed - 500 * dt);
  } else {
    const road = track.onRoad(k.x, k.y);
    k.offTrack = !road.on;
    // Drifting: holding drift while steering slides the kart and charges
    // a mini-turbo. Charging only counts while actually turning.
    const wantDrift = ctrl.drift && Math.abs(ctrl.steer) > 0.15 && k.speed > 140;
    if (wantDrift) {
      if (!k.drift) {
        k.drift = true;
        k.driftTime = 0;
        k.driftDir = Math.sign(ctrl.steer);
      }
      k.driftTime += dt;
    } else if (k.drift) {
      // Releasing drift fires the mini-turbo: longer drift, bigger boost.
      const tier = k.driftTime >= P.driftChargeTime ? 2 : k.driftTime >= 1.1 ? 1 : 0;
      const b = P.driftBoosts[tier];
      k.boost = b.time;
      k.boostPower = b.speed;
      k.driftTier = tier;
      k.drift = false;
      k.driftTime = 0;
      world.events.push({ type: 'driftBoost', kart: k, tier });
    }

    // Top speed: base, plus coin bonus, plus boost, scaled off-track and
    // by AI skill for rivals.
    let top = P.maxSpeed + Math.min(k.coins, 5) * P.coinBonus + k.boostPower;
    if (k.offTrack) top *= P.offTrackMax;
    if (!k.isPlayer) top *= k.skill;
    if (k.boost > 0) {
      k.boost -= dt;
      if (k.boost <= 0) k.boostPower = 0;
    }

    // Acceleration / braking.
    const accel = k.offTrack ? P.accel * P.offTrackAccel : P.accel;
    if (ctrl.throttle > 0) k.speed += accel * ctrl.throttle * dt;
    else if (ctrl.throttle < 0) {
      if (k.speed > 5) k.speed -= P.brake * dt;
      else k.speed = Math.max(-P.reverseMax, k.speed + accel * 0.6 * dt);
    } else {
      // Natural drag.
      k.speed -= Math.sign(k.speed) * Math.min(Math.abs(k.speed), 160 * dt);
    }
    if (k.speed > top) k.speed = Math.max(top, k.speed - 900 * dt);

    // Steering: sharper at speed, much sharper while drifting, none while
    // reversing fast. Reverse steering flips.
    const speedFactor = Math.min(1, Math.abs(k.speed) / 260);
    let steerRate = P.steerRate * speedFactor;
    if (k.drift) steerRate *= P.driftSteer;
    k.angle += ctrl.steer * steerRate * dt * (k.speed < -5 ? -1 : 1);
  }

  // Integrate position. While drifting the kart slides: velocity lags the
  // heading, which is what makes the slide visible.
  const vx = Math.cos(k.angle) * k.speed;
  const vy = Math.sin(k.angle) * k.speed;
  if (k.drift) {
    k.vx = (k.vx ?? vx) * 0.82 + vx * 0.18;
    k.vy = (k.vy ?? vy) * 0.82 + vy * 0.18;
  } else {
    k.vx = vx;
    k.vy = vy;
  }
  k.x += (k.vx ?? vx) * dt;
  k.y += (k.vy ?? vy) * dt;

  // Walls: the road has a soft outer edge. Push the kart back and cut speed.
  const near = track.nearest(k.x, k.y);
  const al = track.alleyInfo(k.x, k.y);
  const inAlleyZone = k.inAlley && al.dist < 120;
  const limit = inAlleyZone ? SHORTCUT_WIDTH_HALF + 55 : track.halfWidth + 62;
  const dist = inAlleyZone ? al.dist : near.dist;
  if (dist > limit) {
    let cx;
    let cy;
    if (inAlleyZone) {
      cx = track.alley.entry.x + (track.alley.exit.x - track.alley.entry.x) * al.t;
      cy = track.alley.entry.y + (track.alley.exit.y - track.alley.entry.y) * al.t;
    } else {
      cx = near.px;
      cy = near.py;
    }
    const dx = k.x - cx;
    const dy = k.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    k.x = cx + (dx / d) * limit;
    k.y = cy + (dy / d) * limit;
    k.speed *= P.wallSlow;
    k.vx = (k.vx ?? 0) * 0.4;
    k.vy = (k.vy ?? 0) * 0.4;
    if (Math.abs(k.speed) > 120 && !k.wallHitAt) {
      world.events.push({ type: 'wall', kart: k });
      k.wallHitAt = world.time;
    }
  }
  if (k.wallHitAt && world.time - k.wallHitAt > 1) k.wallHitAt = 0;

  // Track progress: nearest arc length, but only while on road (or in the
  // alley), and never backwards more than a little — this stops corner
  // cutting from counting.
  const road = track.onRoad(k.x, k.y);
  if (road.on) {
    let s = road.s;
    if (k.inAlley) {
      // In the alley, s runs from entry to exit along the chord.
      const t = track.alleyInfo(k.x, k.y).t;
      s = track.alley.entry.s + t * (track.alley.exit.s + track.length - track.alley.entry.s);
      s %= track.length;
      // Leaving the alley sideways cancels the shortcut.
      if (track.alleyInfo(k.x, k.y).dist > 150) {
        k.inAlley = false;
        k.cp = 7; // back to chasing the last checkpoint
      }
    }
    const ds = ((s - k.s + track.length * 1.5) % track.length) - track.length * 0.5;
    if (ds > -30 && ds < 200) k.s = s;
  }

  // Checkpoint + shortcut gates.
  const cp = track.checkpoints[k.cp];
  if (cp && Math.hypot(k.x - cp.x, k.y - cp.y) < cp.radius) {
    k.cp = (k.cp + 1) % 8;
    k.cpPassed++;
    if (k.cp === 0) {
      // Crossed the start line: a lap is done.
      const lapTime = world.time - k.lapStart;
      k.lapTimes.push(lapTime);
      if (!k.bestLap || lapTime < k.bestLap) k.bestLap = lapTime;
      k.lap++;
      k.lapStart = world.time;
      world.events.push({ type: 'lap', kart: k });
    }
  }
  // Shortcut entry gate: jump the next checkpoint to the one after the exit.
  const ae = track.alley.entry;
  if (!k.inAlley && k.cp === 7 && Math.hypot(k.x - ae.x, k.y - ae.y) < ae.radius) {
    k.inAlley = true;
    k.cp = 1; // the exit rejoins just past the start line
    k.cpPassed += 2; // count the two checkpoints the alley skips (7 and 0)
    world.events.push({ type: 'shortcut', kart: k });
  }
  // Shortcut exit gate: the lap completes as the kart rejoins past the line.
  const ax = track.alley.exit;
  if (k.inAlley && Math.hypot(k.x - ax.x, k.y - ax.y) < ax.radius) {
    k.inAlley = false;
    if (k.cp === 1) {
      const lapTime = world.time - k.lapStart;
      k.lapTimes.push(lapTime);
      if (!k.bestLap || lapTime < k.bestLap) k.bestLap = lapTime;
      k.lap++;
      k.lapStart = world.time;
      world.events.push({ type: 'lap', kart: k });
    }
  }

  // Ranking progress: total checkpoints passed, plus closeness to the next one.
  const nextCp = track.checkpoints[k.cp];
  const dNext = nextCp ? Math.hypot(k.x - nextCp.x, k.y - nextCp.y) : 0;
  const frac = nextCp ? Math.max(0, 1 - dNext / 900) : 0;
  k.progress = Math.min(k.cpPassed, 24) + frac;
  if (k.finished) k.progress = 100 - k.finishTime / 1000;
}

// Kart-to-kart collisions: push overlapping karts apart and trade a little speed.
export function collideKarts(karts, world) {
  const R = PHYSICS.kartRadius;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = R * 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.92;
        b.speed = avg * 0.92;
        if (!a.bumpAt || world.time - a.bumpAt > 0.5) {
          world.events.push({ type: 'bump', kart: a });
          a.bumpAt = world.time;
          b.bumpAt = world.time;
        }
      }
    }
  }
}

// AI driver: steer toward a point ahead on the centreline, manage throttle,
// use items, and rubber-band gently to the player so the race stays close.
export function aiControl(k, dt, track, world, player) {
  // Look ahead further the faster we go, and aim at our own lateral offset
  // so rivals spread across the road instead of single file.
  const look = 130 + Math.abs(k.speed) * 0.45;
  let targetS = k.s + look;
  if (k.inAlley) {
    // In the alley, aim straight at the exit.
    const ex = track.alley.exit;
    const want = Math.atan2(ex.y - k.y, ex.x - k.x);
    const steer = Math.max(-1, Math.min(1, angDiff(want, k.angle) * 2.2));
    return { throttle: 1, steer, drift: false };
  }
  const tp = track.pointAt(targetS);
  const n = track.normalAt(targetS);
  const tx = tp[0] + n[0] * k.aiOffset;
  const ty = tp[1] + n[1] * k.aiOffset;
  const want = Math.atan2(ty - k.y, tx - k.x);
  const steer = Math.max(-1, Math.min(1, angDiff(want, k.angle) * 2.4));

  // Slow down for sharp corners: compare the heading now and a bit ahead.
  const aNow = track.angleAt(k.s);
  const aAhead = track.angleAt(k.s + 260);
  const turn = Math.abs(angDiff(aAhead, aNow));
  let throttle = turn > 0.9 ? 0.55 : 1;

  // Rubber-banding: a little faster when behind the player, slower when ahead.
  if (player && !player.finished && !k.finished) {
    const diff = player.progress - k.progress;
    if (diff > 1.5) throttle = Math.min(1, throttle + 0.08);
    else if (diff < -1.5) throttle = Math.max(0.4, throttle - 0.08);
  }

  // Use an item after a random delay.
  if (k.item) {
    k.aiItemTimer -= dt;
    if (k.aiItemTimer <= 0) {
      k.aiItemTimer = 2 + Math.random() * 3;
      k.useItem = k.item;
    }
  }
  return { throttle, steer, drift: false };
}

const SHORTCUT_WIDTH_HALF = 50;
