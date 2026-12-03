// rivals.js — the AI driver. Every rival (and the demo driver) steers toward
// the racing line, brakes for the corner ahead, and gets a rubber-band speed
// adjustment so the field stays close for a whole race instead of spreading
// out. Corners reward braking early: the AI scans ~260 units ahead and slows
// to the corner's safe speed before it arrives.

import { PHYS, kmhToSpeed } from './config.js';
import { racingLinePoint, cornerAhead, cornerSpeed, updateProgress, nearestSample } from './track.js';
import { lateralAccel } from './car.js';

// One AI decision: returns { steer, gas, brake, drift } for this car.
export function aiControl(car, track, env, reference) {
  const dt = env.dt;
  // Keep the car's track position fresh (also feeds lap counting).
  updateProgress(track, car.x, car.y, car);
  const latA = lateralAccel(car, env.weatherGrip, car.upgradeGrip || 0);

  // Aim at the racing line a little ahead of the car.
  const ahead = 10 + Math.round(Math.abs(car.speed) * 0.55);
  const target = racingLinePoint(track, car.idx, ahead);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // How fast may we go? The corner ahead is the limit; the straight is not.
  // Stragglers hurry to the line once the winner is home (env.finishing):
  // the boost is applied here, before the corner clamp, so corners still
  // govern the speed and a hurried car cannot outrun its own braking.
  const corner = cornerAhead(track, car.idx, PHYS.aiLookAhead, latA);
  let targetSpeed = kmhToSpeed(car.def.topSpeedKmh) * car.skill *
    (env.finishing && !car.finished ? 1.25 : 1);
  if (corner.speed < targetSpeed) {
    // Brake early: allow stopping distance for the corner, plus margin.
    const decel = PHYS.brakeBase * 0.8;
    const need = Math.sqrt(Math.max(0, corner.speed * corner.speed + 2 * decel * Math.max(0, corner.dist - 30)));
    targetSpeed = Math.min(targetSpeed, need);
  }

  // Rubber band: rivals behind the reference (usually the player) go faster,
  // rivals ahead go slower — the pack never strings out.
  if (reference && reference !== car) {
    const gap = reference.lapDist - car.lapDist; // positive = reference ahead
    const band = Math.max(-PHYS.rubberBand, Math.min(PHYS.rubberBand, gap * 0.00012));
    targetSpeed *= 1 + band;
  }

  // Drift through tight corners when the car likes sliding. Once a drift
  // starts it latches for the whole corner (the old per-frame dice roll
  // flickered the drift on and off, so no chain ever built past x1 and the
  // score sat near zero); only the entry is a dice roll. The latch reads
  // the corner ahead OR the one at the car — the local curvature alone is
  // only high at the hairpin apex, so a local-only latch cut every drift
  // short on the approach. A 4 s cap stops one drift running forever.
  const tight = corner.speed < kmhToSpeed(car.def.topSpeedKmh) * 0.62;
  const localTight = cornerSpeed(track, (car.idx + 8) % track.S, latA) <
    kmhToSpeed(car.def.topSpeedKmh) * 0.75;
  const already = car.drifting && (tight || localTight) &&
    Math.abs(car.speed) > 14 && car.driftChain < 4;
  const drift = already || (tight && car.driftStat > 0.6 && Math.abs(car.speed) > 16 &&
    Math.abs(steer) > 0.35 && Math.random() < 0.7);

  const ctl = { steer, gas: 0, brake: 0, drift };
  if (car.speed < targetSpeed) ctl.gas = 1;
  else if (car.speed > targetSpeed * 1.04) ctl.brake = 1;
  else ctl.gas = 0.4;
  // Never brake while already crawling through a hairpin.
  if (Math.abs(car.speed) < 6) { ctl.brake = 0; ctl.gas = 1; }
  return ctl;
}

// Keep rivals from piling into each other: if the car ahead is close and
// slow, ease off the gas a touch. Cheap and stops concertina crashes.
export function avoidTraffic(car, others, ctl) {
  for (const o of others) {
    if (o === car || o.finished) continue;
    const dx = o.x - car.x, dy = o.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 55) {
      const aheadDot = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
      if (aheadDot > 0 && o.speed < car.speed) {
        ctl.gas = Math.min(ctl.gas, 0.35);
        if (d < 34) ctl.steer = ctl.steer + (Math.random() < 0.5 ? 0.3 : -0.3);
      }
    }
  }
  return ctl;
}

// Skill levels for the five rivals: the best rival is near-player pace.
export function rivalSkills() { return [0.97, 0.94, 0.91, 0.88, 0.85]; }
export { nearestSample, cornerSpeed };
