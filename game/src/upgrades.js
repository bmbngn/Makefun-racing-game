// upgrades.js — the garage. Medals earned in races are currency: spend them
// on ENGINE, GRIP and TYRES upgrades (each up to level 3) that make the
// player's car faster in every mode. Three gold medals unlock the WRAITH,
// the wildcard car. Everything persists in localStorage so progress survives
// a page reload; a fresh browser starts with nothing.

import { UPGRADES, CARS } from './config.js';

const KEY = 'ember-ridge-rush-v2-save-v1';

export function emptySave() {
  return { medals: { gold: 0, silver: 0, bronze: 0 }, upgrades: {}, bestLaps: {}, bestDrift: 0, races: 0, wins: 0 };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySave();
    const s = JSON.parse(raw);
    const base = emptySave();
    return {
      medals: { ...base.medals, ...(s.medals || {}) },
      upgrades: { ...(s.upgrades || {}) },
      bestLaps: { ...(s.bestLaps || {}) },
      bestDrift: s.bestDrift || 0,
      races: s.races || 0,
      wins: s.wins || 0,
    };
  } catch {
    return emptySave();
  }
}

export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ }
}

// Total medal count (gold = silver = bronze = 1 coin each for spending).
export function medalTotal(save) {
  return save.medals.gold + save.medals.silver + save.medals.bronze;
}

// Medals already spent on upgrades.
export function medalsSpent(save) {
  let spent = 0;
  for (const u of UPGRADES) spent += (save.upgrades[u.id] || 0) * u.cost;
  return spent;
}

export function medalBalance(save) { return medalTotal(save) - medalsSpent(save); }

export function upgradeLevel(save, id) { return save.upgrades[id] || 0; }

export function canBuy(save, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return false;
  return upgradeLevel(save, id) < u.max && medalBalance(save) >= u.cost;
}

export function buyUpgrade(save, id) {
  if (!canBuy(save, id)) return false;
  save.upgrades[id] = upgradeLevel(save, id) + 1;
  storeSave(save);
  return true;
}

// Record a finished race: medal, best lap, wins. Returns the medal earned.
export function recordRace(save, { medal, trackId, bestLap, driftScore, won }) {
  if (medal && medal !== 'none') save.medals[medal] = (save.medals[medal] || 0) + 1;
  if (trackId && bestLap && isFinite(bestLap)) {
    const prev = save.bestLaps[trackId];
    if (!prev || bestLap < prev) save.bestLaps[trackId] = bestLap;
  }
  if (driftScore && driftScore > save.bestDrift) save.bestDrift = driftScore;
  save.races += 1;
  if (won) save.wins += 1;
  storeSave(save);
  return medal;
}

// Is the WRAITH unlocked? Needs `unlockGolds` gold medals in the bank.
export function isUnlocked(save, carDef) {
  if (!carDef.locked) return true;
  return save.medals.gold >= (carDef.unlockGolds || 3);
}

export function wraithDef() { return CARS.find((c) => c.id === 'wraith'); }
