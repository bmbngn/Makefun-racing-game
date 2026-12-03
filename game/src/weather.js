// weather.js — weather states and what they do to a race.
// CLEAR is dry and fast. RAIN cuts grip ~18% so braking distances grow and
// corners must be taken slower. FOG barely cuts grip but hides the track
// ahead, so the driver has to trust the racing line. All three are drawn:
// rain streaks, fog banks, and a visibility vignette that closes in.

import { WEATHERS } from './config.js';

export function weatherById(id) {
  return WEATHERS.find((w) => w.id === id) || WEATHERS[0];
}

export function randomWeather() {
  const r = Math.random();
  return r < 0.55 ? WEATHERS[0] : r < 0.8 ? WEATHERS[1] : WEATHERS[2];
}

// Rain streaks: screen-space drops that fall diagonally. Kept in a small
// pool and recycled so there is no allocation per frame.
export function makeRain(count = 90) {
  const drops = [];
  for (let i = 0; i < count; i++) {
    drops.push({ x: Math.random(), y: Math.random(), len: 14 + Math.random() * 18, sp: 0.9 + Math.random() * 0.7 });
  }
  return drops;
}

export function stepRain(drops, dt, w, h) {
  for (const d of drops) {
    d.y += d.sp * dt * 1.4;
    d.x += dt * 0.12;
    if (d.y > 1.05) { d.y = -0.05; d.x = Math.random(); }
    if (d.x > 1.05) d.x = -0.05;
  }
  void w; void h;
}

// Fog banks drift slowly across the world; the renderer draws them as soft
// grey blobs plus a dark vignette whose radius follows weather.vis.
export function makeFog(count = 14, bounds) {
  const banks = [];
  for (let i = 0; i < count; i++) {
    banks.push({
      x: bounds.minX + Math.random() * (bounds.maxX - bounds.minX),
      y: bounds.minY + Math.random() * (bounds.maxY - bounds.minY),
      r: 120 + Math.random() * 160, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6,
    });
  }
  return banks;
}

export function stepFog(banks, dt, bounds) {
  for (const b of banks) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < bounds.minX) b.x = bounds.maxX;
    if (b.x > bounds.maxX) b.x = bounds.minX;
    if (b.y < bounds.minY) b.y = bounds.maxY;
    if (b.y > bounds.maxY) b.y = bounds.minY;
  }
}
