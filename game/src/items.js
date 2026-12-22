// items.js — everything pick-up-able: the floating item boxes, the gold
// coins along the racing line, and the effects once an item is used: chili
// boost, shell projectile, oil slick and umbrella shield. A shell or an oil
// slick spins the first kart it touches exactly once.

import { ITEMS, PHYSICS } from './config.js';

const ITEM_KINDS = ['chili', 'shell', 'oil', 'shield'];

export function createItems(track) {
  return {
    boxes: track.itemSpots.map((spot) => ({
      x: spot.x,
      y: spot.y,
      active: true,
      respawn: 0,
      bob: Math.random() * Math.PI * 2,
    })),
    coins: track.coinSpots.map((spot) => ({
      x: spot.x,
      y: spot.y,
      active: true,
      respawn: 0,
      spin: Math.random() * Math.PI * 2,
    })),
    shells: [], // { x, y, angle, owner, life }
    oils: [], // { x, y, age, owner, grace }
  };
}

function randomItem() {
  return ITEM_KINDS[Math.floor(Math.random() * ITEM_KINDS.length)];
}

// Use the item in kart.item. Returns nothing; effects land on the world.
export function useItem(kart, world) {
  const kind = kart.item;
  if (!kind) return;
  kart.item = null;
  if (kind === 'chili') {
    kart.boost = PHYSICS.chiliBoost.time;
    kart.boostPower = PHYSICS.chiliBoost.speed;
    world.events.push({ type: 'item', kart, kind });
  } else if (kind === 'shell') {
    world.items.shells.push({
      x: kart.x + Math.cos(kart.angle) * 42,
      y: kart.y + Math.sin(kart.angle) * 42,
      angle: kart.angle,
      owner: kart,
      life: 3,
    });
    world.events.push({ type: 'item', kart, kind });
  } else if (kind === 'oil') {
    world.items.oils.push({
      x: kart.x - Math.cos(kart.angle) * 40,
      y: kart.y - Math.sin(kart.angle) * 40,
      age: 0,
      owner: kart,
      grace: 1,
    });
    world.events.push({ type: 'item', kart, kind });
  } else if (kind === 'shield') {
    kart.shield = true;
    world.events.push({ type: 'item', kart, kind });
  }
}

// Spin a kart once — unless it holds a shield, which absorbs the hit.
export function spinKart(kart, world) {
  if (kart.spin > 0 || kart.finished) return;
  if (kart.shield) {
    kart.shield = false;
    world.events.push({ type: 'shieldBlock', kart });
    return;
  }
  kart.spin = PHYSICS.spinTime;
  kart.drift = false;
  kart.driftTime = 0;
  world.events.push({ type: 'spun', kart });
}

export function updateItems(world, dt, track) {
  const items = world.items;
  const t = world.time;

  // Item boxes: bob, respawn, hand out a random item on touch.
  for (const box of items.boxes) {
    box.bob += dt * 3;
    if (!box.active && t >= box.respawn) box.active = true;
    if (!box.active) continue;
    for (const k of world.karts) {
      if (k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 52 && !k.item) {
        k.item = randomItem();
        box.active = false;
        box.respawn = t + 4;
        world.events.push({ type: 'pickup', kart: k });
        break;
      }
    }
  }

  // Coins: spin, respawn, add a small top-speed bonus and a point.
  for (const coin of items.coins) {
    coin.spin += dt * 4;
    if (!coin.active && t >= coin.respawn) coin.active = true;
    if (!coin.active) continue;
    for (const k of world.karts) {
      if (k.finished) continue;
      if (Math.hypot(k.x - coin.x, k.y - coin.y) < 42) {
        coin.active = false;
        coin.respawn = t + 8;
        k.coins = Math.min(k.coins + 1, 9);
        k.score += 10;
        world.events.push({ type: 'coin', kart: k });
        break;
      }
    }
  }

  // Shells fly straight; the first kart they touch spins once. They die on
  // walls or after their lifetime.
  for (let i = items.shells.length - 1; i >= 0; i--) {
    const sh = items.shells[i];
    sh.life -= dt;
    sh.x += Math.cos(sh.angle) * PHYSICS.shellSpeed * dt;
    sh.y += Math.sin(sh.angle) * PHYSICS.shellSpeed * dt;
    let dead = sh.life <= 0;
    const near = track.nearest(sh.x, sh.y);
    if (near.dist > track.halfWidth + 40) dead = true;
    if (!dead) {
      for (const k of world.karts) {
        if (k === sh.owner || k.finished) continue;
        if (Math.hypot(k.x - sh.x, k.y - sh.y) < 44) {
          spinKart(k, world);
          dead = true;
          break;
        }
      }
    }
    if (dead) items.shells.splice(i, 1);
    else world.particles.push({ kind: 'shellTrail', x: sh.x, y: sh.y, life: 0.25, max: 0.25 });
  }

  // Oil slicks age out after 12 seconds; a kart crossing one spins once.
  for (let i = items.oils.length - 1; i >= 0; i--) {
    const oil = items.oils[i];
    oil.age += dt;
    if (oil.grace > 0) oil.grace -= dt;
    if (oil.age > 12) {
      items.oils.splice(i, 1);
      continue;
    }
    for (const k of world.karts) {
      if (k === oil.owner && oil.grace > 0) continue;
      if (k.finished) continue;
      if (Math.hypot(k.x - oil.x, k.y - oil.y) < 38) {
        spinKart(k, world);
        items.oils.splice(i, 1);
        break;
      }
    }
  }

  // Boost pads: a kart crossing one gets a boost (each pad re-arms after 2s).
  for (const pad of track.pads) {
    if (pad.cooldown > 0) pad.cooldown -= dt;
    if (pad.cooldown > 0) continue;
    for (const k of world.karts) {
      if (k.finished) continue;
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 70) {
        k.boost = PHYSICS.padBoost.time;
        k.boostPower = PHYSICS.padBoost.speed;
        pad.cooldown = 2;
        world.events.push({ type: 'pad', kart: k });
        break;
      }
    }
  }
}
