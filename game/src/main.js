// Ember Ridge Rush — game flow: title, car select, countdown, race, results.
// Owns the loop, the camera, lap timing, the HUD and the race rules.

import { CARS, RIVALS, TRACK, WORLD } from './config.js';
import { CENTRELINE, SAMPLE_COUNT, TRACK_LENGTH } from './track.js';
import { makeCar, placeOnGrid, driveCar, collideCars } from './car.js';
import { aiControl, setupRival } from './rivals.js';
import { getStaticLayer, drawFrame, addSkid, addPuff, updateEffects, skids, puffs } from './render.js';
import { createInput, driveControls, takePressed, clearPressed } from './input.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const input = createInput();
const audio = createAudio();

const params = new URLSearchParams(location.search);
const DEMO = params.get('demo') === '1'; // attract mode: the game drives itself

// --- state ---------------------------------------------------------------

let state = 'title'; // title | select | countdown | race | paused | results
let cars = [];
let player = null;
let selectedCar = 0;
let countdownLeft = 0;
let lastCount = 4;
let raceTime = 0;
let resultsAt = 0;
let paused = false;
let shake = 0;
let bumpCooldown = 0;
let time = 0;
let demoLaps = 0;

const carScreens = { title: $('screen-title'), select: $('screen-select'), results: $('screen-results') };

function showScreen(name) {
  for (const [key, el] of Object.entries(carScreens)) el.classList.toggle('hidden', key !== name);
  $('hud').classList.toggle('hidden', name === 'title' || name === 'select');
  $('touch').classList.toggle('hidden', name === 'title' || name === 'select' || name === 'results');
}

// --- race setup ----------------------------------------------------------

function buildRace(carSpecIndex) {
  const spec = CARS[carSpecIndex];
  cars = [];
  skids.length = 0;
  puffs.length = 0;
  // Player starts at the back of the grid (P4) for a fight through the field.
  player = makeCar({ x: 0, y: 0, angle: 0, spec, color: spec.color, dark: spec.dark, name: 'YOU', isPlayer: true });
  cars.push(player);
  RIVALS.forEach((r, i) => {
    const rival = makeCar({ x: 0, y: 0, angle: 0, spec: CARS[i % CARS.length], color: r.color, dark: r.dark, name: r.name });
    setupRival(rival, r, [-26, 0, 26][i]);
    cars.push(rival);
  });
  // Grid: two rows of two, rivals ahead of the player. `back` is in samples
  // (14 units each), so the grid sits just behind the start line.
  placeOnGrid(cars[1], 4, -34, CENTRELINE.points);
  placeOnGrid(cars[2], 4, 34, CENTRELINE.points);
  placeOnGrid(cars[3], 9, -34, CENTRELINE.points);
  placeOnGrid(player, 9, 34, CENTRELINE.points);
  for (const car of cars) {
    car.speed = 0;
    car.vx = 0;
    car.vy = 0;
    car.lap = 1;
    car.finished = false;
    car.finishTime = 0;
    car.lapStart = 0;
    car.bestLap = Infinity;
    car.lastLap = 0;
    car._lapMark = 1;
  }
  raceTime = 0;
  demoLaps = 0;
}

function startCountdown() {
  showScreen(null);
  state = 'countdown';
  countdownLeft = 3.2;
  lastCount = 4;
  $('banner').classList.remove('hidden');
  updateHud();
}

function startRace() {
  state = 'race';
  $('banner').textContent = 'GO!';
  $('banner').classList.add('go');
  audio.countBeep(true);
  setTimeout(() => {
    if (state === 'race') $('banner').classList.add('hidden');
  }, 700);
  for (const car of cars) car.lapStart = 0;
}

