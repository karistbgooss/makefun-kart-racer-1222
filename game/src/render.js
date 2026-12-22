// render.js — everything the player sees: the night-market world (grass,
// stalls, lanterns, string lights, ferris wheel), the asphalt track with its
// start line, boost pads and shortcut alley, the eight karts, particles,
// the HUD (lap, position, time, item slot, boost meter, minimap) and the
// title / pause / results screens. All drawing is canvas 2D, no images.

import { UI, ITEMS, mulberry32 } from './config.js';

const ZOOM = 0.62;
const CW = 1280;
const CH = 720;

function fmtTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Static decoration, computed once from a fixed seed so every run looks the same.
let decor = null;
function getDecor(track) {
  if (decor) return decor;
  const rng = mulberry32(7);
  const grass = [];
  for (let i = 0; i < 320; i++) {
    grass.push({ x: rng() * 3200, y: rng() * 2400, r: 2 + rng() * 5, c: rng() < 0.5 ? '#1d5c33' : '#2a7a45' });
  }
  const flowers = [];
  for (let i = 0; i < 90; i++) {
    flowers.push({ x: rng() * 3200, y: rng() * 2400, c: ['#ff7fb0', '#ffd94d', '#ffffff', '#ff9d2e'][i % 4] });
  }
  // Stalls outside the track edge.
  const stalls = [];
  const stallS = [0.06, 0.18, 0.33, 0.42, 0.55, 0.68, 0.82, 0.93];
  stallS.forEach((f, i) => {
    const s = f * track.length;
    const p = track.pointAt(s);
    const n = track.normalAt(s);
    const side = i % 2 === 0 ? 1 : -1;
    const off = track.halfWidth + 120;
    stalls.push({
      x: p[0] + n[0] * off * side,
      y: p[1] + n[1] * off * side,
      angle: track.angleAt(s) + (side > 0 ? 0 : Math.PI),
      color: ['#e5484d', '#f5c542', '#5ec8e5', '#f08c2e', '#9b6dd6'][i % 5],
    });
  });
  // Lantern poles along the outer edge.
  const lanterns = [];
  for (let i = 0; i < 46; i++) {
    const f = i / 46;
    const s = f * track.length;
    const p = track.pointAt(s);
    const n = track.normalAt(s);
    const side = i % 2 === 0 ? 1 : -1;
    const off = track.halfWidth + 42;
    lanterns.push({
      x: p[0] + n[0] * off * side,
      y: p[1] + n[1] * off * side,
      color: ['#ff5a5a', '#ffd94d', '#7dff8a', '#ff9d2e'][i % 4],
    });
  }
  decor = { grass, flowers, stalls, lanterns };
  return decor;
}

