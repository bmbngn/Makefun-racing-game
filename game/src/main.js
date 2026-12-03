// main.js — EMBER RIDGE RUSH v2. The state machine and the race itself:
// title → pick mode → pick car → pick track → pick weather → countdown
// 3-2-1-GO → race → results (or next championship round). Owns the loop,
// lap counting, medals, the demo driver (?demo=1), touch buttons and the
// window.__game handle the playtests read.

import { WORLD, CARS, TRACKS, MODES, WEATHERS, PHYS, UPGRADES, kmhToSpeed } from './config.js';
import { TRACK_POINTS, TRACK_DECOR } from './tracks.js';
import { buildTrack, updateProgress, cornerAhead } from './track.js';
import { makeCar, stepCar, placeOnGrid, lateralAccel } from './car.js';
import { aiControl, avoidTraffic, rivalSkills } from './rivals.js';
import { weatherById, randomWeather, makeRain, stepRain, makeFog, stepFog } from './weather.js';
import { planRace, champOrder, medalForResult, raceOrder, champStandings, MODE_IDS } from './modes.js';
import { loadSave, storeSave, medalBalance, canBuy, buyUpgrade, recordRace, isUnlocked, upgradeLevel } from './upgrades.js';
import { makeInput, hitRect } from './input.js';
import { makeAudio } from './audio.js';
import { createRenderer, drawWorld, drawHUD, drawScreen, drawTouch, touchRects, fmtTime } from './render.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = makeInput(canvas);
const audio = makeAudio();
const params = new URLSearchParams(location.search);

const save = loadSave();

// ---- game state ---------------------------------------------------------------
const game = {
  phase: 'title', // title | select | garage | countdown | race | finishing | results | paused
  screen: { kind: 'title', buttons: [], showHow: false },
  sel: { mode: 0, car: 0, track: 0, weather: 0 },
  selectStep: 'mode',
  save,
  mouse: input.mouse,
  carDefs: CARS, tracks: TRACKS, modes: MODES, weathers: WEATHERS,
  unlocked: CARS.map((c) => isUnlocked(save, c)),
  upgradeList: UPGRADES,
  trackPreviews: [],
  plan: null, track: null, trackDef: null, weather: WEATHERS[0],
  cars: [], player: null, position: 1,
  raceTime: 0, countdownT: 0, countdownText: '3',
  skidMarks: [], particles: [],
  rain: [], fogBanks: [],
  groundPatches: [], decor: [],
  brakeWarning: false, finishTimer: 0,
  results: null, champStandings: null,
  champ: null, // { round, results: [] } while a championship runs
  demo: params.get('demo') === '1',
  ff: Math.max(1, Math.min(8, Number(params.get('ff') || '1') || 1)),
  muted: false,
};
game.medalBalance = medalBalance(save);
game.canBuy = [];
window.__game = game;
window.__audio = audio; // debug handle for the audio check (same pattern as __game)

