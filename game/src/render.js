// render.js — everything the eye sees. Canvas 2D, no images: the track, the
// cars (each silhouette drawn from its own shape), skid marks, smoke, speed
// lines, rain and fog, the minimap, the HUD and every menu screen. The HUD
// stays off the road: lap and position top-left, minimap top-right, speed
// bottom-right, progress bottom-centre.

import { speedToKmh } from './config.js';
import { MEDAL_COLOR, MEDAL_LABEL } from './modes.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const r = { canvas, ctx, w: 1280, h: 720, dpr: 1 };
  r.resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 1280, h = canvas.clientHeight || 720;
    r.dpr = dpr; r.w = w; r.h = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  r.resize();
  window.addEventListener('resize', r.resize);
  return r;
}

// ---- shared bits ------------------------------------------------------------
function roundRect(ctx, x, y, w, h, rad) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawButton(ctx, rect, label, opts = {}) {
  const hover = opts.hover || false;
  ctx.fillStyle = opts.accent ? '#ffd23c' : hover ? '#3a4152' : '#232936';
  ctx.strokeStyle = opts.accent ? '#8a6d00' : '#4a5266';
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = opts.accent ? '#1a1400' : '#f2f4f8';
  ctx.font = `bold ${opts.size || 17}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  if (opts.sub) {
    ctx.fillStyle = '#9aa3b2';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(opts.sub, rect.x + rect.w / 2, rect.y + rect.h - 12);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16, 20, 28, 0.92)';
  ctx.strokeStyle = '#3a4152'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

function title(ctx, text, y, size = 44, color = '#ffd23c') {
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, ctx.canvas.width / (window.devicePixelRatio || 1) / 2, y);
}

// ---- world ------------------------------------------------------------------
// Camera: follow the player, zoom out a little with speed, never show past
// the world edge, shake on bumps.
export function cameraFor(r, game) {
  const p = game.player;
  const speedFrac = Math.min(1, Math.abs(p.speed) / Math.max(1, p.topSpeed));
  const scale = Math.min(r.w / 560, r.h / 530) * (1 - 0.14 * speedFrac);
  const b = game.track.bounds;
  const vw = r.w / scale, vh = r.h / scale;
  let cx = p.x, cy = p.y;
  const shake = p.bump * 7;
  if (shake > 0.2) { cx += (Math.random() - 0.5) * shake; cy += (Math.random() - 0.5) * shake; }
  cx = Math.max(b.minX + vw / 2, Math.min(b.maxX - vw / 2, cx));
  cy = Math.max(b.minY + vh / 2, Math.min(b.maxY - vh / 2, cy));
  // If the world is smaller than the view, centre it instead of clamping.
  if (b.maxX - b.minX < vw) cx = (b.minX + b.maxX) / 2;
  if (b.maxY - b.minY < vh) cy = (b.minY + b.maxY) / 2;
  return { x: cx, y: cy, scale, vw, vh };
}

function trackPath(ctx, track) {
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}

export function drawWorld(r, game) {
  const { ctx } = r;
  const { track, trackDef } = game;
  const cam = cameraFor(r, game);
  ctx.save();
  ctx.clearRect(0, 0, r.w, r.h);
  // Ground.
  ctx.fillStyle = trackDef.ground;
  ctx.fillRect(0, 0, r.w, r.h);
  ctx.translate(r.w / 2 - cam.x * cam.scale, r.h / 2 - cam.y * cam.scale);
  ctx.scale(cam.scale, cam.scale);
  // Ground texture: darker patches precomputed on the track object.
  ctx.fillStyle = trackDef.groundDark;
  for (const patch of game.groundPatches) {
    ctx.beginPath(); ctx.arc(patch.x, patch.y, patch.r, 0, Math.PI * 2); ctx.fill();
  }
  // Decorations (trees, stands, rocks, cranes, lamps).
  for (const d of game.decor) drawDecor(ctx, d);
  // Asphalt: wide dark stroke, then the road surface, then edge lines.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = '#1c1f26'; ctx.lineWidth = track.width + 16; ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#3c414d'; ctx.lineWidth = track.width; ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#565d6b'; ctx.lineWidth = track.width - 14; ctx.stroke();
  // Centre dashes: brighter under fog, so the road keeps its contrast
  // when the visibility vignette closes in.
  ctx.setLineDash([26, 34]);
  trackPath(ctx, track);
  ctx.strokeStyle = `rgba(240, 240, 220, ${game.weather.id === 'fog' ? 0.6 : 0.35})`; ctx.lineWidth = 3; ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs on the tight corners: alternating blocks along both edges.
  drawKerbs(ctx, track, trackDef);
  // Start/finish: chequered band across the road at sample 0.
  drawStartLine(ctx, track);
  // Skid marks (fading dark arcs where cars slid): thick and dark enough
  // to read in a still, and slow-fading so a drift arc survives the lap.
  for (const m of game.skidMarks) {
    ctx.strokeStyle = `rgba(20, 20, 24, ${0.65 * m.life})`;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(m.x1, m.y1); ctx.lineTo(m.x2, m.y2); ctx.stroke();
  }
  // Smoke / dust particles.
  for (const p of game.particles) {
    ctx.fillStyle = p.color.replace('A', String(0.45 * p.life));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.6 - 0.6 * p.life), 0, Math.PI * 2); ctx.fill();
  }
  // Cars, player last so it draws on top.
  const order = [...game.cars].sort((a, b) => (a === game.player ? 1 : b === game.player ? -1 : 0));
  for (const car of order) drawCar(ctx, car, car === game.player);
  ctx.restore();
  return cam;
}

function drawDecor(ctx, d) {
  const [x, y, kind] = d;
  if (kind === 'tree') {
    ctx.fillStyle = '#2c5a24';
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f8a30';
    ctx.beginPath(); ctx.arc(x - 6, y - 6, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8a8d94';
    ctx.beginPath();
    ctx.moveTo(x - 22, y + 12); ctx.lineTo(x - 8, y - 18); ctx.lineTo(x + 16, y - 12); ctx.lineTo(x + 24, y + 12);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'stand') {
    ctx.fillStyle = '#7a3b2e';
    ctx.fillRect(x - 70, y - 26, 140, 52);
    ctx.fillStyle = '#e8e0d0';
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = ['#ffd23c', '#2f7bff', '#ff5a3c', '#f2f4f8'][i % 4];
      ctx.fillRect(x - 62 + (i % 8) * 16, y - 20 + Math.floor(i / 8) * 14, 8, 8);
    }
  } else if (kind === 'crane') {
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y - 70); ctx.lineTo(x + 60, y - 70); ctx.stroke();
    ctx.strokeStyle = '#8a6d00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 60, y - 70); ctx.lineTo(x + 48, y - 30); ctx.stroke();
  } else if (kind === 'lamp') {
    ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 40); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(x, y - 44, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawKerbs(ctx, track, def) {
  const S = track.S;
  for (let i = 0; i < S; i += 2) {
    const c = Math.abs(track.samples[i].curv);
    if (c < 0.0011) continue; // only on real corners
    const p = track.samples[i];
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    const w2 = track.width / 2;
    const on = (Math.floor(i / 2) % 2) === 0;
    ctx.fillStyle = on ? def.kerbA : def.kerbB;
    for (const s of [-1, 1]) {
      const ex = p.x + nx * s * (w2 - 4), ey = p.y + ny * s * (w2 - 4);
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(p.angle);
      ctx.fillRect(-track.sampleLen, -5, track.sampleLen * 2, 10);
      ctx.restore();
    }
  }
}

function drawStartLine(ctx, track) {
  const p = track.samples[0];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  const w2 = track.width / 2;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const cell = 9, rows = 2;
  for (let rI = 0; rI < rows; rI++) {
    for (let cI = 0; cI < Math.floor(track.width / cell); cI++) {
      ctx.fillStyle = (rI + cI) % 2 === 0 ? '#f2f4f8' : '#14161c';
      ctx.fillRect(-w2 + cI * cell, -7 + rI * 7, cell, 7);
    }
  }
  ctx.restore();
}

// One car, drawn from its silhouette: length, width, nose taper, spoiler.
// Colour + shape together tell the cars apart at a glance.
export function drawCar(ctx, car, isPlayer) {
  const d = car.def;
  const L = d.len, W = d.wid;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath(); ctx.ellipse(3, 5, L / 2 + 2, W / 2 + 2, 0, 0, Math.PI * 2); ctx.fill();
  // Wheels.
  ctx.fillStyle = '#14161c';
  const wy = W / 2 - 1;
  ctx.fillRect(-L * 0.32, -wy - 4, 12, 7); ctx.fillRect(-L * 0.32, wy - 3, 12, 7);
  ctx.fillRect(L * 0.28, -wy - 4, 12, 7); ctx.fillRect(L * 0.28, wy - 3, 12, 7);
  // Body: nose taper makes each car a different shape.
  const nose = d.nose; // 0 blunt, 1 pointy
  const nw = W / 2 * (1 - 0.45 * nose);
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(-L / 2, -W / 2);
  ctx.lineTo(L * 0.18, -W / 2);
  ctx.lineTo(L / 2, -nw);
  ctx.lineTo(L / 2, nw);
  ctx.lineTo(L * 0.18, W / 2);
  ctx.lineTo(-L / 2, W / 2);
  ctx.closePath(); ctx.fill();
  // Nose stripe + cockpit.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-L * 0.05, -3, L * 0.42, 6);
  ctx.fillStyle = '#10141c';
  ctx.beginPath(); ctx.ellipse(-L * 0.08, 0, L * 0.16, W * 0.30, 0, 0, Math.PI * 2); ctx.fill();
  // Spoiler.
  if (d.spoiler === 1) {
    ctx.fillStyle = d.accent;
    ctx.fillRect(-L / 2 - 2, -W / 2 + 2, 6, W - 4);
  } else if (d.spoiler === 2) {
    ctx.fillStyle = '#14161c';
    ctx.fillRect(-L / 2 - 6, -W / 2 - 2, 7, W + 4);
    ctx.fillStyle = d.accent;
    ctx.fillRect(-L / 2 - 6, -W / 2 - 2, 7, 4);
    ctx.fillRect(-L / 2 - 6, W / 2 - 2, 7, 4);
  }
  // Player marker: a white ring + arrow so YOUR car is obvious in the pack.
  if (isPlayer) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, L / 2 + 7, W / 2 + 7, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// ---- HUD --------------------------------------------------------------------
export function drawHUD(r, game) {
  const { ctx } = r;
  const p = game.player;
  const totalLaps = game.plan.laps;
  // Touch players get on-screen buttons along the bottom edge, so the
  // bottom HUD boxes ride higher instead of colliding with them (the DRIFT
  // button reaches up to 154 px from the bottom, so the lift is 150).
  const lift = game.touchUI ? 150 : 0;
  ctx.textBaseline = 'middle';
  // Top-left: lap, position, race time.
  ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
  roundRect(ctx, 12, 12, 196, 86, 10); ctx.fill();
  ctx.fillStyle = '#ffd23c'; ctx.font = '900 26px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(p.lap, totalLaps)}/${totalLaps}`, 26, 34);
  ctx.fillStyle = '#f2f4f8'; ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`POS ${game.position}/${game.cars.length}`, 26, 62);
  ctx.fillStyle = '#9aa3b2'; ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(fmtTime(game.raceTime), 26, 84);
  // Weather badge under the lap box.
  ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
  roundRect(ctx, 12, 106, 196, 30, 8); ctx.fill();
  ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${game.weather.name}  •  ${game.trackDef.name}`, 26, 122);
  // Top-right: minimap.
  drawMinimap(r, game);
  // Bottom-right: speed.
  ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
  roundRect(ctx, r.w - 172, r.h - 92 - lift, 160, 80, 10); ctx.fill();
  ctx.fillStyle = '#f2f4f8'; ctx.font = '900 44px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(Math.abs(speedToKmh(p.speed)))), r.w - 52, r.h - 58 - lift);
  ctx.fillStyle = '#9aa3b2'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('km/h', r.w - 46, r.h - 58 - lift);
  // Speed bar.
  const frac = Math.min(1, Math.abs(p.speed) / Math.max(1, p.topSpeed));
  ctx.fillStyle = '#2a3040';
  roundRect(ctx, r.w - 160, r.h - 26 - lift, 136, 8, 4); ctx.fill();
  ctx.fillStyle = frac > 0.85 ? '#ff5a3c' : '#ffd23c';
  roundRect(ctx, r.w - 160, r.h - 26 - lift, 136 * frac, 8, 4); ctx.fill();
  // Bottom-centre: lap progress strip with a dot per car (desktop only —
  // on a phone it would collide with the touch buttons and drift box).
  if (r.w >= 720) {
    const stripW = Math.min(420, r.w - 420);
    const sx = (r.w - stripW) / 2, sy = r.h - 34;
    ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
    roundRect(ctx, sx - 10, sy - 8, stripW + 20, 24, 8); ctx.fill();
    ctx.fillStyle = '#3a4152';
    ctx.fillRect(sx, sy, stripW, 4);
    ctx.fillStyle = '#ffd23c';
    ctx.fillRect(sx, sy, stripW * Math.min(1, p.lapDist / game.track.total), 4);
    for (const car of game.cars) {
      const f = Math.min(1, Math.max(0, car.lapDist / game.track.total));
      ctx.fillStyle = car === p ? '#ffffff' : car.def.color;
      ctx.beginPath(); ctx.arc(sx + stripW * f, sy + 2, car === p ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Drift score (drift mode) bottom-left. Box is 250 wide: the "DRIFT x3"
  // line is long, and the old 210 px box clipped it on phones.
  if (game.plan.driftMode) {
    ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
    roundRect(ctx, 12, r.h - 92 - lift, 250, 80, 10); ctx.fill();
    ctx.fillStyle = '#ffd23c'; ctx.font = '900 30px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${Math.floor(p.driftScore)} pts`, 26, r.h - 62 - lift);
    ctx.fillStyle = '#9aa3b2'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(p.drifting ? `DRIFT x${p.driftMult} — keep it sideways!` : game.touchUI ? 'Hold DRIFT to slide & score' : 'Hold SPACE to drift & score', 26, r.h - 32 - lift);
  } else if (game.plan.modeId === 'trial') {
    ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
    roundRect(ctx, 12, r.h - 92 - lift, 230, 80, 10); ctx.fill();
    ctx.fillStyle = '#ffd23c'; ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`BEST ${isFinite(p.bestLap) ? fmtTime(p.bestLap) : '--:--.-'}`, 26, r.h - 62 - lift);
    ctx.fillStyle = '#9aa3b2'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`PAR ${fmtTime(game.trackDef.par)}  •  LAST ${p.lapTimes.length ? fmtTime(p.lapTimes[p.lapTimes.length - 1]) : '--:--.-'}`, 26, r.h - 32 - lift);
  }
  // BRAKE! warning when carrying too much speed into the next corner.
  if (game.brakeWarning) {
    const narrow = r.w < 720;
    ctx.fillStyle = '#ff3b30'; ctx.font = `900 ${narrow ? 26 : 34}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('⚠ BRAKE!', r.w / 2, r.h * 0.30);
    ctx.fillStyle = '#ffd23c'; ctx.font = `bold ${narrow ? 13 : 16}px system-ui, sans-serif`;
    ctx.fillText(narrow ? 'Brake early — carry speed through' : 'Corner ahead — brake early, carry speed through', r.w / 2, r.h * 0.30 + 28);
  }
  // Countdown.
  if (game.phase === 'countdown') {
    const n = game.countdownText;
    ctx.fillStyle = n === 'GO!' ? '#2fbf5a' : '#ffd23c';
    ctx.font = '900 120px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(n, r.w / 2, r.h / 2 - 20);
    ctx.fillStyle = '#f2f4f8'; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Hold UP to launch — first corner rewards braking early', r.w / 2, r.h / 2 + 60);
  }
  // Speed lines at high speed: short streaks at the screen edges.
  if (frac > 0.75 && game.phase === 'race') {
    ctx.strokeStyle = `rgba(255, 255, 255, ${(frac - 0.75) * 1.6})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = (i * 173 + game.raceTime * 900) % r.h;
      const len = 20 + frac * 40;
      ctx.beginPath();
      ctx.moveTo(6, y); ctx.lineTo(6 + len, y);
      ctx.moveTo(r.w - 6, (y + 53) % r.h); ctx.lineTo(r.w - 6 - len, (y + 53) % r.h);
      ctx.stroke();
    }
  }
  // Rain streaks / fog overlay.
  if (game.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(180, 200, 255, 0.35)'; ctx.lineWidth = 1.5;
    for (const d of game.rain) {
      const x = d.x * r.w, y = d.y * r.h;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + d.len); ctx.stroke();
    }
  }
  if (game.weather.id === 'fog') {
    // Lighter, wider-open vignette than before: the old 0.42 wash greyed
    // the whole frame and the track lost its colour contrast. The centre
    // stays clear, the edges close in gently, and the brighter centre
    // dashes (drawWorld) keep the road readable under it.
    const g = ctx.createRadialGradient(r.w / 2, r.h / 2, r.h * 0.34, r.w / 2, r.h / 2, r.h * 0.78);
    g.addColorStop(0, 'rgba(200, 205, 215, 0)');
    g.addColorStop(1, 'rgba(200, 205, 215, 0.28)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, r.w, r.h);
  }
}