function finishRace() {
  state = 'results';
  resultsAt = raceTime;
  audio.fanfare();
  audio.update(0, false, false, false);
  const order = [...cars].sort((a, b) => b.progress - a.progress);
  const pos = order.indexOf(player) + 1;
  $('result-pos').textContent = `P${pos}`;
  $('result-title').textContent = pos === 1 ? 'YOU WIN THE EMBER RIDGE!' : pos === 2 ? 'SO CLOSE — P2!' : pos === 3 ? 'PODIUM — P3!' : `P${pos} — KEEP PUSHING`;
  $('result-time').textContent = fmtTime(player.finishTime || resultsAt);
  $('result-best').textContent = player.bestLap === Infinity ? '—' : fmtTime(player.bestLap);
  $('result-table').innerHTML = order
    .map(
      (c, i) =>
        `<div class="res-row${c === player ? ' me' : ''}"><span class="res-p">P${i + 1}</span><span class="res-dot" style="background:${c.color}"></span><span>${c.name}</span><span class="res-t">${c.finished ? fmtTime(c.finishTime) : fmtTime(resultsAt)}</span></div>`,
    )
    .join('');
  showScreen('results');
}

// --- helpers ---------------------------------------------------------------

function fmtTime(t) {
  if (!isFinite(t)) return '—';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function racePosition(car) {
  const order = [...cars].sort((a, b) => b.progress - a.progress);
  return order.indexOf(car) + 1;
}

// --- HUD -------------------------------------------------------------------

const minimap = $('minimap');
const mctx = minimap.getContext('2d');

function updateHud() {
  $('lap').textContent = `LAP ${Math.min(player.lap, TRACK.laps)}/${TRACK.laps}`;
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  $('speed').textContent = `${kmh}`;
  const pos = racePosition(player);
  const posEl = $('pos');
  posEl.textContent = `P${pos}/4`;
  posEl.classList.toggle('first', pos === 1);
  $('clock').textContent = fmtTime(raceTime);
  // Progress strip: the track outline with a dot per car.
  const w = minimap.width;
  const h = minimap.height;
  mctx.clearRect(0, 0, w, h);
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  mctx.strokeStyle = 'rgba(255,255,255,0.55)';
  mctx.lineWidth = 3;
  mctx.beginPath();
  CENTRELINE.points.forEach((p, i) => {
    const x = p[0] * sx;
    const y = p[1] * sy;
    if (i === 0) mctx.moveTo(x, y);
    else mctx.lineTo(x, y);
  });
  mctx.closePath();
  mctx.stroke();
  for (const car of cars) {
    const x = car.x * sx;
    const y = car.y * sy;
    mctx.fillStyle = car.color;
    mctx.beginPath();
    mctx.arc(x, y, car === player ? 5 : 3.5, 0, Math.PI * 2);
    mctx.fill();
    if (car === player) {
      mctx.strokeStyle = '#fff';
      mctx.lineWidth = 1.5;
      mctx.stroke();
    }
  }
}

// --- camera ----------------------------------------------------------------

function cameraFor() {
  const scaleBase = Math.min(canvas.width / 1500, canvas.height / 1000);
  // Never zoom out past the point where the view is bigger than the world:
  // beyond the world's edge is empty canvas.
  const fitScale = Math.max(canvas.width / WORLD.width, canvas.height / WORLD.height);
  const speedRatio = Math.min(1, Math.abs(player.speed) / player.spec.topSpeed);
  const scale = Math.max(scaleBase * (1 - speedRatio * 0.1), fitScale);
  const viewW = canvas.width / scale;
  const viewH = canvas.height / scale;
  let camX = player.x;
  let camY = player.y;
  // Never show past the world's edge: beyond it is empty canvas.
  if (viewW < WORLD.width) camX = Math.max(viewW / 2, Math.min(WORLD.width - viewW / 2, camX));
  else camX = WORLD.width / 2;
  if (viewH < WORLD.height) camY = Math.max(viewH / 2, Math.min(WORLD.height - viewH / 2, camY));
  else camY = WORLD.height / 2;
  return { canvasW: canvas.width, canvasH: canvas.height, camX, camY, scale };
}

// --- main loop -------------------------------------------------------------

let lastTs = 0;
const skidPrev = new Map(); // car -> {x, y} rear axle point for skid segments

function rearAxle(car) {
  const len = 46 * car.spec.nose;
  return {
    x: car.x - Math.cos(car.angle) * (len / 2 - 4),
    y: car.y - Math.sin(car.angle) * (len / 2 - 4),
  };
}

function step(dt) {
  time += dt;
  if (state === 'countdown') {
    countdownLeft -= dt;
    const n = Math.ceil(countdownLeft);
    if (n !== lastCount && n > 0) {
      lastCount = n;
      $('banner').textContent = String(n);
      $('banner').classList.remove('hidden');
      audio.countBeep(false);
    }
    if (countdownLeft <= 0) startRace();
    return;
  }
  if (state !== 'race') return;
  raceTime += dt;
  bumpCooldown = Math.max(0, bumpCooldown - dt);
  shake = Math.max(0, shake - dt * 30);

  // Player (or the demo driver in attract mode).
  const pctl = DEMO ? aiControl(player, null, dt) : driveControls(input);
  const prevLap = player.lap;
  driveCar(player, pctl, dt, CENTRELINE.points);
  if (player.lap > prevLap) {
    const lapTime = raceTime - player.lapStart;
    player.lastLap = lapTime;
    if (lapTime < player.bestLap) player.bestLap = lapTime;
    player.lapStart = raceTime;
    if (player.lap <= TRACK.laps) {
      $('banner').textContent = player.lap === TRACK.laps ? 'FINAL LAP!' : `LAP ${player.lap}`;
      $('banner').classList.remove('hidden', 'go');
      setTimeout(() => $('banner').classList.add('hidden'), 1200);
    }
  }
  if (player.lap > TRACK.laps && !player.finished) {
    player.finished = true;
    player.finishTime = raceTime;
    setTimeout(() => {
      if (state === 'race') finishRace();
    }, 2000);
  }

  // Rivals.
  for (const car of cars) {
    if (car === player) continue;
    const ctl = aiControl(car, player, dt);
    const rl = car.lap;
    driveCar(car, ctl, dt, CENTRELINE.points);
    if (car.lap > rl) {
      const lapTime = raceTime - car.lapStart;
      if (lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = raceTime;
    }
    if (car.lap > TRACK.laps && !car.finished) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }

  // Bumps between cars.
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      if (collideCars(cars[i], cars[j]) && (cars[i] === player || cars[j] === player) && bumpCooldown === 0) {
        audio.bump();
        shake = 7;
        bumpCooldown = 0.25;
      }
    }
  }

  // Skids + dust.
  for (const car of cars) {
    const rear = rearAxle(car);
    const prev = skidPrev.get(car);
    if (car.drifting && prev) {
      const perp = car.angle + Math.PI / 2;
      const ox = Math.cos(perp) * 9;
      const oy = Math.sin(perp) * 9;
      addSkid(prev.x + ox, prev.y + oy, rear.x + ox, rear.y + oy);
      addSkid(prev.x - ox, prev.y - oy, rear.x - ox, rear.y - oy);
      if (Math.random() < 0.5) addPuff(rear.x, rear.y, 'rgba(220,220,220,0.8)', 1);
    }
    if (car.offTrack && Math.abs(car.speed) > 120) {
      addPuff(rear.x, rear.y, 'rgba(190,170,120,0.85)', 1);
    }
    skidPrev.set(car, rear);
  }
  updateEffects(dt);
  audio.update(Math.min(1, Math.abs(player.speed) / player.spec.topSpeed), player.drifting, player.offTrack, true);
  updateHud();

  // Wrong-way banner.
  const ww = $('wrongway');
  ww.classList.toggle('hidden', !player.wrongWay);
}

