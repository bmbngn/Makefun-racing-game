// car.js — one car's physics. The same step runs the player, the AI rivals
// and the demo driver: throttle, brake, steering with a high-speed taper,
// drift on Space (rear slip, skid marks, smoke, score), off-track slowdown
// and a hard speed cap from drag. No rendering here, only motion + events.

import { PHYS, kmhToSpeed, speedToKmh } from './config.js';

// Build a car state from a car definition, a start pose and a skill level.
// skill scales the car's top speed a touch (rubber band lives in rivals.js).
export function makeCar(def, x, y, angle, skill = 1.0) {
  const top = kmhToSpeed(def.topSpeedKmh) * skill;
  return {
    def, name: def.name, skill,
    x, y, angle, speed: 0,
    topSpeed: top, accel: PHYS.accelBase * (0.55 + 0.45 * def.accel),
    grip: def.grip, driftStat: def.drift,
    steering: 0, throttle: 0, brake: 0, drifting: false,
    driftAngle: 0, driftScore: 0, driftChain: 0, driftMult: 1,
    lap: 1, lapDist: 0, idx: 0, offTrack: false, lateral: 0,
    finished: false, finishTime: 0, bestLap: Infinity, lapStart: 0,
    lapTimes: [], checkpoints: 0, // 1/8-lap checkpoints passed this lap
    skid: 0, // frames of skid left (for smoke + marks)
    bump: 0, // screen-shake impulse
    raceTime: 0,
  };
}

// Lateral grip in world units/s^2: how hard the car can turn without sliding.
export function lateralAccel(car, weatherGrip, upgradeGrip = 0) {
  return (26 + 34 * car.grip) * weatherGrip * (1 + 0.06 * upgradeGrip);
}

// One fixed physics step. `ctl` is { steer: -1..1, gas: 0..1, brake: 0..1,
// drift: bool }. `env` is { track, weatherGrip, dt, emit } where emit(type,
// x, y, angle) records skid marks / smoke for the renderer.
export function stepCar(car, ctl, env) {
  const dt = env.dt;
  const top = car.topSpeed * (car.upgradeTop ? 1 + 0.04 * car.upgradeTop : 1);
  const accel = car.accel * (car.upgradeAccel ? 1 + 0.08 * car.upgradeAccel : 1);

  // --- longitudinal ---
  if (ctl.gas > 0) car.speed += accel * ctl.gas * dt * (1 - Math.max(0, car.speed / top) * 0.55);
  if (ctl.brake > 0) car.speed -= PHYS.brakeBase * ctl.brake * dt;
  // Drag grows with speed; off-track adds a lot more drag and a hard cap.
  const drag = PHYS.dragBase * (car.speed / top);
  car.speed -= drag * car.speed * dt * (car.offTrack ? PHYS.offTrackDrag : 1);
  if (car.offTrack) {
    const cap = top * PHYS.offTrackCap;
    if (car.speed > cap) car.speed = Math.max(cap, car.speed - 60 * dt);
  }
  if (car.speed < 0) car.speed = Math.max(-8, car.speed); // small reverse
  if (car.speed < 0.2 && ctl.gas <= 0 && ctl.brake <= 0) car.speed = 0;

  // --- steering: full lock at low speed, tapered hard at speed ---
  const speedFrac = Math.min(1, Math.abs(car.speed) / top);
  const steerMax = PHYS.steerRate * (1 - 0.62 * speedFrac);
  // Entry needs real steering lock; once sliding, the drift holds while the
  // driver keeps asking for it — mid-drift the steering demand eases off as
  // the car rotates, and a steer floor cut every drift short at ~0.5 s.
  const wantDrift = ctl.drift && Math.abs(car.speed) > 14 &&
    (car.drifting || Math.abs(ctl.steer) > 0.25);
  car.drifting = wantDrift;
  const steerGain = wantDrift ? steerMax * PHYS.driftSteerBoost : steerMax;
  car.steering += (ctl.steer * steerGain - car.steering) * Math.min(1, dt * 10);
  const dir = car.speed >= 0 ? 1 : -1;
  car.angle += car.steering * dt * dir * (wantDrift ? 1.15 : 1);

  // --- drift slip: the rear steps out, the car slides sideways ---
  if (wantDrift) {
    car.driftAngle += (ctl.steer * 0.9 - car.driftAngle) * Math.min(1, dt * 6);
    car.driftChain += dt;
    car.driftMult = 1 + Math.min(4, Math.floor(car.driftChain / 1.5));
    const gained = PHYS.driftScoreRate * car.driftMult * dt * Math.abs(car.driftAngle);
    car.driftScore += gained;
    car.skid = 3;
    if (env.emit) {
      env.emit('skid', car.x, car.y, car.angle, car);
      if (Math.random() < 0.85) env.emit('smoke', car.x, car.y, car.angle, car);
    }
  } else {
    if (car.driftChain > 0.4 && car.driftScore > 0) car.driftChain = 0; // chain ends
    car.driftAngle *= Math.max(0, 1 - dt * 5);
    car.driftMult = 1;
  }

  // --- move: forward velocity plus a sideways drift slide ---
  const vx = Math.cos(car.angle) * car.speed;
  const vy = Math.sin(car.angle) * car.speed;
  let sx = 0, sy = 0;
  if (wantDrift) {
    const slip = car.speed * 0.55 * car.driftAngle;
    sx = -Math.sin(car.angle) * slip;
    sy = Math.cos(car.angle) * slip;
  }
  car.x += (vx + sx) * dt;
  car.y += (vy + sy) * dt;

  // Off-track rumble: shake + a puff of dust at the wheels.
  if (car.offTrack && Math.abs(car.speed) > 10) {
    car.bump = Math.max(car.bump, 0.35);
    if (Math.random() < 0.25 && env.emit) env.emit('dust', car.x, car.y, car.angle, car);
  }
  car.bump = Math.max(0, car.bump - dt * 2.2);
  return car;
}

// Place cars on the grid behind the start line, staggered two abreast.
export function placeOnGrid(track, cars) {
  const S = track.S;
  cars.forEach((car, i) => {
    const row = Math.floor(i / 2);          // 0 = front row
    const side = i % 2 === 0 ? -1 : 1;      // left / right of centreline
    // Rows are one car length apart (~17 samples at ~3.3 units each): the
    // old 5-sample rows stacked the cars on top of each other, so the pack
    // read as 2–3 cars. The whole grid now spans ~110 units and fits the
    // opening camera view with every car visible.
    const back = 6 + row * 17;              // samples behind the line
    const idx = (((-back) % S) + S) % S;
    const p = track.samples[idx];
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    const lat = side * track.width * 0.22;
    car.x = p.x + nx * lat;
    car.y = p.y + ny * lat;
    car.angle = p.angle;
    car.idx = idx;
    car.lapDist = -back * track.sampleLen;
    car.speed = 0;
  });
}

// Speed readout helpers.
export function kmh(car) { return Math.round(Math.abs(speedToKmh(car.speed))); }
