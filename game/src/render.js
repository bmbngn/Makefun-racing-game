// Ember Ridge Rush — all canvas drawing: the pre-rendered track layer, cars,
// skid marks, dust, speed lines and the start lights. No game logic here.

import { WORLD, TRACK, COLORS } from './config.js';
import { CENTRELINE, SAMPLE_COUNT, curvatureAt, nearestSample } from './track.js';

// Deterministic pseudo-random: the same trees every run.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roadPoint(i, lateral) {
  const pts = CENTRELINE.points;
  const n = pts.length;
  const p = pts[((i % n) + n) % n];
  const q = pts[(((i + 1) % n) + n) % n];
  const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
  return [p[0] + Math.cos(ang + Math.PI / 2) * lateral, p[1] + Math.sin(ang + Math.PI / 2) * lateral];
}

// --- static track layer -----------------------------------------------------

function drawStaticLayer() {
  const c = document.createElement('canvas');
  c.width = WORLD.width;
  c.height = WORLD.height;
  const g = c.getContext('2d');
  const rnd = mulberry32(20261202);
  const n = SAMPLE_COUNT;
  const hw = TRACK.roadHalfWidth;

  // Grass with mown stripes.
  g.fillStyle = COLORS.grassA;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  g.fillStyle = COLORS.grassB;
  for (let x = 0; x < WORLD.width; x += 160) {
    if ((x / 160) % 2 === 0) g.fillRect(x, 0, 80, WORLD.height);
  }

  // Sand trap outside the hairpin (top right) for looks.
  g.fillStyle = COLORS.sand;
  g.beginPath();
  g.ellipse(2050, 620, 150, 90, 0.5, 0, Math.PI * 2);
  g.fill();

  // Asphalt: a thick polyline through the centreline, then a thinner darker
  // inner line to give the road two tones.
  const trace = (width, style) => {
    g.strokeStyle = style;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    const p0 = CENTRELINE.points[0];
    g.moveTo(p0[0], p0[1]);
    for (let i = 1; i < n; i++) g.lineTo(CENTRELINE.points[i][0], CENTRELINE.points[i][1]);
    g.closePath();
    g.stroke();
  };
  trace(hw * 2 + 16, '#8a2f2f'); // kerb bed
  trace(hw * 2, COLORS.asphalt);
  trace(hw * 2 - 18, COLORS.asphaltEdge);

  // Centre dashed line.
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 4;
  g.setLineDash([26, 30]);
  g.beginPath();
  g.moveTo(CENTRELINE.points[0][0], CENTRELINE.points[0][1]);
  for (let i = 1; i < n; i++) g.lineTo(CENTRELINE.points[i][0], CENTRELINE.points[i][1]);
  g.closePath();
  g.stroke();
  g.setLineDash([]);

  // Red/white kerbs on the outside of corners.
  for (let i = 0; i < n; i += 2) {
    const curve = curvatureAt(i, 4);
    if (Math.abs(curve) < 0.1) continue;
    const side = curve > 0 ? -1 : 1; // outside of the turn
    const a = roadPoint(i, side * (hw - 2));
    const b = roadPoint(i + 2, side * (hw - 2));
    g.strokeStyle = Math.floor(i / 2) % 2 === 0 ? COLORS.kerbRed : COLORS.kerbWhite;
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }

  // Start/finish line: checkered band across the road at sample 0.
  const s0 = roadPoint(0, -hw);
  const s1 = roadPoint(0, hw);
  const squares = 12;
  for (let k = 0; k < squares; k++) {
    const f0 = k / squares;
    const f1 = (k + 1) / squares;
    const x0 = s0[0] + (s1[0] - s0[0]) * f0;
    const y0 = s0[1] + (s1[1] - s0[1]) * f0;
    const x1 = s0[0] + (s1[0] - s0[0]) * f1;
    const y1 = s0[1] + (s1[1] - s0[1]) * f1;
    g.fillStyle = k % 2 === 0 ? '#111111' : '#ffffff';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    const nx = -(y1 - y0);
    const ny = x1 - x0;
    const len = Math.hypot(nx, ny) || 1;
    const w = 16;
    g.lineTo(x1 + (nx / len) * w, y1 + (ny / len) * w);
    g.lineTo(x0 + (nx / len) * w, y0 + (ny / len) * w);
    g.closePath();
    g.fill();
  }

  // Trees and tyre stacks, kept off the road.
  for (let t = 0; t < 90; t++) {
    const x = rnd() * WORLD.width;
    const y = rnd() * WORLD.height;
    if (nearestSample(x, y, 0).dist < hw + 90) continue;
    const r = 16 + rnd() * 22;
    g.fillStyle = COLORS.treeDark;
    g.beginPath();
    g.arc(x + 3, y + 4, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = COLORS.tree;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2);
    g.fill();
  }
  for (let t = 0; t < 14; t++) {
    const x = 120 + rnd() * (WORLD.width - 240);
    const y = 120 + rnd() * (WORLD.height - 240);
    if (nearestSample(x, y, 0).dist < hw + 60) continue;
    g.fillStyle = COLORS.tire;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.arc(x + (k % 2) * 18, y + Math.floor(k / 2) * 18, 11, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#3a3d42';
      g.lineWidth = 3;
      g.stroke();
    }
  }

  // Grandstand block beside the main straight.
  g.fillStyle = '#7a828c';
  g.fillRect(700, 1620, 420, 90);
  g.fillStyle = '#5b636d';
  for (let k = 0; k < 5; k++) g.fillRect(710 + k * 84, 1630, 70, 14);
  g.fillStyle = '#ffd23d';
  g.font = 'bold 26px sans-serif';
  g.textAlign = 'center';
  g.fillText('EMBER RIDGE', 910, 1692);

  return c;
}