function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, Math.max(0.001, (ts - lastTs) / 1000 || 0.016));
  lastTs = ts;

  // Menus.
  if (state === 'title') {
    if (takePressed(input, 'confirm') || input.mouse.clicked) {
      audio.unlock();
      state = 'select';
      showScreen('select');
      buildSelectCards();
      clearPressed(input);
    }
  } else if (state === 'select') {
    if (takePressed(input, 'left')) selectedCar = (selectedCar + CARS.length - 1) % CARS.length;
    if (takePressed(input, 'right')) selectedCar = (selectedCar + 1) % CARS.length;
    if (takePressed(input, 'confirm')) {
      audio.unlock();
      buildRace(selectedCar);
      startCountdown();
      clearPressed(input);
    }
    highlightSelect();
  } else if (state === 'race' || state === 'countdown') {
    if (takePressed(input, 'pause')) {
      paused = !paused;
      $('pause').classList.toggle('hidden', !paused);
      audio.update(0, false, false, false);
    }
    if (takePressed(input, 'mute')) toggleMute();
    if (takePressed(input, 'restart')) {
      buildRace(selectedCar);
      startCountdown();
    }
  } else if (state === 'results') {
    if (takePressed(input, 'restart') || takePressed(input, 'again')) {
      buildRace(selectedCar);
      startCountdown();
      clearPressed(input);
    }
  }
  if (takePressed(input, 'mute')) toggleMute();

  if (!paused) step(dt);

  // Attract mode behind the title/select screens: demo cars circulate under
  // the overlay so the menu is alive, and the race loops forever.
  if (state === 'title' || state === 'select') {
    if (cars.length === 0) buildRace(0);
    let rebuilt = false;
    for (const car of cars) {
      const ctl = aiControl(car, null, dt);
      driveCar(car, ctl, dt, CENTRELINE.points);
      if (car.lap > TRACK.laps) {
        rebuilt = true;
        break;
      }
    }
    if (rebuilt) buildRace(0);
    updateEffects(dt);
    const focus = [...cars].sort((a, b) => b.progress - a.progress)[0];
    const savedPlayer = player;
    player = focus;
    drawFrame(ctx, cameraFor(), cars, focus, time, 0);
    player = savedPlayer;
    return;
  }

  if (state === 'countdown' || state === 'race' || state === 'results') {
    drawFrame(ctx, cameraFor(), cars, player, time, shake);
  }
}

