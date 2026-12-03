// track.js — turns a control-point loop into a sampled racing circuit and
// answers the questions every car asks every frame: where am I on the track,
// how far to the next corner, how fast may I go through it, am I off the road?

import { WORLD } from './config.js';

// Closed Catmull-Rom interpolation through points p1..p2, with p0/p3 neighbours.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (
    2 * p1 + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

// Build a sampled track from control points. Returns the centreline samples
// (x, y, angle, curvature, distance-along-track), the total length, the
// start/finish line pose and the world bounds for the camera.
export function buildTrack(points, width) {
  const n = points.length;
  const S = WORLD.SAMPLES;
  const per = S / n;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i];
    const p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    const steps = Math.round(per);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      raw.push([catmullRom(p0[0], p1[0], p2[0], p3[0], t),
                catmullRom(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  // Resample to exactly S points, evenly spaced by arc length.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const samples = [];
  let j = 0;
  for (let i = 0; i < S; i++) {
    const target = (i / S) * total;
    while (j < raw.length - 1 && cum[j + 1] < target) j++;
    const a = raw[j], b = raw[(j + 1) % raw.length];
    const seg = cum[j + 1] - cum[j] || 1;
    const f = Math.min(1, Math.max(0, (target - cum[j]) / seg));
    samples.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, s: target });
  }
  // Tangent angle and signed curvature per sample (from neighbours).
  for (let i = 0; i < S; i++) {
    const p = samples[i], q = samples[(i + 1) % S], r = samples[(i - 1 + S) % S];
    p.angle = Math.atan2(q.y - r.y, q.x - r.x);
    const a1 = Math.atan2(q.y - p.y, q.x - p.x);
    const a0 = Math.atan2(p.y - r.y, p.x - r.x);
    let d = a1 - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    // Curvature ~ turn angle per unit distance (1/units).
    p.curv = d / (total / S);
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of samples) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return {
    samples, total, width, S,
    start: { x: samples[0].x, y: samples[0].y, angle: samples[0].angle },
    bounds: { minX: minX - width, minY: minY - width, maxX: maxX + width, maxY: maxY + width },
    sampleLen: total / S,
  };
}

// Nearest centreline sample to (x, y), searching a window around `hint`.
// Returns { idx, dist } where dist is the lateral distance from the centreline.
export function nearestSample(track, x, y, hint) {
  const S = track.S;
  const W = 24; // search window in samples either side of the hint
  let best = hint, bestD = Infinity;
  for (let k = -W; k <= W; k++) {
    const i = (((hint + k) % S) + S) % S;
    const p = track.samples[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

// Unwrapped progress (world units along the track, grows past the line).
// `state` keeps { idx, lapDist } across frames; delta is clamped so a
// corner-cut or teleport can never bank a lap or inflate progress.
export function updateProgress(track, x, y, state) {
  const { idx, dist } = nearestSample(track, x, y, state.idx);
  let d = idx - state.idx;
  if (d > track.S / 2) d -= track.S;
  if (d < -track.S / 2) d += track.S;
  // At most ~6 samples per frame at 60 Hz: no jump-cut can fake progress.
  d = Math.max(-6, Math.min(6, d));
  state.idx = (((state.idx + d) % track.S) + track.S) % track.S;
  state.lapDist += d * track.sampleLen;
  state.offTrack = dist > track.width / 2 + 8;
  state.lateral = signedLateral(track, x, y, state.idx);
  return state;
}

// Signed lateral offset from the centreline (positive = left of travel).
function signedLateral(track, x, y, idx) {
  const p = track.samples[idx];
  const dx = x - p.x, dy = y - p.y;
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  return dx * nx + dy * ny;
}

// The racing line: the centreline eased toward the inside of corners, so the
// AI (and the demo driver) brake late, cut the apex and look like racers.
export function racingLinePoint(track, idx, ahead) {
  const i = (((idx + ahead) % track.S) + track.S) % track.S;
  const p = track.samples[i];
  // Look at curvature a little further on to anticipate the corner.
  const j = (((idx + ahead + 12) % track.S) + track.S) % track.S;
  const curv = track.samples[j].curv;
  const offset = Math.max(-1, Math.min(1, curv * 900)) * track.width * 0.28;
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  return { x: p.x + nx * offset, y: p.y + ny * offset, angle: p.angle, curv };
}

// Fastest safe speed (world units/s) through the corner at sample `idx`,
// given lateral grip: v = sqrt(a_lat / |curvature|). Straight = unlimited.
export function cornerSpeed(track, idx, latAccel) {
  const c = Math.abs(track.samples[idx].curv);
  if (c < 0.00012) return Infinity;
  return Math.sqrt(latAccel / c);
}

// Scan ahead from idx for the tightest corner within `range` units and return
// the speed it allows plus how far away it is. The AI and the BRAKE! warning
// both use this: corners reward braking early.
export function cornerAhead(track, idx, range, latAccel) {
  const steps = Math.ceil(range / track.sampleLen);
  let bestV = Infinity, bestD = range;
  for (let k = 8; k <= steps; k += 4) {
    const i = (idx + k) % track.S;
    const v = cornerSpeed(track, i, latAccel);
    if (v < bestV) { bestV = v; bestD = k * track.sampleLen; }
  }
  return { speed: bestV, dist: bestD };
}
