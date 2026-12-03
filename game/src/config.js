// config.js — every tunable number and every named thing in EMBER RIDGE RUSH v2.
// Cars, tracks, modes, weather, points and medals live here so the rest of the
// game reads them, never hard-codes them.

export const WORLD = {
  // Track sample count for the closed-loop spline (shared by all tracks).
  SAMPLES: 720,
  // Physics step (seconds). The loop runs fixed steps for stable replays.
  DT: 1 / 60,
  // Display scale: 1 world unit per second of speed reads as this many km/h.
  KMH_PER_UNIT: 3.9,
};

// ---- Cars: six pickable cars. Stats are 0..1 except topSpeedKmh. -------------
// silhouette: body length/width in world units, nose taper (0..1, 1 = pointy),
// spoiler: 0 none, 1 small lip, 2 full wing. The renderer draws each one
// differently so cars are told apart by shape, not just colour.
export const CARS = [
  {
    id: 'comet', name: 'COMET', tag: 'Balanced', color: '#ff5a3c', accent: '#ffd23c',
    topSpeedKmh: 196, accel: 0.72, grip: 0.72, drift: 0.55,
    len: 46, wid: 22, nose: 0.45, spoiler: 1, locked: false,
    blurb: 'Does everything well. The safe pick for any track.',
  },
  {
    id: 'falcon', name: 'FALCON', tag: 'Top speed', color: '#2f7bff', accent: '#9fd0ff',
    topSpeedKmh: 214, accel: 0.58, grip: 0.62, drift: 0.45,
    len: 52, wid: 20, nose: 0.85, spoiler: 2, locked: false,
    blurb: 'Fastest on the straights. Brake early — it hates corners.',
  },
  {
    id: 'badger', name: 'BADGER', tag: 'Grip', color: '#2fbf5a', accent: '#d8ffd8',
    topSpeedKmh: 182, accel: 0.66, grip: 0.94, drift: 0.40,
    len: 44, wid: 24, nose: 0.25, spoiler: 0, locked: false,
    blurb: 'Sticks to the road like glue. Slow on the straight, fast everywhere else.',
  },
  {
    id: 'dart', name: 'DART', tag: 'Acceleration', color: '#ffcf2e', accent: '#7a4d00',
    topSpeedKmh: 188, accel: 0.96, grip: 0.66, drift: 0.50,
    len: 42, wid: 21, nose: 0.65, spoiler: 1, locked: false,
    blurb: 'Explodes out of every corner. Wins the race to the next braking zone.',
  },
  {
    id: 'ember', name: 'EMBER', tag: 'Drift', color: '#ff8a1e', accent: '#3c1a00',
    topSpeedKmh: 192, accel: 0.70, grip: 0.52, drift: 0.97,
    len: 48, wid: 22, nose: 0.55, spoiler: 2, locked: false,
    blurb: 'Built to slide. Hold Space through a corner and paint the road.',
  },
  {
    id: 'wraith', name: 'WRAITH', tag: 'Wildcard', color: '#b06bff', accent: '#e8d8ff',
    topSpeedKmh: 222, accel: 0.80, grip: 0.44, drift: 0.80,
    len: 54, wid: 19, nose: 0.95, spoiler: 2, locked: true, unlockGolds: 3,
    blurb: 'A ghost with a rocket. Fastest car in the game — if you can hold it.',
  },
];

// Rivals that fill the grid when the player picks one car. Names are original.
export const RIVAL_NAMES = ['NOVA', 'PIP', 'ORIN', 'VEX', 'JUNO'];