function toggleMute() {
  audio.setMuted(!audio.isMuted());
  $('mute').textContent = audio.isMuted() ? '🔇' : '🔊';
}

// --- car select cards ------------------------------------------------------

function buildSelectCards() {
  const wrap = $('car-cards');
  wrap.innerHTML = CARS.map(
    (c, i) => `
    <div class="car-card" data-action="pick-${i}" data-i="${i}" style="--car:${c.color};--cardark:${c.dark}">
      <div class="car-swatch"><div class="car-mini" style="background:${c.color};border-color:${c.dark}"></div></div>
      <div class="car-name">${c.name}</div>
      <div class="car-tag">${c.tag}</div>
      <div class="car-stats">TOP ${Math.round(c.topSpeed * 0.36)} km/h · ACC ${Math.round((c.accel / 300) * 100)}% · GRIP ${Math.round(c.grip * 100)}%</div>
    </div>`,
  ).join('');
  wrap.querySelectorAll('.car-card').forEach((el) => {
    el.addEventListener('click', () => {
      selectedCar = Number(el.dataset.i);
      audio.unlock();
      buildRace(selectedCar);
      startCountdown();
    });
  });
}

function highlightSelect() {
  document.querySelectorAll('.car-card').forEach((el, i) => el.classList.toggle('picked', i === selectedCar));
}

// --- boot ------------------------------------------------------------------

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();
getStaticLayer(); // build the track layer up front so the first frame is fast
showScreen('title');
if (DEMO) {
  // Straight into a demo race for screenshots and attract mode.
  buildRace(0);
  startCountdown();
}
requestAnimationFrame(frame);

// Exposed for the playtest harness (not part of the game UI).
window.__game = {
  get state() {
    return state;
  },
  get player() {
    return player;
  },
  get cars() {
    return cars;
  },
  get raceTime() {
    return raceTime;
  },
  trackLength: TRACK_LENGTH,
  sampleCount: SAMPLE_COUNT,
  centreline: CENTRELINE.points,
};