// Track-shape previews for the track-select cards (centreline, scaled).
function computePreviews() {
  game.trackPreviews = TRACKS.map((t) => {
    const tr = buildTrack(TRACK_POINTS[t.id], t.width);
    const xs = tr.samples.map((s) => s.x), ys = tr.samples.map((s) => s.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = Math.min(260 / (maxX - minX), 80 / (maxY - minY));
    const ox = 20 + (260 - (maxX - minX) * sc) / 2, oy = 120 + (80 - (maxY - minY) * sc) / 2;
    return tr.samples.filter((_, i) => i % 6 === 0).map((s) => [ox + (s.x - minX) * sc, oy + (s.y - minY) * sc]);
  });
}
computePreviews();

// ---- race setup ----------------------------------------------------------------
function buildWorld(trackId) {
  const def = TRACKS.find((t) => t.id === trackId);
  const track = buildTrack(TRACK_POINTS[trackId], def.width);
  game.track = track; game.trackDef = def;
  game.decor = (TRACK_DECOR[trackId] || []).map((d) => [d[0], d[1], d[2]]);
  game.groundPatches = [];
  for (let i = 0; i < 26; i++) {
    game.groundPatches.push({
      x: track.bounds.minX + Math.random() * (track.bounds.maxX - track.bounds.minX),
      y: track.bounds.minY + Math.random() * (track.bounds.maxY - track.bounds.minY),
      r: 30 + Math.random() * 70,
    });
  }
  game.rain = makeRain();
  game.fogBanks = makeFog(14, track.bounds);
}

function startRace(plan) {
  game.plan = plan;
  buildWorld(plan.trackId);
  game.weather = weatherById(plan.weatherId);
  const carDef = plan.carDef;
  const grid = [];
  const player = makeCar(carDef, 0, 0, 0, 1.0);
  player.upgradeTop = upgradeLevel(save, 'engine');
  player.upgradeGrip = upgradeLevel(save, 'grip');
  player.upgradeAccel = upgradeLevel(save, 'tyres');
  player.isPlayer = true;
  grid.push(player);
  if (!plan.solo) {
    const skills = rivalSkills();
    const defs = CARS.filter((c) => c.id !== carDef.id);
    for (let i = 0; i < 5; i++) {
      const rival = makeCar(defs[i % defs.length], 0, 0, 0, skills[i]);
      rival.name = ['NOVA', 'PIP', 'ORIN', 'VEX', 'JUNO'][i];
      rival.color = rival.def.color;
      grid.push(rival);
    }
  }
  // Shuffle the grid (player is not always last — sometimes mid-pack).
  for (let i = grid.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [grid[i], grid[j]] = [grid[j], grid[i]];
  }
  placeOnGrid(game.track, grid);
  for (const c of grid) {
    c.lap = 1; c.nextCp = 0; c.lapStart = 0; c.lapTimes = []; c.bestLap = Infinity;
    c.driftScore = 0; c.driftChain = 0; c.finished = false; c.finishTime = 0; c.raceTime = 0;
  }
  game.cars = grid;
  game.player = player;
  game.position = grid.indexOf(player) + 1;
  game.raceTime = 0;
  game.skidMarks = []; game.particles = [];
  game.brakeWarning = false; game.finishTimer = 0;
  game.results = null; game.champStandings = null;
  game.screen = { kind: 'race', buttons: [] }; // no menu buttons live in a race
  game.phase = 'countdown';
  game.countdownT = 2.0;
  game.countdownText = '3';
  audio.ensure(); audio.countdown();
}

function startChampionship() {
  game.champ = { round: 0, results: [] };
  startChampRound();
}

function startChampRound() {
  // Demo mode may pin round 1 to a chosen track/weather (for screenshots);
  // a real championship always runs ridge → harbour → switchback with
  // weather rolled per round.
  const trackId = (game.demo && game.champ.round === 0 && params.get('track'))
    || champOrder()[game.champ.round];
  const weatherId = (game.demo && game.champ.round === 0 && params.get('weather'))
    || randomWeather().id;
  const plan = planRace({
    modeId: MODE_IDS.CHAMP, trackId, weatherId,
    carDef: CARS[game.sel.car], rivals: true,
  });
  startRace(plan);
}

// ---- race step -----------------------------------------------------------------
function emitParticle(type, x, y, angle, car) {
  if (type === 'skid') {
    const back = car.def.len * 0.32;
    const wy = car.def.wid / 2 - 2;
    for (const s of [-1, 1]) {
      const wx = x - Math.cos(angle) * back + Math.sin(angle) * s * wy;
      const wyy = y - Math.sin(angle) * back - Math.cos(angle) * s * wy;
      const last = car._skidLast && car._skidLast[s > 0 ? 1 : 0];
      if (last) {
        game.skidMarks.push({ x1: last[0], y1: last[1], x2: wx, y2: wyy, life: 1 });
        if (game.skidMarks.length > 420) game.skidMarks.shift();
      }
      if (!car._skidLast) car._skidLast = [];
      car._skidLast[s > 0 ? 1 : 0] = [wx, wyy];
    }
    return;
  }
  if (game.particles.length > 220) return;
  game.particles.push({
    x: x - Math.cos(angle) * car.def.len * 0.3, y: y - Math.sin(angle) * car.def.len * 0.3,
    r: 7 + Math.random() * 8, life: 1, vx: (Math.random() - 0.5) * 12, vy: (Math.random() - 0.5) * 12,
    color: type === 'smoke' ? 'rgba(235,235,235,A)' : 'rgba(190,170,130,A)',
  });
}

function stepRace(dt) {
  const env = { dt, track: game.track, weatherGrip: game.weather.grip, emit: emitParticle, finishing: game.phase === 'finishing' };
  const p = game.player;
  // Player control: keyboard/touch, or the AI in demo mode.
  let ctl;
  if (game.demo) {
    ctl = aiControl(p, game.track, env, null);
  } else {
    input.poll();
    ctl = { steer: input.steer, gas: input.gas, brake: input.brake, drift: input.drift };
  }
  updateProgress(game.track, p.x, p.y, p);
  stepCar(p, ctl, env);
  // Rivals.
  for (const car of game.cars) {
    if (car === p) continue;
    let c = aiControl(car, game.track, env, p);
    c = avoidTraffic(car, game.cars, c);
    stepCar(car, c, env);
  }
  // Lap counting + finish for every car.
  for (const car of game.cars) {
    if (car.finished) continue;
    const total = game.track.total;
    const cpTarget = (car.lap - 1) * total + (car.nextCp + 1) * (total / 8);
    if (car.lapDist >= cpTarget) car.nextCp = Math.min(8, car.nextCp + 1);
    if (car.lapDist >= car.lap * total && car.nextCp >= 7) {
      const lapTime = game.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = game.raceTime;
      car.nextCp = 0;
      car.lap += 1;
      if (car.lap > game.plan.laps) {
        car.finished = true;
        car.finishTime = game.raceTime;
        if (car === p) { audio.fanfare(); game.phase = 'finishing'; game.finishTimer = 0; }
      }
    }
  }
  game.raceTime += dt;
  game.position = raceOrder(game.cars).indexOf(p) + 1;
  // BRAKE! warning: too much speed for the corner ahead.
  const latA = lateralAccel(p, game.weather.grip, p.upgradeGrip || 0);
  const corner = cornerAhead(game.track, p.idx, PHYS.aiLookAhead, latA);
  const v = Math.abs(p.speed);
  const braking = (v * v - corner.speed * corner.speed) / (2 * PHYS.brakeBase * 0.8);
  game.brakeWarning = isFinite(corner.speed) && corner.dist < braking + 60 && v > corner.speed * 1.05;
  // Particles fade (slower than before: smoke from a drift should hang
  // in the air long enough to read in a still, not vanish in half a second).
  for (const m of game.skidMarks) m.life -= dt * 0.045;
  game.skidMarks = game.skidMarks.filter((m) => m.life > 0);
  for (const pt of game.particles) { pt.life -= dt * 1.1; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  stepRain(game.rain, dt);
  stepFog(game.fogBanks, dt, game.track.bounds);
  // Engine + skid audio.
  const frac = Math.min(1, Math.abs(p.speed) / Math.max(1, p.topSpeed));
  audio.update(frac, p.drifting, true);
  // Finishing: let the field settle, then show results. The grace is short
  // (5 s): stragglers are hurried to the line (see aiControl), and anyone
  // still out when it expires gets a simulated finish time from their
  // remaining distance at current pace, so the results screen shows a time
  // for every car instead of "Lap 3/3" with no time.
  if (game.phase === 'finishing') {
    game.finishTimer += dt;
    const allDone = game.cars.every((c) => c.finished);
    if (allDone || game.finishTimer > 5) {
      if (!allDone) {
        for (const c of game.cars) {
          if (c.finished) continue;
          const remaining = Math.max(0, game.plan.laps * game.track.total - c.lapDist);
          const pace = Math.max(10, Math.abs(c.speed));
          c.finished = true;
          c.finishTime = game.raceTime + remaining / pace;
        }
      }
      showResults();
    }
  }
}

function showResults() {
  const p = game.player;
  const order = raceOrder(game.cars);
  const pos = order.indexOf(p) + 1;
  const medal = medalForResult({
    modeId: game.plan.modeId, position: pos,
    bestLap: p.bestLap, par: game.trackDef.par, driftScore: p.driftScore,
  });
  const rows = order.map((c, i) => ({
    name: c.name, color: c.def.color, isPlayer: c === p, position: i + 1,
    detail: game.plan.modeId === MODE_IDS.TRIAL
      ? `Best ${fmtTime(c.bestLap)}`
      : game.plan.driftMode
        ? `${Math.floor(c.driftScore)} pts`
        : c.finished ? fmtTime(c.finishTime) : `Lap ${Math.min(c.lap, game.plan.laps)}/${game.plan.laps}`,
  }));
  const won = pos === 1 && game.plan.modeId !== MODE_IDS.TRIAL;
  recordRace(save, { medal, trackId: game.plan.trackId, bestLap: p.bestLap, driftScore: p.driftScore, won });
  game.save = save;
  game.unlocked = CARS.map((c) => isUnlocked(save, c));
  game.medalBalance = medalBalance(save);
  let title = '', subtitle = '';
  if (game.plan.modeId === MODE_IDS.CHAMP) {
    title = `RACE ${game.champ.round + 1} OF 3 — ${game.trackDef.name}`;
    subtitle = `You finished P${pos}. ${medal === 'gold' ? 'A win on the ridge!' : 'Points banked.'}`;
    game.champ.results.push({ order: rows });
    game.champStandings = champStandings(game.champ.results);
    if (game.champ.round === 2) {
      const champPos = game.champStandings.findIndex((s) => s.name === p.name) + 1;
      title = champPos === 1 ? '🏆 CHAMPION!' : `CHAMPIONSHIP — YOU FINISHED P${champPos}`;
      subtitle = champPos === 1 ? 'You won the Ember Ridge championship!' : `P${champPos} overall. ${game.champStandings[0].name} takes the cup.`;
    }
  } else if (game.plan.modeId === MODE_IDS.TRIAL) {
    title = 'TIME TRIAL — ' + game.trackDef.name;
    subtitle = `Best lap ${fmtTime(p.bestLap)} • Par ${fmtTime(game.trackDef.par)}`;
  } else if (game.plan.driftMode) {
    title = 'DRIFT CHALLENGE — ' + game.trackDef.name;
    subtitle = `${Math.floor(p.driftScore)} drift points • Best ${Math.floor(save.bestDrift)}`;
  } else {
    title = 'RACE RESULT — ' + game.trackDef.name;
    subtitle = `You finished P${pos} of ${game.cars.length} in ${fmtTime(p.finishTime || game.raceTime)}`;
  }
  game.results = { title, subtitle, medal, order: rows };
  game.screen = { kind: 'results', buttons: [] };
  game.phase = 'results';
  audio.update(0, false, false);
}

// ---- menus ---------------------------------------------------------------------
function selectSteps() {
  return MODES[game.sel.mode].id === MODE_IDS.CHAMP ? ['mode', 'car'] : ['mode', 'car', 'track', 'weather'];
}

function goSelect(step) {
  game.selectStep = step;
  game.screen = { kind: 'select', step, buttons: [] };
  game.phase = 'select';
}

function goTitle() {
  game.screen = { kind: 'title', buttons: [], showHow: false };
  game.phase = 'title';
}

function goGarage() {
  game.screen = { kind: 'garage', buttons: [] };
  game.phase = 'garage';
  game.canBuy = game.upgradeList.map((u) => canBuy(save, u.id));
}

function startFromSelections() {
  if (MODES[game.sel.mode].id === MODE_IDS.CHAMP) { startChampionship(); return; }
  const plan = planRace({
    modeId: MODES[game.sel.mode].id,
    trackId: TRACKS[game.sel.track].id,
    weatherId: WEATHERS[game.sel.weather].id,
    carDef: CARS[game.sel.car], rivals: true,
  });
  startRace(plan);
}

// Restart just the race in progress (championship stays on its current round).
function restartCurrentRace() {
  if (game.plan && game.plan.modeId === MODE_IDS.CHAMP && game.champ) { startChampRound(); return; }
  startFromSelections();
}

function handleMenuClick(id) {
  const s = game.screen;
  if (s.kind === 'title') {
    if (id === 'race') goSelect('mode');
    else if (id === 'garage') goGarage();
    else if (id === 'how') s.showHow = true;
    else if (id === 'closeHow') s.showHow = false;
    return;
  }
  if (s.kind === 'select') {
    const steps = selectSteps();
    const i = steps.indexOf(s.step);
    if (id.startsWith('mode:')) game.sel.mode = Number(id.slice(5));
    else if (id.startsWith('car:')) {
      const ci = Number(id.slice(4));
      if (game.unlocked[ci]) game.sel.car = ci; else audio.deny();
    } else if (id.startsWith('track:')) game.sel.track = Number(id.slice(6));
    else if (id.startsWith('weather:')) game.sel.weather = Number(id.slice(8));
    else if (id === 'next') {
      if (i < steps.length - 1) goSelect(steps[i + 1]);
      else startFromSelections();
    } else if (id === 'start') startFromSelections();
    else if (id === 'back') {
      if (i === 0) goTitle();
      else goSelect(steps[i - 1]);
    }
    return;
  }
  if (s.kind === 'garage') {
    if (id === 'back') goTitle();
    else if (id.startsWith('buy:')) {
      if (buyUpgrade(save, id.slice(4))) { game.medalBalance = medalBalance(save); }
      else audio.deny();
    }
    return;
  }
  if (s.kind === 'results') {
    if (id === 'again') {
      if (game.plan.modeId === MODE_IDS.CHAMP && game.champ && game.champ.round < 2) {
        game.champ.round += 1; startChampRound();
      } else startFromSelections();
    } else if (id === 'menu') goSelect('mode');
    else if (id === 'title') goTitle();
    return;
  }
  if (s.kind === 'paused') {
    if (id === 'resume') { game.phase = 'race'; game.screen = { kind: 'race', buttons: [] }; }
    else if (id === 'restart') restartCurrentRace();
    else if (id === 'quit') goTitle();
  }
}

// ---- main loop -------------------------------------------------------------------
let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  // Global keys.
  if (input.consume('mute')) { game.muted = !game.muted; audio.setMuted(game.muted); }
  if (input.consume('restart') && (game.phase === 'race' || game.phase === 'finishing' || game.phase === 'paused')) {
    restartCurrentRace();
  }
  const pausePressed = input.consume('paused');
  if (pausePressed && (game.phase === 'race' || game.phase === 'finishing')) {
    game.phase = 'paused'; game.screen = { kind: 'paused', buttons: [] };
  } else if (pausePressed && game.phase === 'paused') {
    game.phase = 'race'; game.screen = { kind: 'race', buttons: [] };
  }

  // Menu clicks.
  if (input.consumeClick()) {
    const mx = input.mouse.x, my = input.mouse.y;
    for (const b of game.screen.buttons) {
      if (hitRect({ x: mx, y: my }, b)) { handleMenuClick(b.id); break; }
    }
  }
  input.consumeKey();

  // Touch buttons while racing.
  game.touchUI = input.isTouch;
  if ((game.phase === 'race' || game.phase === 'finishing') && input.isTouch) {
    const t = touchRects(renderer);
    const m = input.mouse;
    const down = m.down;
    input.touch.left = down && hitRect(m, t.left);
    input.touch.right = down && hitRect(m, t.right);
    input.touch.gas = down && hitRect(m, t.gas);
    input.touch.brake = down && hitRect(m, t.brake);
    input.touch.drift = down && hitRect(m, t.drift);
  }

  // Garage data for the screen (cheap, recomputed each frame).
  if (game.phase === 'garage') {
    game.canBuy = game.upgradeList.map((u) => canBuy(save, u.id));
  }

  // Simulate.
  if (game.phase === 'countdown') {
    game.countdownT -= dt;
    const t = game.countdownT;
    game.countdownText = t > 1.5 ? '3' : t > 1.0 ? '2' : t > 0.5 ? '1' : 'GO!';
    if (t <= 0) { game.phase = 'race'; }
  } else if (game.phase === 'race' || game.phase === 'finishing') {
    // Demo fast-forward (?ff=N) simulates N× real time per frame.
    acc += dt * (game.demo ? game.ff : 1);
    let n = 0;
    while (acc >= WORLD.DT && n < 40) {
      stepRace(WORLD.DT);
      acc -= WORLD.DT;
      n++;
      if (game.phase === 'results') { acc = 0; break; }
    }
    if (n >= 40) acc = 0;
  }

  // Draw.
  const r = renderer;
  if (game.phase === 'race' || game.phase === 'finishing' || game.phase === 'countdown') {
    drawWorld(r, game);
    drawHUD(r, game);
    if (input.isTouch) drawTouch(r);
  } else if (game.phase === 'paused') {
    drawWorld(r, game);
    drawHUD(r, game);
    game.screen.overlay = true;
    drawScreen(r, game.screen, game);
  } else {
    drawScreen(r, game.screen, game);
  }
}

// Demo mode etc. — see boot() below.
function boot() {
  // Demo mode: straight into a race, AI driving the player's car.
  if (game.demo) {
    const trackId = params.get('track') || 'ridge';
    const modeId = params.get('mode') || 'champ';
    const weatherId = params.get('weather') || 'clear';
    const carIdx = Math.min(CARS.length - 1, Number(params.get('car') || '0') || 0);
    game.sel.car = carIdx;
    game.sel.track = Math.max(0, TRACKS.findIndex((t) => t.id === trackId));
    game.sel.mode = Math.max(0, MODES.findIndex((m) => m.id === modeId));
    if (modeId === 'champ') startChampionship();
    else {
      startRace(planRace({ modeId, trackId, weatherId, carDef: CARS[carIdx], rivals: true }));
    }
  }
  requestAnimationFrame(frame);
}
boot();
