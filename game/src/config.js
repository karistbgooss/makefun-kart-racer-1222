// config.js — all tunable data for Pasar Malam Grand Prix: the track shape,
// the eight racers, the items, and the physics tuning. No logic lives here,
// only numbers and names, so balancing the game means editing this file.

// World size in world units (the camera shows a 1280x720 window of it).
export const WORLD = { w: 3200, h: 2400 };

// Track centreline control points, in order around the loop. The loop starts
// on the bottom straight (the start/finish line is near the first point),
// sweeps through a hairpin at the bottom-right, climbs the right side, snakes
// through a chicane at the top-right, runs the top straight, then drops down
// the left side back to the start.
export const TRACK_POINTS = [
  [700, 1900],
  [1500, 2000],
  [2250, 1950],
  [2650, 1650],
  [2720, 1150],
  [2450, 780],
  [2080, 920],
  [1800, 620],
  [1150, 560],
  [650, 680],
  [380, 950],
  [360, 1400],
  [520, 1750],
];

export const TRACK_WIDTH = 260;
export const TRACK_HALF = TRACK_WIDTH / 2;

// Eight checkpoints around the loop, as fractions of total track length.
// Checkpoint 0 is the start/finish line. A lap only counts after every
// checkpoint has been passed in order.
export const CHECKPOINTS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];

// Shortcut alley: a narrow lane through the infield that joins the track
// again just past the start line. Entry at 80% of the lap, exit at 2%.
// Taking it skips the last checkpoint and finishes the lap early, but the
// alley is tight and easy to miss.
export const SHORTCUT = { entry: 0.8, exit: 0.02, width: 100 };

// Boost pads (glowing arrows painted on the asphalt), as lap fractions.
export const BOOST_PADS = [0.3, 0.62];

// Floating item boxes on the track: lap fraction + lateral offset from centre.
export const ITEM_BOXES = [
  { s: 0.1, lat: -55 },
  { s: 0.28, lat: 55 },
  { s: 0.45, lat: -55 },
  { s: 0.58, lat: 55 },
  { s: 0.72, lat: -55 },
  { s: 0.9, lat: 55 },
];

// Gold coins laid along the racing line. Each coin adds a small temporary
// top-speed bonus and a point to the score.
export const COIN_COUNT = 14;

// The eight racers. The player is Klepon (green) and starts last on the grid.
// skill scales top speed: 1.0 is the fastest AI, 0.86 the slowest.
export const RACERS = [
  { name: 'Sate', color: '#e5484d', dark: '#8f1d22', skill: 0.97 },
  { name: 'Krupuk', color: '#f5c542', dark: '#9a7414', skill: 0.95 },
  { name: 'Es Teh', color: '#5ec8e5', dark: '#1f6f8b', skill: 0.93 },
  { name: 'Gorengan', color: '#f08c2e', dark: '#8a4d10', skill: 0.91 },
  { name: 'Odong', color: '#9b6dd6', dark: '#5b3494', skill: 0.9 },
  { name: 'Bajaj', color: '#3b6fd4', dark: '#1d3a78', skill: 0.88 },
  { name: 'Kancil', color: '#ef7fb0', dark: '#96436e', skill: 0.86 },
  { name: 'Klepon', color: '#43b581', dark: '#1e6b47', skill: 1.0, player: true },
];

// Slot items handed out by the item boxes.
export const ITEMS = {
  chili: { name: 'Boost Cabai', color: '#ff3b30', desc: 'Boost besar seketika' },
  shell: { name: 'Cangkang Kerupuk', color: '#f5f0e1', desc: 'Lontar ke depan, yang kena berputar' },
  oil: { name: 'Minyak Licin', color: '#8a6d2b', desc: 'Tetesan minyak di belakangmu' },
  shield: { name: 'Payung Perisai', color: '#ffd94d', desc: 'Menahan satu serangan' },
};

// Physics tuning (units are world units and seconds).
export const PHYSICS = {
  maxSpeed: 520, // base top speed, world units per second
  coinBonus: 14, // top-speed bonus per coin held (max 5 coins counted)
  accel: 400, // forward acceleration
  brake: 650, // braking force
  reverseMax: 190, // top reverse speed
  grip: 3.4, // how fast velocity aligns to heading (higher = less slide)
  steerRate: 2.7, // radians per second at full lock and good speed
  offTrackMax: 0.45, // top-speed multiplier on grass / pavement
  offTrackAccel: 0.5, // acceleration multiplier off track
  driftSteer: 1.75, // steering multiplier while drifting
  driftChargeTime: 2.2, // seconds of drifting to reach tier 3
  driftBoosts: [
    { time: 0.6, speed: 130 },
    { time: 1.0, speed: 180 },
    { time: 1.5, speed: 240 },
  ],
  padBoost: { time: 1.0, speed: 210 },
  chiliBoost: { time: 1.2, speed: 270 },
  shellSpeed: 950, // projectile speed
  spinTime: 1.25, // seconds a kart spins after being hit
  wallSlow: 0.55, // speed kept after hitting the wall
  kartRadius: 26, // collision circle radius
};

// Race setup.
export const RACE = {
  laps: 3,
  gridRows: 4,
  gridCols: 2,
  gridRowGap: 78, // distance between grid rows, behind the line
  gridColGap: 96, // lateral distance between the two columns
  countdownSeconds: 3.2, // 3-2-1-GO
};

// Screen-space buttons (canvas is 1280x720).
export const UI = {
  startButton: { x: 490, y: 520, w: 300, h: 72 },
  againButton: { x: 490, y: 610, w: 300, h: 64 },
};

// A tiny deterministic random generator (mulberry32) so screenshot poses and
// decoration placement are exactly repeatable from a seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
