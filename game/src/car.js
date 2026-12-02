// Ember Ridge Rush — car physics: one car, player or rival. Arcade handling with
// a real drift model, off-track slowdown and car-to-car bumps.

import { PHYSICS, TRACK } from './config.js';
import { nearestSample, sampleDelta, CHECKPOINTS, SAMPLE_COUNT } from './track.js';

// Create a car on the grid. `sample` is the centreline index, `lateral` the
// sideways offset from the centreline, `spec` the car spec (top speed etc).
export function makeCar({ x, y, angle, spec, color, dark, name, isPlayer = false }) {
  return {
    name,
    spec,
    color,
    dark,
    isPlayer,
    x,
    y,
    angle,
    speed: 0, // forward speed along the heading, units/second
    vx: 0, // world velocity x (differs from heading while drifting)
    vy: 0, // world velocity y
    drifting: false,
    offTrack: false,
    // Race progress: unwrapped distance along the centreline (sample units).
    progress: 0,
    sample: 0,
    lap: 1,
    // Lap bookkeeping in unwrapped progress: the line the current lap started
    // on, and the next checkpoint's progress (checkpoints sit every 1/8 lap).
    lapStartProgress: 0,
    nextCpProgress: SAMPLE_COUNT / CHECKPOINTS.length,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    bestLap: Infinity,
    lastLap: 0,
    wrongWay: false,
    wrongWayTimer: 0,
    skid: 0, // 0..1, how hard the tyres are sliding (for sound + smoke)
  };
}

// Place a car at a grid slot: `back` samples behind the start line, `side`
// units left (-) or right (+) of the centreline.
export function placeOnGrid(car, back, side, centreline) {
  const n = centreline.length;
  const idx = ((SAMPLE_COUNT - back) % SAMPLE_COUNT + SAMPLE_COUNT) % SAMPLE_COUNT;
  const p = centreline[idx];
  const q = centreline[(idx + 1) % n];
  const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
  car.x = p[0] + Math.cos(ang + Math.PI / 2) * side;
  car.y = p[1] + Math.sin(ang + Math.PI / 2) * side;
  car.angle = ang;
  car.sample = idx;
  car.progress = -back;
}

// One physics step. `ctl` is { steer: -1..1, gas: 0..1, brake: 0..1, drift: bool }.
export function driveCar(car, ctl, dt, centreline) {
  const spec = car.spec;
  const prevSample = car.sample;
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.dist > TRACK.roadHalfWidth;

  const grip = (car.offTrack ? PHYSICS.grassGrip : 1) * spec.grip;
  const top = car.offTrack ? spec.topSpeed * PHYSICS.grassTop : spec.topSpeed;
  const accel = car.offTrack ? spec.accel * PHYSICS.grassAccel : spec.accel;

  // Steering: less bite at very low speed, and much less at very high speed.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 120) * (1 - 0.5 * Math.min(1, Math.abs(car.speed) / spec.topSpeed));
  const steer = ctl.steer * PHYSICS.steerRate * speedFactor * (car.speed < 0 ? -1 : 1);
  car.angle += steer * dt * (car.drifting ? 1.25 : 1);

  // Longitudinal: gas, brake, reverse, drag.
  if (ctl.gas > 0 && car.speed < top) car.speed += accel * ctl.gas * dt;
  if (ctl.brake > 0) {
    if (car.speed > 5) car.speed -= PHYSICS.brake * ctl.brake * dt;
    else car.speed -= accel * 0.5 * ctl.brake * dt; // reverse
  }
  if (car.speed < -PHYSICS.reverseTop) car.speed = -PHYSICS.reverseTop;
  car.speed -= car.speed * PHYSICS.drag * dt;
  if (Math.abs(car.speed) < 2 && ctl.gas === 0 && ctl.brake === 0) car.speed = 0;

  // Drift: only on the drift key (Space), at speed. Holding full lock alone
  // must not throw the car sideways, or normal cornering becomes a spin.
  const wantDrift = ctl.drift;
  car.drifting = wantDrift && Math.abs(car.speed) > PHYSICS.driftMinSpeed * 0.6;
  const follow = car.drifting ? PHYSICS.driftGrip * grip : 0.92 * grip;
  car.skid = car.drifting ? Math.min(1, Math.abs(car.speed) / spec.topSpeed + 0.3) : 0;

  // Velocity chases the heading; the gap between them is the slide.
  const hx = Math.cos(car.angle);
  const hy = Math.sin(car.angle);
  const tx = hx * car.speed;
  const ty = hy * car.speed;
  const k = 1 - Math.pow(1 - Math.min(1, follow), dt * 60);
  car.vx += (tx - car.vx) * k;
  car.vy += (ty - car.vy) * k;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  updateProgress(car, prevSample, near.index, dt);
  return near;
}

// Lap + checkpoint bookkeeping from the nearest sample.
function updateProgress(car, prevSample, sampleIndex, dt) {
  let delta = sampleDelta(prevSample, sampleIndex);
  // Clamp the per-frame jump: at top speed the car covers under 1 sample a
  // frame, so a bigger jump means the nearest-sample lookup teleported across
  // the infield (a corner cut). Letting it through would inflate progress and
  // bank laps the car never drove; the car re-earns progress as it rejoins.
  delta = Math.max(-6, Math.min(6, delta));
  car.progress += delta;

  // Checkpoints, in unwrapped progress: the car passes each 1/8-lap mark in
  // turn. A lap is banked only when the car has both travelled a full lap's
  // distance past its lap start AND passed every checkpoint — a proximity
  // window alone can be jumped over when a car cuts a corner, which wedged
  // the old lap count at 1 forever.
  const n = SAMPLE_COUNT;
  const spacing = n / CHECKPOINTS.length;
  while (car.progress >= car.nextCpProgress) car.nextCpProgress += spacing;
  if (car.progress >= car.lapStartProgress + n && car.nextCpProgress >= car.lapStartProgress + n) {
    car.lap += 1;
    car.lapStartProgress += n;
    car.nextCpProgress = car.lapStartProgress + spacing;
  }
  // Wrong-way: progress falling while moving.
  if (delta < -0.5 && Math.abs(car.speed) > 60) {
    car.wrongWayTimer += dt;
  } else {
    car.wrongWayTimer = Math.max(0, car.wrongWayTimer - dt * 2);
  }
  car.wrongWay = car.wrongWayTimer > 0.6;
}

// Simple circle bump between two cars: push apart and trade a little speed.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return false;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const imp = -rel * PHYSICS.collideBounce;
    a.vx -= nx * imp;
    a.vy -= ny * imp;
    b.vx += nx * imp;
    b.vy += ny * imp;
    a.speed *= 0.985;
    b.speed *= 0.985;
  }
  return true;
}