let staticLayer = null;
export function getStaticLayer() {
  if (!staticLayer) staticLayer = drawStaticLayer();
  return staticLayer;
}

// --- skid marks + particles -------------------------------------------------

export const skids = []; // {x1,y1,x2,y2,life}
export const puffs = []; // {x,y,vx,vy,life,maxLife,size,color}

export function addSkid(x1, y1, x2, y2) {
  skids.push({ x1, y1, x2, y2, life: 1 });
  if (skids.length > 900) skids.splice(0, skids.length - 900);
}

export function addPuff(x, y, color, n = 1) {
  for (let i = 0; i < n; i++) {
    puffs.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40,
      life: 1,
      maxLife: 0.5 + Math.random() * 0.4,
      size: 5 + Math.random() * 9,
      color,
    });
  }
  if (puffs.length > 300) puffs.splice(0, puffs.length - 300);
}

export function updateEffects(dt) {
  for (let i = skids.length - 1; i >= 0; i--) {
    skids[i].life -= dt * 0.12;
    if (skids[i].life <= 0) skids.splice(i, 1);
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.life -= dt / p.maxLife;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) puffs.splice(i, 1);
  }
}

// --- cars -------------------------------------------------------------------

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function drawCar(g, car, isPlayer, time) {
  const spec = car.spec;
  const len = 46 * spec.nose;
  const wid = 24;
  g.save();
  g.translate(car.x, car.y);
  g.rotate(car.angle);
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(g, -len / 2 + 3, -wid / 2 + 4, len, wid, 8);
  g.fill();
  // Body.
  g.fillStyle = car.color;
  roundRect(g, -len / 2, -wid / 2, len, wid, 8);
  g.fill();
  g.strokeStyle = car.dark;
  g.lineWidth = 2;
  g.stroke();
  // Nose stripe.
  g.fillStyle = car.dark;
  g.fillRect(len / 2 - 8, -wid / 2 + 3, 5, wid - 6);
  // Cabin + windshield.
  g.fillStyle = '#18202c';
  roundRect(g, -len * 0.12, -wid / 2 + 5, len * 0.26, wid - 10, 5);
  g.fill();
  g.fillStyle = 'rgba(160,210,255,0.85)';
  g.fillRect(len * 0.05, -wid / 2 + 7, 5, wid - 14);
  // Spoiler for the cars that have one.
  if (spec.spoiler) {
    g.fillStyle = car.dark;
    g.fillRect(-len / 2 - 3, -wid / 2 - 2, 5, wid + 4);
  }
  // Headlights.
  g.fillStyle = '#fff8c0';
  g.fillRect(len / 2 - 2, -wid / 2 + 3, 3, 5);
  g.fillRect(len / 2 - 2, wid / 2 - 8, 3, 5);
  // Player marker: a bouncing chevron above the car so you always find it.
  if (isPlayer) {
    const bob = Math.sin(time * 5) * 3;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(0, -wid / 2 - 18 + bob);
    g.lineTo(-8, -wid / 2 - 28 + bob);
    g.lineTo(8, -wid / 2 - 28 + bob);
    g.closePath();
    g.fill();
    g.strokeStyle = '#111111';
    g.lineWidth = 1.5;
    g.stroke();
  }
  g.restore();
}

// --- frame ------------------------------------------------------------------

export function drawFrame(g, view, cars, player, time, shake) {
  const { canvasW, canvasH, camX, camY, scale } = view;
  g.clearRect(0, 0, canvasW, canvasH);
  g.save();
  const shx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  const shy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  g.translate(canvasW / 2 + shx, canvasH / 2 + shy);
  g.scale(scale, scale);
  g.translate(-camX, -camY);
  g.drawImage(getStaticLayer(), 0, 0);
  // Skid marks.
  g.lineCap = 'round';
  for (const s of skids) {
    g.strokeStyle = `rgba(20,20,20,${0.5 * s.life})`;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(s.x1, s.y1);
    g.lineTo(s.x2, s.y2);
    g.stroke();
  }
  // Dust puffs.
  for (const p of puffs) {
    g.fillStyle = p.color;
    g.globalAlpha = 0.55 * p.life;
    g.beginPath();
    g.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  for (const car of cars) drawCar(g, car, car === player, time);
  g.restore();

  // Speed lines at high speed: streaks from the screen edges.
  const speedRatio = Math.min(1, Math.abs(player.speed) / player.spec.topSpeed);
  if (speedRatio > 0.75) {
    const n = Math.floor((speedRatio - 0.75) * 40);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const edge = i % 4;
      const t = Math.random();
      let x0;
      let y0;
      let x1;
      let y1;
      const len = 40 + Math.random() * 70;
      if (edge === 0) {
        x0 = t * canvasW;
        y0 = -10;
        x1 = x0;
        y1 = len;
      } else if (edge === 1) {
        x0 = t * canvasW;
        y0 = canvasH + 10;
        x1 = x0;
        y1 = canvasH - len;
      } else if (edge === 2) {
        x0 = -10;
        y0 = t * canvasH;
        x1 = len;
        y1 = y0;
      } else {
        x0 = canvasW + 10;
        y0 = t * canvasH;
        x1 = canvasW - len;
        y1 = y0;
      }
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
  }
}