function drawMinimap(r, game) {
  const { ctx } = r;
  const b = game.track.bounds;
  const size = 150, mx = r.w - size - 14, my = 14;
  ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
  roundRect(ctx, mx - 6, my - 6, size + 12, size + 12, 10); ctx.fill();
  const sc = Math.min(size / (b.maxX - b.minX), size / (b.maxY - b.minY));
  const ox = mx + (size - (b.maxX - b.minX) * sc) / 2;
  const oy = my + (size - (b.maxY - b.minY) * sc) / 2;
  ctx.strokeStyle = '#8a8f98'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath();
  const s = game.track.samples;
  ctx.moveTo(ox + (s[0].x - b.minX) * sc, oy + (s[0].y - b.minY) * sc);
  for (let i = 1; i < s.length; i++) ctx.lineTo(ox + (s[i].x - b.minX) * sc, oy + (s[i].y - b.minY) * sc);
  ctx.closePath(); ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car === game.player ? '#ffffff' : car.def.color;
    ctx.beginPath();
    ctx.arc(ox + (car.x - b.minX) * sc, oy + (car.y - b.minY) * sc, car === game.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- touch buttons ------------------------------------------------------------
export function touchRects(r) {
  const b = 62;
  return {
    left: { x: 18, y: r.h - b - 18, w: b, h: b, label: '◀' },
    right: { x: 18 + b + 12, y: r.h - b - 18, w: b, h: b, label: '▶' },
    gas: { x: r.w - b - 18, y: r.h - b - 18, w: b, h: b, label: '▲' },
    brake: { x: r.w - 2 * b - 30, y: r.h - b - 18, w: b, h: b, label: '▼' },
    drift: { x: r.w - b - 18, y: r.h - 2 * b - 30, w: b, h: b, label: 'DRIFT' },
  };
}

export function drawTouch(r) {
  const { ctx } = r;
  for (const rect of Object.values(touchRects(r))) {
    ctx.fillStyle = 'rgba(16, 20, 28, 0.55)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 2;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2f4f8'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(rect.label, rect.x + rect.w / 2, rect.y + rect.h / 2);
  }
}

// ---- menus --------------------------------------------------------------------
export function fmtTime(t) {
  if (!isFinite(t) || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function statBar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = '#9aa3b2'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = '#2a3040';
  roundRect(ctx, x, y, w, 8, 4); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w * Math.max(0.05, frac), 8, 4); ctx.fill();
}

// Each screen function draws into ctx and pushes its buttons into `screen.buttons`
// (rects in canvas pixels) so main.js can hit-test clicks. `hover` is the mouse pos.
export function drawScreen(r, screen, game) {
  const { ctx } = r;
  const W = r.w, H = r.h;
  if (screen.overlay) {
    ctx.fillStyle = 'rgba(8, 10, 14, 0.72)'; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.clearRect(0, 0, r.w, r.h);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#171c26'); bg.addColorStop(1, '#0c0e14');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  }
  screen.buttons = [];
  const addBtn = (x, y, w, h, id, label, opts = {}) => {
    const rect = { x, y, w, h, id };
    const hover = game.mouse.x >= x && game.mouse.x <= x + w && game.mouse.y >= y && game.mouse.y <= y + h;
    drawButton(ctx, rect, label, { ...opts, hover });
    screen.buttons.push(rect);
    return rect;
  };
  const cx = W / 2;

  if (screen.kind === 'title') {
    title(ctx, 'EMBER RIDGE RUSH', 108, Math.min(64, W * 0.06));
    // Quantified content on the title screen: what the game holds, in one line.
    const subSize = W < 720 ? 14 : 19;
    ctx.fillStyle = '#9aa3b2'; ctx.font = `bold ${subSize}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('6 cars  •  3 tracks  •  3 modes  •  rain & fog  •  upgrades  •  medals', cx, 152);
    ctx.fillStyle = '#5a6272'; ctx.font = `bold ${subSize - 2}px system-ui, sans-serif`;
    ctx.fillText('One ridge to rule them all.', cx, 176);
    const bw = 300, bh = 54, gap = 14;
    let y = 210;
    addBtn(cx - bw / 2, y, bw, bh, 'race', '▶  RACE', { accent: true, size: 20 }); y += bh + gap;
    addBtn(cx - bw / 2, y, bw, bh, 'garage', 'GARAGE — upgrades & medals'); y += bh + gap;
    addBtn(cx - bw / 2, y, bw, bh, 'how', 'HOW TO PLAY'); y += bh + gap;
    ctx.fillStyle = '#9aa3b2'; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Medals: 🥇 ${game.save.medals.gold}  🥈 ${game.save.medals.silver}  🥉 ${game.save.medals.bronze}   •   Races ${game.save.races}   •   Wins ${game.save.wins}`, cx, y + 26);
    ctx.fillStyle = '#5a6272'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(W < 720
      ? 'Arrows / WASD drive • SPACE drift • P pause • R restart • M mute'
      : 'Arrows / WASD drive • SPACE drift • P pause • R restart • M mute • Touch buttons on phones', cx, H - 26);
    if (screen.showHow) {
      panel(ctx, cx - 330, 200, 660, 320);
      ctx.fillStyle = '#ffd23c'; ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('HOW TO PLAY', cx, 236);
      ctx.fillStyle = '#e8ecf2'; ctx.font = '16px system-ui, sans-serif'; ctx.textAlign = 'left';
      const lines = [
        '• Drive with ↑ / W, brake with ↓ / S, steer with ← → / A D.',
        '• Hold SPACE through a corner to drift — it keeps your speed up',
        '  and scores points in Drift Challenge. Skid marks stay on the road.',
        '• Corners reward braking early: watch for the red BRAKE! warning.',
        '• Grass and gravel cap your speed — stay on the asphalt.',
        '• Rain cuts grip, fog hides the next corner. Pick your weather.',
        '• Win medals to buy ENGINE / GRIP / TYRES upgrades in the Garage.',
        '• Three gold medals unlock the WRAITH, the fastest car in the game.',
      ];
      lines.forEach((l, i) => ctx.fillText(l, cx - 300, 272 + i * 26));
      addBtn(cx - 100, 470, 200, 44, 'closeHow', 'GOT IT', { accent: true });
    }
  }

  if (screen.kind === 'select') {
    const step = screen.step; // 'mode' | 'car' | 'track' | 'weather'
    title(ctx, step === 'mode' ? 'PICK YOUR RACE' : step === 'car' ? 'PICK YOUR CAR' : step === 'track' ? 'PICK YOUR TRACK' : 'PICK YOUR WEATHER', 64, 38);
    if (step === 'mode') {
      const bw = 560, bh = 96;
      game.modes.forEach((m, i) => {
        const y = 110 + i * (bh + 16);
        const sel = game.sel.mode === i;
        addBtn(cx - bw / 2, y, bw, bh, `mode:${i}`, m.name, { accent: sel, size: 22, sub: `${m.tag} — ${m.blurb}` });
      });
      addBtn(cx - 110, 110 + 3 * 112 + 8, 220, 46, 'next', 'CONTINUE →', { accent: true });
    }
    if (step === 'car') {
      const cols = 3, cw = 300, ch = 168, gx = 24, gy = 18;
      const x0 = cx - (cols * cw + (cols - 1) * gx) / 2;
      game.carDefs.forEach((c, i) => {
        const col = i % cols, row = Math.floor(i / cols);
        const x = x0 + col * (cw + gx), y = 108 + row * (ch + gy);
        const locked = !game.unlocked[i];
        const sel = game.sel.car === i;
        const rect = { x, y, w: cw, h: ch, id: `car:${i}` };
        ctx.fillStyle = sel ? '#3a2f10' : '#232936';
        ctx.strokeStyle = sel ? '#ffd23c' : '#4a5266'; ctx.lineWidth = sel ? 3 : 2;
        roundRect(ctx, x, y, cw, ch, 12); ctx.fill(); ctx.stroke();
        screen.buttons.push(rect);
        // Mini car silhouette, drawn big so the shape reads.
        ctx.save(); ctx.translate(x + 60, y + 52); ctx.scale(1.5, 1.5); ctx.rotate(-0.12);
        drawCar(ctx, { def: c, x: 0, y: 0, angle: 0 }, false);
        ctx.restore();
        ctx.fillStyle = locked ? '#8a8f98' : '#f2f4f8'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(locked ? `${c.name}  🔒` : c.name, x + 130, y + 34);
        ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(c.tag.toUpperCase(), x + 130, y + 56);
        ctx.fillStyle = '#9aa3b2'; ctx.font = '12px system-ui, sans-serif';
        ctx.fillText(`${c.topSpeedKmh} km/h top speed`, x + 130, y + 78);
        statBar(ctx, x + 18, y + 108, cw - 36, 'SPEED', c.topSpeedKmh / 230, c.color);
        statBar(ctx, x + 18, y + 132, cw - 36, 'GRIP', c.grip, '#2fbf5a');
        statBar(ctx, x + 18, y + 156, cw - 36, 'DRIFT', c.drift, '#ff8a1e');
        if (locked) {
          ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(`Win ${c.unlockGolds || 3} gold medals to unlock`, x + cw / 2, y + ch - 8);
        }
      });
      addBtn(24, H - 64, 160, 44, 'back', '← BACK');
      addBtn(W - 184, H - 64, 160, 44, 'next', 'CONTINUE →', { accent: true });
    }
    if (step === 'track') {
      const bw = 300, bh = 220;
      game.tracks.forEach((t, i) => {
        const x = cx - (3 * bw + 2 * 24) / 2 + i * (bw + 24), y = 110;
        const sel = game.sel.track === i;
        const rect = { x, y, w: bw, h: bh, id: `track:${i}` };
        ctx.fillStyle = sel ? '#3a2f10' : '#232936';
        ctx.strokeStyle = sel ? '#ffd23c' : '#4a5266'; ctx.lineWidth = sel ? 3 : 2;
        roundRect(ctx, x, y, bw, bh, 12); ctx.fill(); ctx.stroke();
        screen.buttons.push(rect);
        // Track shape preview: draw the centreline scaled into the card.
        const pts = game.trackPreviews[i];
        ctx.strokeStyle = '#8a8f98'; ctx.lineWidth = 10; ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((p, k) => (k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        ctx.closePath(); ctx.stroke();
        ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[0][0] + 14, pts[0][1]); ctx.stroke();
        ctx.fillStyle = '#f2f4f8'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(t.name, x + bw / 2, y + 150);
        ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(t.tag.toUpperCase(), x + bw / 2, y + 174);
        ctx.fillStyle = '#9aa3b2'; ctx.font = '13px system-ui, sans-serif';
        ctx.fillText(t.blurb, x + bw / 2, y + 196, bw - 24);
        const best = game.save.bestLaps[t.id];
        if (best) {
          ctx.fillStyle = '#2fbf5a'; ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.fillText(`Your best lap: ${fmtTime(best)}`, x + bw / 2, y + 212);
        }
      });
      addBtn(24, H - 64, 160, 44, 'back', '← BACK');
      addBtn(W - 184, H - 64, 160, 44, 'next', 'CONTINUE →', { accent: true });
    }
    if (step === 'weather') {
      const bw = 300, bh = 150;
      game.weathers.forEach((wth, i) => {
        const x = cx - (3 * bw + 2 * 24) / 2 + i * (bw + 24), y = 130;
        const sel = game.sel.weather === i;
        const rect = { x, y, w: bw, h: bh, id: `weather:${i}` };
        ctx.fillStyle = sel ? '#3a2f10' : '#232936';
        ctx.strokeStyle = sel ? '#ffd23c' : '#4a5266'; ctx.lineWidth = sel ? 3 : 2;
        roundRect(ctx, x, y, bw, bh, 12); ctx.fill(); ctx.stroke();
        screen.buttons.push(rect);
        ctx.fillStyle = '#f2f4f8'; ctx.font = '900 26px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(wth.id === 'clear' ? '☀' : wth.id === 'rain' ? '🌧' : '🌫', x + bw / 2, y + 44);
        ctx.font = '900 20px system-ui, sans-serif';
        ctx.fillText(wth.name, x + bw / 2, y + 82);
        ctx.fillStyle = '#9aa3b2'; ctx.font = '13px system-ui, sans-serif';
        ctx.fillText(wth.blurb, x + bw / 2, y + 110, bw - 24);
        ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(`Grip ${Math.round(wth.grip * 100)}%`, x + bw / 2, y + 134);
      });
      ctx.fillStyle = '#9aa3b2'; ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Championship races roll their own weather — this pick is for single races.', cx, 330);
      addBtn(24, H - 64, 160, 44, 'back', '← BACK');
      addBtn(W - 184, H - 64, 200, 44, 'start', '🏁 START RACE', { accent: true });
    }
  }

  if (screen.kind === 'garage') {
    title(ctx, 'GARAGE', 64, 38);
    ctx.fillStyle = '#9aa3b2'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`Medal balance: ${game.medalBalance}  (🥇 ${game.save.medals.gold}  🥈 ${game.save.medals.silver}  🥉 ${game.save.medals.bronze}) — medals are spent on upgrades`, cx, 104);
    const bw = 560, bh = 92;
    game.upgradeList.forEach((u, i) => {
      const y = 140 + i * (bh + 16);
      const lvl = game.save.upgrades[u.id] || 0;
      const can = game.canBuy[i];
      panel(ctx, cx - bw / 2, y, bw, bh);
      ctx.fillStyle = '#f2f4f8'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(u.name, cx - bw / 2 + 20, y + 30);
      ctx.fillStyle = '#9aa3b2'; ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(u.desc, cx - bw / 2 + 20, y + 56);
      ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText('●'.repeat(lvl) + '○'.repeat(u.max - lvl), cx - bw / 2 + 20, y + 78);
      const label = lvl >= u.max ? 'MAXED' : `BUY — ${u.cost} medals`;
      addBtn(cx + bw / 2 - 190, y + 24, 170, 44, `buy:${u.id}`, label, { accent: can && lvl < u.max });
    });
    ctx.fillStyle = '#9aa3b2'; ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('WRAITH unlock: win 3 gold medals. Upgrades apply to your car in every mode.', cx, 140 + 3 * 108 + 8);
    addBtn(cx - 110, H - 64, 220, 46, 'back', '← BACK TO TITLE', { accent: true });
  }

  if (screen.kind === 'results') {
    const res = game.results;
    title(ctx, res.title, 64, 40);
    ctx.fillStyle = MEDAL_COLOR[res.medal]; ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(res.medal === 'none' ? 'NO MEDAL THIS TIME' : `🥇 ${MEDAL_LABEL[res.medal]} MEDAL`, cx, 108);
    ctx.fillStyle = '#9aa3b2'; ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(res.subtitle, cx, 136);
    // Standings table.
    const tw = 560, th = 44;
    const x0 = cx - tw / 2, y0 = 168;
    res.order.forEach((row, i) => {
      const y = y0 + i * (th + 6);
      ctx.fillStyle = row.isPlayer ? '#3a2f10' : '#232936';
      ctx.strokeStyle = row.isPlayer ? '#ffd23c' : '#4a5266'; ctx.lineWidth = row.isPlayer ? 2 : 1;
      roundRect(ctx, x0, y, tw, th, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = i === 0 ? '#ffd23c' : '#f2f4f8'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}`, x0 + 16, y + 23);
      ctx.fillStyle = row.color;
      ctx.beginPath(); ctx.arc(x0 + 62, y + 22, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2f4f8'; ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(row.isPlayer ? `${row.name} (YOU)` : row.name, x0 + 82, y + 23);
      ctx.fillStyle = '#9aa3b2'; ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(row.detail, x0 + tw - 16, y + 23);
    });
    if (game.champStandings) {
      const y = y0 + 6 * 50 + 14;
      ctx.fillStyle = '#ffd23c'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('CHAMPIONSHIP STANDINGS', cx, y);
      game.champStandings.forEach((s, i) => {
        ctx.fillStyle = '#e8ecf2'; ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.fillText(`${i + 1}. ${s.name} — ${s.points} pt${s.points === 1 ? '' : 's'}${s.wins ? ` (${s.wins} win${s.wins > 1 ? 's' : ''})` : ''}`, cx, y + 26 + i * 24);
      });
    }
    const by = H - 64;
    const againLabel = game.plan.modeId === 'champ' && game.champ && game.champ.round < 2 ? 'NEXT RACE →' : '↻ RACE AGAIN';
    addBtn(cx - 330, by, 200, 46, 'again', againLabel);
    addBtn(cx - 110, by, 200, 46, 'menu', 'CHANGE SETUP', { accent: true });
    addBtn(cx + 110, by, 200, 46, 'title', 'TITLE SCREEN');
  }

  if (screen.kind === 'paused') {
    title(ctx, 'PAUSED', H / 2 - 70, 52);
    const bw = 260, bh = 50;
    addBtn(cx - bw / 2, H / 2, bw, bh, 'resume', 'RESUME', { accent: true });
    addBtn(cx - bw / 2, H / 2 + 64, bw, bh, 'restart', 'RESTART RACE');
    addBtn(cx - bw / 2, H / 2 + 128, bw, bh, 'quit', 'QUIT TO TITLE');
  }
}
