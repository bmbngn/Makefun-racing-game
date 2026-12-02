// Ember Ridge Rush — configuration: world size, track shape, cars, race rules.
// Every tunable number of the game lives here so the other files stay logic-only.

export const WORLD = { width: 2800, height: 2000 };

// The circuit: control points of the centreline, driven in array order.
// Shape: long main straight, fast right kink, tight hairpin, S-curves, left sweeper.
export const TRACK_POINTS = [
  [420, 1500], [1100, 1500], [1750, 1480], [2250, 1380], [2450, 1120],
  [2400, 780], [2150, 520], [1750, 380], [1450, 420], [1280, 650],
  [1150, 950], [900, 880], [700, 620], [480, 480], [280, 700],
  [300, 1050], [350, 1320],
];

export const TRACK = {
  roadHalfWidth: 78,
  kerbWidth: 14,
  checkpoints: 8, // checkpoints per lap, passed in order before a lap counts
  laps: 3,
  samplesPerSegment: 24, // spline samples between control points
};

// The three cars you can pick. Each plays differently: top speed, punch off the
// line, and grip through corners. Names, colours and silhouettes are original.
export const CARS = [
  {
    id: 'comet',
    name: 'COMET',
    tag: 'Balanced all-rounder',
    color: '#ff5a3c',
    dark: '#b32d16',
    topSpeed: 520,
    accel: 300,
    grip: 1.0,
    nose: 1.0, // body length factor (silhouette)
    spoiler: true,
  },
  {
    id: 'falcon',
    name: 'FALCON',
    tag: 'Top speed monster',
    color: '#2fa8ff',
    dark: '#0f5da8',
    topSpeed: 575,
    accel: 255,
    grip: 0.9,
    nose: 1.15,
    spoiler: true,
  },
  {
    id: 'badger',
    name: 'BADGER',
    tag: 'Cornering grip',
    color: '#3ddc78',
    dark: '#157a3c',
    topSpeed: 485,
    accel: 330,
    grip: 1.2,
    nose: 0.9,
    spoiler: false,
  },
];

// Rival drivers: name, car colour, skill (1.0 = par) and how much they fight.
export const RIVALS = [
  { name: 'NOVA', color: '#ffd23d', dark: '#a87e00', skill: 0.99 },
  { name: 'ORIN', color: '#c86bff', dark: '#6d28a8', skill: 0.96 },
  { name: 'PIP', color: '#ff8fd0', dark: '#a83d7e', skill: 0.93 },
];

export const PHYSICS = {
  brake: 560,
  reverseTop: 140,
  drag: 0.22, // per-second fractional drag at speed
  grassTop: 0.42, // off-track top speed as a fraction of the car's top speed
  grassAccel: 0.55, // off-track acceleration as a fraction
  grassGrip: 0.62,
  steerRate: 2.0, // radians per second at full lock, scaled by speed
  driftGrip: 0.45, // velocity follows heading this much slower while drifting
  driftMinSpeed: 260, // drifting only above this speed
  collideBounce: 0.35,
};

export const RACE = {
  countdownMs: 3000, // 3-2-1-GO
  rubberBand: 0.09, // AI speed swing toward the player's progress
  aiLookahead: 150, // units ahead on the centreline the AI steers at
};

export const COLORS = {
  grassA: '#4d9b4d',
  grassB: '#458f45',
  asphalt: '#3a3f46',
  asphaltEdge: '#2c3036',
  kerbRed: '#e23b3b',
  kerbWhite: '#f2f2f2',
  startLine: '#ffffff',
  tree: '#2c6e31',
  treeDark: '#245c29',
  tire: '#1d1f22',
  sand: '#d9c27a',
};
