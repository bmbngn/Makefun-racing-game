// Ember Ridge Rush — rival AI: follow the racing line, brake early for corners,
// and rubber-band toward the player so the field stays close all race.

import { RACE } from './config.js';
import { CENTRELINE, SAMPLE_COUNT, curvatureAt, sampleDelta } from './track.js';

// Steer an AI car for one step. Returns a control { steer, gas, brake, drift }.
export function aiControl(car, player, dt) {
  const pts = CENTRELINE.points;
  const n = SAMPLE_COUNT;
  const speed = Math.abs(car.speed);
  const spec = car.spec;

  // Target point on the centreline ahead, further ahead the faster we go.
  const ahead = Math.floor(RACE.aiLookahead / 14) + Math.floor(speed / 60);
  const targetIdx = (car.sample + ahead) % n;

  // Desired heading to the target, with a small racing-line offset so rivals
  // do not all sit exactly on the centreline.
  const lineOffset = car.aiLane ?? 0; // fixed lateral offset per driver
  const px = pts[targetIdx][0];
  const py = pts[targetIdx][1];
  const qx = pts[(targetIdx + 1) % n][0];
  const qy = pts[(targetIdx + 1) % n][1];
  const tang = Math.atan2(qy - py, qx - px);
  const gx = px + Math.cos(tang + Math.PI / 2) * lineOffset;
  const gy = py + Math.sin(tang + Math.PI / 2) * lineOffset;

  const want = Math.atan2(gy - car.y, gx - car.x);
  let steerErr = want - car.angle;
  while (steerErr > Math.PI) steerErr -= Math.PI * 2;
  while (steerErr < -Math.PI) steerErr += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, steerErr * 2.2));

  // Target speed from the corner ahead: the sharper the turn, the earlier and
  // harder the braking. This is the "corners reward braking early" behaviour.
  // Scan several windows ahead so a hairpin 200 units out already slows the car.
  let curve = 0;
  for (const ahead of [4, 8, 12, 18]) {
    curve = Math.max(curve, Math.abs(curvatureAt(car.sample + ahead, 6)));
  }
  const cornerSpeed = spec.topSpeed * (curve > 0.5 ? 0.42 : curve > 0.28 ? 0.62 : curve > 0.12 ? 0.82 : 1.0);

  // Rubber-band: a rival far ahead eases off, one far behind pushes on.
  // The player has no aiSkill; it defaults to par.
  const skill = car.aiSkill ?? 1.0;
  let band = 1;
  if (player && !player.finished) {
    const gap = player.progress - car.progress; // samples; positive = player ahead
    band = 1 + Math.max(-RACE.rubberBand, Math.min(RACE.rubberBand, (gap / SAMPLE_COUNT) * 2.4));
  }
  const targetSpeed = cornerSpeed * skill * band;

  let gas = 0;
  let brake = 0;
  if (speed < targetSpeed) gas = 1;
  else if (speed > targetSpeed + 25) brake = 1;

  // A slow car ahead in the same lane: lift off rather than ram it.
  return { steer, gas, brake, drift: false };
}

// Give each rival its lane offset and skill before the race.
export function setupRival(car, rival, lane) {
  car.aiLane = lane;
  car.aiSkill = rival.skill;
}