function drawWorld(ctx, world) {
  const track = world.track;
  const d = getDecor(track);
  const cam = world.camera;

  ctx.save();
  ctx.translate(CW / 2, CH / 2);
  ctx.scale(ZOOM, ZOOM);
  ctx.translate(-cam.x, -cam.y);

  // Grass.
  ctx.fillStyle = '#236b3a';
  ctx.fillRect(cam.x - 1100, cam.y - 650, 2200, 1300);
  for (const g of d.grass) {
    ctx.fillStyle = g.c;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of d.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central plaza with a ferris wheel — the infield landmark.
  ctx.fillStyle = '#2c4a6b';
  ctx.beginPath();
  ctx.arc(1600, 1200, 300, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5c542';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(1600, 1200, 300, 0, Math.PI * 2);
  ctx.stroke();
  // Ferris wheel.
  ctx.save();
  ctx.translate(1600, 1150);
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 150, Math.sin(a) * 150);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = ['#ff5a5a', '#5ec8e5', '#43b581', '#ef7fb0'][i % 4];
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 150, Math.sin(a) * 150, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, 'PASAR MALAM', 1600, 1420, 44, '#ffd94d');

  // Shortcut alley: narrow asphalt chord through the infield.
  const ae = track.alley.entry;
  const ax = track.alley.exit;
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = track.alley.width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ae.x, ae.y);
  ctx.lineTo(ax.x, ax.y);
  ctx.stroke();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 22]);
  ctx.beginPath();
  ctx.moveTo(ae.x, ae.y);
  ctx.lineTo(ax.x, ax.y);
  ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'JALUR PINTAS', (ae.x + ax.x) / 2, (ae.y + ax.y) / 2 - 70, 26, '#ffd94d');

  // Main track asphalt.
  const pts = track.pts;
  ctx.strokeStyle = '#33373f';
  ctx.lineWidth = track.halfWidth * 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = '#f5f0e1';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#33373f';
  ctx.lineWidth = track.halfWidth * 2 - 14;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish checker line + lantern arch.
  const s0 = track.pointAt(0);
  const a0 = track.angleAt(0);
  const n0 = track.normalAt(0);
  ctx.save();
  ctx.translate(s0[0], s0[1]);
  ctx.rotate(a0);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 13; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111111';
      ctx.fillRect(-14 + r * 14, -track.halfWidth + c * (track.halfWidth * 2 / 13), 14, track.halfWidth * 2 / 13);
    }
  }
  ctx.restore();
  // Arch poles + banner.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#8a4d10';
    ctx.fillRect(s0[0] + n0[0] * (track.halfWidth + 26) * side - 8, s0[1] + n0[1] * (track.halfWidth + 26) * side - 8, 16, 16);
  }
  ctx.save();
  ctx.translate(s0[0], s0[1]);
  ctx.rotate(a0);
  ctx.fillStyle = '#e5484d';
  rr(ctx, -6, -track.halfWidth - 34, 12, track.halfWidth * 2 + 68, 6);
  ctx.fill();
  ctx.restore();
  text(ctx, 'START', s0[0], s0[1] - track.halfWidth - 58, 30, '#ffd94d');

  // Boost pads: glowing chevrons on the asphalt.
  for (const pad of track.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(255,157,46,0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-30 + i * 26, -34);
      ctx.lineTo(6 + i * 26, 0);
      ctx.lineTo(-30 + i * 26, 34);
      ctx.lineTo(-12 + i * 26, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Market stalls.
  for (const st of d.stalls) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    rr(ctx, -62, -38, 124, 84, 8);
    ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    rr(ctx, -58, -34, 116, 76, 6);
    ctx.fill();
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? st.color : '#f5f0e1';
      ctx.fillRect(-58 + i * 20, -34, 20, 22);
    }
    // Warm light glow.
    ctx.fillStyle = 'rgba(255,217,77,0.25)';
    ctx.beginPath();
    ctx.arc(0, 10, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lanterns + string lights along the edge.
  ctx.strokeStyle = 'rgba(255,217,77,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < d.lanterns.length; i++) {
    const l = d.lanterns[i];
    const nx = d.lanterns[(i + 1) % d.lanterns.length];
    if (i === 0) ctx.moveTo(l.x, l.y);
    else {
      const mx = (l.x + nx.x) / 2;
      const my = (l.y + nx.y) / 2 + 26;
      ctx.quadraticCurveTo(mx, my, nx.x, nx.y);
    }
  }
  ctx.stroke();
  for (const l of d.lanterns) {
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.arc(l.x, l.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(l.x - 3, l.y - 3, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coins.
  for (const coin of world.items.coins) {
    if (!coin.active) continue;
    const wob = Math.abs(Math.cos(coin.spin));
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.scale(Math.max(0.25, wob), 1);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c99700';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#c99700';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Rp', 0, 1);
    ctx.restore();
  }

  // Item boxes.
  for (const box of world.items.boxes) {
    if (!box.active) continue;
    const bobY = Math.sin(box.bob) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bobY);
    ctx.fillStyle = 'rgba(94,200,229,0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5ec8e5';
    rr(ctx, -20, -20, 40, 40, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, '?', 0, 1, 28, '#ffffff');
    ctx.restore();
  }

  // Oil slicks.
  for (const oil of world.items.oils) {
    ctx.fillStyle = 'rgba(20,16,8,0.85)';
    ctx.beginPath();
    ctx.ellipse(oil.x, oil.y, 36, 26, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(138,109,43,0.7)';
    ctx.beginPath();
    ctx.ellipse(oil.x - 8, oil.y - 6, 12, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shells in flight.
  for (const sh of world.items.shells) {
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.angle);
    ctx.fillStyle = '#f5f0e1';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e5484d';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Karts.
  for (const k of world.karts) drawKart(ctx, k, world.time);

  // Particles.
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / (p.max || 0.35));
    if (p.kind === 'spark' || p.kind === 'flame') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.kind === 'flame' ? 12 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.globalAlpha = Math.min(1, alpha + 0.3);
      ctx.fillStyle = p.color;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (p.kind === 'shellTrail') {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.7;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}

function drawKart(ctx, k, time) {
  // Drift underglow: blue, orange, then red sparks by tier.
  if (k.drift) {
    const tier = k.driftTime >= 2.2 ? 2 : k.driftTime >= 1.1 ? 1 : 0;
    const colors = ['rgba(127,212,255,0.5)', 'rgba(255,179,71,0.55)', 'rgba(255,123,46,0.6)'];
    ctx.fillStyle = colors[tier];
    ctx.beginPath();
    ctx.ellipse(k.x, k.y, 34, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#181818';
  ctx.fillRect(-18, -19, 13, 8);
  ctx.fillRect(6, -19, 13, 8);
  ctx.fillRect(-18, 11, 13, 8);
  ctx.fillRect(6, 11, 13, 8);
  // Body.
  ctx.fillStyle = k.color;
  rr(ctx, -23, -15, 46, 30, 9);
  ctx.fill();
  ctx.strokeStyle = k.dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Nose stripe.
  ctx.fillStyle = k.dark;
  ctx.beginPath();
  ctx.moveTo(23, -8);
  ctx.lineTo(30, 0);
  ctx.lineTo(23, 8);
  ctx.closePath();
  ctx.fill();
  // Driver helmet.
  ctx.fillStyle = '#f5f0e1';
  ctx.beginPath();
  ctx.arc(-2, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = k.color;
  ctx.fillRect(-4, -9, 4, 18);
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(k.isPlayer ? '1' : String(k.position), -13, 0);
  ctx.restore();

  // Name tag.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(k.name, k.x, k.y - 34);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(k.name, k.x, k.y - 34);

  // Player marker: bouncing arrow.
  if (k.isPlayer) {
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(k.x, k.y - 52 + bob);
    ctx.lineTo(k.x - 9, k.y - 64 + bob);
    ctx.lineTo(k.x + 9, k.y - 64 + bob);
    ctx.closePath();
    ctx.fill();
  }

  // Umbrella shield.
  if (k.shield) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(k.x, k.y - 6, 34, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k.x - 34, k.y - 6);
    ctx.lineTo(k.x + 34, k.y - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k.x, k.y - 40);
    ctx.lineTo(k.x, k.y - 6);
    ctx.stroke();
  }

  // Dizzy stars while spinning.
  if (k.spin > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + (i / 3) * Math.PI * 2;
      const sx = k.x + Math.cos(a) * 26;
      const sy = k.y - 26 + Math.sin(a) * 8;
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawItemIcon(ctx, kind, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'chili') {
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.9, -size * 0.2, size * 0.5, size * 0.7);
    ctx.quadraticCurveTo(0, size, -size * 0.5, size * 0.7);
    ctx.quadraticCurveTo(-size * 0.9, -size * 0.2, 0, -size);
    ctx.fill();
    ctx.strokeStyle = '#43b581';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.4, -size * 1.4, size * 0.8, -size * 1.1);
    ctx.stroke();
  } else if (kind === 'shell') {
    ctx.fillStyle = '#f5f0e1';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e5484d';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * size * 0.6, Math.sin(a) * size * 0.6);
      ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
      ctx.stroke();
    }
  } else if (kind === 'oil') {
    ctx.fillStyle = '#8a6d2b';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.9, size * 0.3, 0, size);
    ctx.quadraticCurveTo(-size * 0.9, size * 0.3, 0, -size);
    ctx.fill();
  } else if (kind === 'shield') {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 4, size, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size, 4);
    ctx.lineTo(size, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 4 - size);
    ctx.lineTo(0, 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMinimap(ctx, world) {
  const track = world.track;
  const pts = track.pts;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const bw = 210;
  const bh = 140;
  const bx = CW - bw - 18;
  const by = CH - bh - 18;
  const sc = Math.min(bw / (maxX - minX), bh / (maxY - minY));
  const ox = bx + (bw - (maxX - minX) * sc) / 2;
  const oy = by + (bh - (maxY - minY) * sc) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, bx - 8, by - 8, bw + 16, bh + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#f5f0e1';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = ox + (p[0] - minX) * sc;
    const y = oy + (p[1] - minY) * sc;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  // Shortcut chord.
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + (track.alley.entry.x - minX) * sc, oy + (track.alley.entry.y - minY) * sc);
  ctx.lineTo(ox + (track.alley.exit.x - minX) * sc, oy + (track.alley.exit.y - minY) * sc);
  ctx.stroke();
  for (const k of world.karts) {
    const x = ox + (k.x - minX) * sc;
    const y = oy + (k.y - minY) * sc;
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.arc(x, y, k.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (k.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function pill(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
}

function drawHUD(ctx, world) {
  const p = world.player;
  // Lap, top-left.
  pill(ctx, 16, 14, 190, 44);
  text(ctx, `PUTARAN ${Math.min(p.lap, 3)}/3`, 111, 37, 24, '#ffffff');
  pill(ctx, 16, 64, 190, 30);
  text(ctx, `SKOR ${p.score}   KOIN ${p.coins}`, 111, 80, 16, '#ffd94d');
  // Position, top-centre.
  pill(ctx, CW / 2 - 90, 14, 180, 64);
  text(ctx, `${p.position}/8`, CW / 2, 47, 44, '#ffffff');
  // Time, top-right.
  pill(ctx, CW - 240, 14, 224, 44);
  text(ctx, `WAKTU ${fmtTime(world.raceTime)}`, CW - 128, 37, 22, '#ffffff');
  pill(ctx, CW - 240, 64, 224, 30);
  text(ctx, `BEST ${fmtTime(p.bestLap || null)}`, CW - 128, 80, 16, '#ffd94d');

  // Item slot, bottom-centre.
  const sx = CW / 2 - 46;
  const sy = CH - 108;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, sx, sy, 92, 92, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (p.item) {
    drawItemIcon(ctx, p.item, CW / 2, sy + 38, 24);
    text(ctx, ITEMS[p.item].name, CW / 2, sy + 76, 13, '#ffffff');
  } else {
    text(ctx, '—', CW / 2, sy + 40, 30, '#888888');
    text(ctx, 'ITEM', CW / 2, sy + 76, 13, '#888888');
  }
  // Boost meter: drift charge or boost left.
  const bx = CW / 2 - 100;
  const by = sy - 22;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, bx, by, 200, 14, 7);
  ctx.fill();
  let frac = 0;
  let col = '#5ec8e5';
  if (p.drift) {
    frac = Math.min(1, p.driftTime / 2.2);
    col = frac >= 1 ? '#ff7b2e' : frac >= 0.5 ? '#ffb347' : '#7fd4ff';
  } else if (p.boost > 0) {
    frac = Math.min(1, p.boost / 1.5);
    col = '#ff9d2e';
  }
  if (frac > 0) {
    ctx.fillStyle = col;
    rr(ctx, bx + 2, by + 2, 196 * frac, 10, 5);
    ctx.fill();
  }
  text(ctx, p.drift ? 'DRIFT!' : p.boost > 0 ? 'BOOST!' : 'BOOST', CW / 2, by - 12, 13, '#ffffff');
  // Speed bar, bottom-left.
  const spd = Math.min(1, Math.abs(p.speed) / 560);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, 16, CH - 34, 200, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#43b581';
  rr(ctx, 18, CH - 32, 196 * spd, 10, 5);
  ctx.fill();
  text(ctx, 'KECEPATAN', 116, CH - 48, 13, '#ffffff');

  drawMinimap(ctx, world);

  // Centre message.
  if (world.message && world.time < world.message.until) {
    text(ctx, world.message.text, CW / 2, 250, 44, '#ffd94d');
  }
  // Countdown number.
  if (world.state === 'countdown') {
    const n = Math.max(1, Math.min(3, Math.ceil(world.countdown)));
    text(ctx, String(n), CW / 2, CH / 2 - 40, 150, '#ffffff');
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,8,24,0.78)';
  ctx.fillRect(0, 0, CW, CH);
  text(ctx, 'PASAR MALAM', CW / 2, 130, 76, '#ffd94d');
  text(ctx, 'GRAND PRIX', CW / 2, 205, 76, '#ffffff');
  text(ctx, 'Balapan kart di sirkuit pasar malam — 3 putaran, 8 pembalap, item dan jalur pintas.', CW / 2, 270, 20, '#f5f0e1');
  // Controls.
  const controls = [
    'Gas: Panah Atas / W      Rem: Panah Bawah / S      Belok: Panah Kiri-Kanan / A-D',
    'Drift: Spasi (lepas untuk mini-turbo)      Pakai item: E / Shift',
    'Ulang: R      Jeda: P      Bisu: M',
  ];
  controls.forEach((c, i) => text(ctx, c, CW / 2, 315 + i * 30, 18, '#c9c9c9'));
  // Roster.
  const roster = world.karts;
  roster.forEach((k, i) => {
    const x = CW / 2 - 260 + (i % 4) * 175;
    const y = 420 + Math.floor(i / 4) * 34;
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, k.name + (k.isPlayer ? ' (KAMU)' : ''), x + 16, y, 17, '#ffffff', 'left');
  });
  // MULAI button.
  const b = UI.startButton;
  ctx.fillStyle = '#ffd94d';
  rr(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'MULAI', CW / 2, b.y + b.h / 2, 36, '#1a1a1a');
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,8,24,0.6)';
  ctx.fillRect(0, 0, CW, CH);
  text(ctx, 'JEDA', CW / 2, CH / 2 - 30, 64, '#ffffff');
  text(ctx, 'Tekan P untuk melanjutkan', CW / 2, CH / 2 + 40, 22, '#c9c9c9');
}

function drawResults(ctx, world) {
  ctx.fillStyle = 'rgba(8,8,24,0.82)';
  ctx.fillRect(0, 0, CW, CH);
  const res = world.results;
  const playerPos = res.find((r) => r.kart.isPlayer).pos;
  if (playerPos === 1) {
    text(ctx, 'JUARA 1!', CW / 2, 92, 84, '#ffd94d');
  } else {
    text(ctx, 'HASIL BALAPAN', CW / 2, 92, 56, '#ffffff');
  }
  text(ctx, `Posisi kamu: ${playerPos}/8`, CW / 2, 150, 24, '#f5f0e1');
  // Table.
  const tx = CW / 2 - 300;
  const ty = 190;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, tx, ty, 600, 380, 14);
  ctx.fill();
  res.forEach((r, i) => {
    const y = ty + 28 + i * 42;
    if (r.kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,77,0.18)';
      rr(ctx, tx + 8, y - 18, 584, 36, 8);
      ctx.fill();
    }
    text(ctx, String(r.pos), tx + 36, y, 22, '#ffffff');
    ctx.fillStyle = r.kart.color;
    ctx.beginPath();
    ctx.arc(tx + 76, y, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, r.kart.name, tx + 96, y, 20, '#ffffff', 'left');
    text(ctx, r.time !== null ? fmtTime(r.time) : '—', tx + 380, y, 20, '#ffffff');
    text(ctx, r.bestLap ? 'Best ' + fmtTime(r.bestLap) : '', tx + 500, y, 16, '#ffd94d');
  });
  // MAIN LAGI button.
  const b = UI.againButton;
  ctx.fillStyle = '#ffd94d';
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, 'MAIN LAGI (R)', CW / 2, b.y + b.h / 2, 28, '#1a1a1a');
}

export function draw(ctx, world) {
  drawWorld(ctx, world);
  if (world.state === 'title') {
    drawTitle(ctx, world);
    return;
  }
  drawHUD(ctx, world);
  if (world.state === 'paused') drawPause(ctx);
  if (world.state === 'finished' && world.results) drawResults(ctx, world);
}