// ---- Tracks ---------------------------------------------------------------
export const TRACKS = [
  {
    id: 'ridge', name: 'EMBER RIDGE', tag: 'Fast ridge circuit',
    laps: 3, width: 82, par: 42.0, // par: gold-medal lap time (s) in Time Trial
    blurb: 'Long straight, fast kink, tight hairpin, S-curves, left sweeper.',
    ground: '#3f7a34', groundDark: '#356b2c', kerbA: '#e8e8e8', kerbB: '#d23c2e',
  },
  {
    id: 'harbour', name: 'HARBOUR LIGHTS', tag: 'Tight street circuit',
    laps: 3, width: 70, par: 46.0,
    blurb: 'Ninety-degree street corners, a chicane, walls close on both sides.',
    ground: '#5a5f6b', groundDark: '#4a4f5a', kerbA: '#ffd23c', kerbB: '#222831',
  },
  {
    id: 'switchback', name: 'SWITCHBACK PASS', tag: 'Mountain switchbacks',
    laps: 3, width: 74, par: 48.0,
    blurb: 'Hairpin after hairpin down the mountain. Brake early or meet the rock.',
    ground: '#6b6a55', groundDark: '#5b5a48', kerbA: '#f2f2f2', kerbB: '#2e6b8a',
  },
];

// ---- Modes ----------------------------------------------------------------
export const MODES = [
  {
    id: 'champ', name: 'CHAMPIONSHIP', tag: '3 races, points, podium',
    blurb: 'Race all three tracks. Points 10-8-6-4-2-1. Best total takes the cup.',
  },
  {
    id: 'trial', name: 'TIME TRIAL', tag: 'Solo, best lap vs par',
    blurb: 'Just you and the clock. Beat the par lap for gold.',
  },
  {
    id: 'drift', name: 'DRIFT CHALLENGE', tag: 'Score by sliding',
    blurb: 'Three laps. Every sideways metre scores. Chain drifts for a multiplier.',
  },
];

// Points for finishing positions in Championship (index = position - 1).
export const CHAMP_POINTS = [10, 8, 6, 4, 2, 1];

// ---- Weather ---------------------------------------------------------------
export const WEATHERS = [
  { id: 'clear', name: 'CLEAR', grip: 1.0, vis: 1.0, blurb: 'Dry asphalt, full grip.' },
  { id: 'rain', name: 'RAIN', grip: 0.82, vis: 0.9, blurb: 'Wet road — grip down, braking longer.' },
  { id: 'fog', name: 'FOG', grip: 0.95, vis: 0.55, blurb: 'Thick fog — you can barely see the next corner.' },
];

// ---- Medals & upgrades ------------------------------------------------------
export const MEDAL = { GOLD: 'gold', SILVER: 'silver', BRONZE: 'bronze', NONE: 'none' };
export const UPGRADES = [
  { id: 'engine', name: 'ENGINE', desc: '+4 km/h top speed per level', cost: 2, max: 3 },
  { id: 'grip', name: 'GRIP', desc: '+6% cornering grip per level', cost: 2, max: 3 },
  { id: 'tyres', name: 'TYRES', desc: '+8% acceleration per level', cost: 2, max: 3 },
];

// Drift Challenge medal thresholds (total score over the race). Calibrated
// 2026-12-03 from a measured demo run: the EMBER demo driver scores ~2000
// over 3 switchback laps with the latched drift AI, so bronze sits just
// under that, silver needs a good human run, gold a great one. (The old
// 9000/6000/3500 was never measured — the pre-fix demo scored ~270/race.)
export const DRIFT_MEDALS = { gold: 5000, silver: 3000, bronze: 1500 };

// ---- Physics tuning ---------------------------------------------------------
export const PHYS = {
  accelBase: 26,        // world units/s^2 at full throttle, scaled by car.accel
  brakeBase: 46,        // braking deceleration
  dragBase: 0.24,       // quadratic-ish drag coefficient (scaled by top speed)
  offTrackCap: 0.42,    // off-track speed cap as a fraction of top speed
  offTrackDrag: 1.6,    // extra drag multiplier off the asphalt
  steerRate: 2.05,      // rad/s at low speed, tapered with speed
  driftSteerBoost: 1.45,
  driftGrip: 0.38,      // lateral grip retained while drifting
  driftScoreRate: 50,   // points per second of drift, x multiplier
  rubberBand: 0.09,     // AI speed swing (+/-) to keep the field close
  aiLookAhead: 260,     // units ahead the AI scans for corners
  aiSkillSpread: [0.97, 0.94, 0.91, 0.88, 0.85], // rival skill, best first
};

export function kmhToSpeed(kmh) { return kmh / WORLD.KMH_PER_UNIT; }
export function speedToKmh(v) { return v * WORLD.KMH_PER_UNIT; }
