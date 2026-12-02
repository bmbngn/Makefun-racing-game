// Ember Ridge Rush — track geometry: spline centreline, nearest-point lookup,
// checkpoints, off-track tests and lap progress. No drawing here.

import { TRACK_POINTS, TRACK } from './config.js';

// Catmull-Rom interpolation of one segment, t in [0, 1).
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

// Sample the closed loop into evenly spaced centreline points.
function buildCentreline() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < TRACK.samplesPerSegment; s++) {
      raw.push(catmullRom(p0, p1, p2, p3, s / TRACK.samplesPerSegment));
    }
  }
  // Resample to even spacing so "distance along track" is uniform.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const step = 14; // units between samples
  const count = Math.floor(total / step);
  const points = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const d = k * step;
    while (j < raw.length - 1 && cum[j + 1] < d) j++;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    const segLen = cum[j + 1] - cum[j] || 1;
    const f = (d - cum[j]) / segLen;
    points.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points, totalLength: count * step, count };
}

export const CENTRELINE = buildCentreline();
export const TRACK_LENGTH = CENTRELINE.totalLength;
export const SAMPLE_COUNT = CENTRELINE.count;

// Curvature ahead of a sample: angle change over a look-ahead window.
// Used by the AI to brake early for corners (and to colour the minimap).
export function curvatureAt(index, ahead = 5) {
  const pts = CENTRELINE.points;
  const n = pts.length;
  const wrap = (i) => ((i % n) + n) % n;
  const a = pts[wrap(index)];
  const b = pts[wrap(index + ahead)];
  const c = pts[wrap(index + ahead * 2)];
  const ang1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const ang2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
  let d = ang2 - ang1;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d; // radians of turn over the window; sign = direction
}

// Nearest centreline sample to (x, y). Searches from a hint index first so it
// stays cheap and stable frame to frame; falls back to a full scan.
export function nearestSample(x, y, hint = 0) {
  const pts = CENTRELINE.points;
  const n = pts.length;
  let best = hint;
  let bestD = Infinity;
  // Local search around the hint covers normal driving; a full scan covers
  // teleports (race start, resets) when the local best is far away.
  for (let k = -40; k <= 40; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (bestD > 400 * 400) {
    for (let i = 0; i < n; i++) {
      const dx = pts[i][0] - x;
      const dy = pts[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function isOffTrack(x, y, hint = 0) {
  return nearestSample(x, y, hint).dist > TRACK.roadHalfWidth;
}

// Checkpoints: sample indices spread evenly around the lap.
export const CHECKPOINTS = Array.from(
  { length: TRACK.checkpoints },
  (_, k) => Math.floor((k * SAMPLE_COUNT) / TRACK.checkpoints),
);

// Signed sample delta from `from` to `to` along the loop, in (-n/2, n/2].
export function sampleDelta(from, to) {
  const n = SAMPLE_COUNT;
  let d = (to - from) % n;
  if (d > n / 2) d -= n;
  if (d <= -n / 2) d += n;
  return d;
}
