// track.js — the track itself: a closed Catmull-Rom spline through the
// control points, sampled into a polyline with arc-length lookup, plus the
// checkpoints, the shortcut alley, the boost pads and the item/coin spots.
// Everything here is pure geometry; the race logic lives in race.js.

import { TRACK_POINTS, TRACK_HALF, CHECKPOINTS, SHORTCUT, BOOST_PADS, ITEM_BOXES, COIN_COUNT } from './config.js';

const SAMPLES = 720; // points sampled around the loop

// Catmull-Rom interpolation between four control points.
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const per = Math.max(4, Math.round(SAMPLES / n));
    for (let k = 0; k < per; k++) raw.push(catmull(p0, p1, p2, p3, k / per));
  }
  // Arc-length table.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  return { raw, cum, total };
}

export class Track {
  constructor() {
    const { raw, cum, total } = buildSamples();
    this.pts = raw;
    this.cum = cum;
    this.length = total;
    this.halfWidth = TRACK_HALF;
    // Checkpoint positions (world x/y) and their arc lengths.
    this.checkpoints = CHECKPOINTS.map((f) => {
      const s = f * total;
      const p = this.pointAt(s);
      return { s, x: p[0], y: p[1], radius: 210 };
    });
    // Shortcut alley: a straight chord through the infield from the entry
    // point (80% of the lap) to the exit point (2% of the lap).
    const e = this.pointAt(SHORTCUT.entry * total);
    const x = this.pointAt(SHORTCUT.exit * total);
    this.alley = {
      entry: { s: SHORTCUT.entry * total, x: e[0], y: e[1], radius: 130 },
      exit: { s: SHORTCUT.exit * total, x: x[0], y: x[1], radius: 130 },
      width: SHORTCUT.width,
    };
    // Boost pads on the asphalt.
    this.pads = BOOST_PADS.map((f) => {
      const p = this.pointAt(f * total);
      const a = this.angleAt(f * total);
      return { s: f * total, x: p[0], y: p[1], angle: a, cooldown: 0 };
    });
    // Item box spots and coin spots, placed along the centreline.
    this.itemSpots = ITEM_BOXES.map((b) => {
      const p = this.pointAt(b.s * total);
      const n = this.normalAt(b.s * total);
      return { s: b.s * total, x: p[0] + n[0] * b.lat, y: p[1] + n[1] * b.lat };
    });
    this.coinSpots = [];
    for (let i = 0; i < COIN_COUNT; i++) {
      const f = 0.03 + (i / COIN_COUNT) * 0.94;
      const p = this.pointAt(f * total);
      const n = this.normalAt(f * total);
      const lat = Math.sin(i * 1.7) * 55;
      this.coinSpots.push({ s: f * total, x: p[0] + n[0] * lat, y: p[1] + n[1] * lat });
    }
  }

  // Index into the sampled polyline for arc length s (wraps around the loop).
  _index(s) {
    const total = this.length;
    let t = ((s % total) + total) % total;
    // Binary search the arc-length table.
    let lo = 0;
    let hi = this.cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= t) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(0, lo - 1);
    const segLen = this.cum[i + 1] - this.cum[i] || 1;
    const frac = (t - this.cum[i]) / segLen;
    return { i, frac };
  }

  pointAt(s) {
    const { i, frac } = this._index(s);
    const a = this.pts[i];
    const b = this.pts[(i + 1) % this.pts.length];
    return [a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac];
  }

  angleAt(s) {
    const p1 = this.pointAt(s - 6);
    const p2 = this.pointAt(s + 6);
    return Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
  }

  normalAt(s) {
    const a = this.angleAt(s);
    return [-Math.sin(a), Math.cos(a)];
  }

  // Nearest arc length to (x, y), plus lateral distance from the centreline.
  // Brute force over the samples: 720 points, cheap enough per kart per frame.
  nearest(x, y) {
    let best = Infinity;
    let bestI = 0;
    for (let i = 0; i < this.pts.length; i++) {
      const dx = this.pts[i][0] - x;
      const dy = this.pts[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        bestI = i;
      }
    }
    // Refine with the neighbouring segment for a smoother s value.
    const a = this.pts[bestI];
    const b = this.pts[(bestI + 1) % this.pts.length];
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const len2 = abx * abx + aby * aby || 1;
    let t = ((x - a[0]) * abx + (y - a[1]) * aby) / len2;
    t = Math.max(0, Math.min(1, t));
    const s = this.cum[bestI] + t * Math.sqrt(len2);
    const px = a[0] + abx * t;
    const py = a[1] + aby * t;
    return { s, dist: Math.hypot(x - px, y - py), px, py };
  }

  // Distance from (x, y) to the shortcut alley segment, and the parameter
  // along it (0 at entry, 1 at exit).
  alleyInfo(x, y) {
    const ax = this.alley.entry.x;
    const ay = this.alley.entry.y;
    const bx = this.alley.exit.x;
    const by = this.alley.exit.y;
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby || 1;
    let t = ((x - ax) * abx + (y - ay) * aby) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + abx * t;
    const py = ay + aby * t;
    return { t, dist: Math.hypot(x - px, y - py) };
  }

  // Is (x, y) on driveable road? Either on the main track or inside the alley.
  onRoad(x, y) {
    const n = this.nearest(x, y);
    if (n.dist <= this.halfWidth + 8) return { on: true, s: n.s, dist: n.dist, alley: false };
    const al = this.alleyInfo(x, y);
    if (al.dist <= this.alley.width / 2 + 8) {
      const s = this.alley.entry.s + al.t * (this.alley.exit.s + this.length - this.alley.entry.s);
      return { on: true, s: s % this.length, dist: al.dist, alley: true };
    }
    return { on: false, s: n.s, dist: n.dist, alley: false };
  }
}
