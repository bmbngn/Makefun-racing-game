// modes.js — the three ways to race, and what a result earns.
// CHAMPIONSHIP runs all three tracks in order and totals points 10-8-6-4-2-1.
// TIME TRIAL is solo against the clock: beat the track par for gold.
// DRIFT CHALLENGE scores every slide over three laps. Every mode hands out
// a medal; medals buy upgrades and unlock the WRAITH (see upgrades.js).

import { CHAMP_POINTS, TRACKS, DRIFT_MEDALS } from './config.js';

export const MODE_IDS = { CHAMP: 'champ', TRIAL: 'trial', DRIFT: 'drift' };

// A race plan: which track, which weather, how many laps, who is on the grid.
export function planRace({ modeId, trackId, weatherId, carDef, rivals }) {
  const track = TRACKS.find((t) => t.id === trackId);
  return {
    modeId, trackId, weatherId,
    laps: track.laps,
    solo: modeId === MODE_IDS.TRIAL,
    driftMode: modeId === MODE_IDS.DRIFT,
    track, carDef, rivals,
  };
}

// Championship order: ridge, harbour, switchback — fast to technical.
export function champOrder() { return ['ridge', 'harbour', 'switchback']; }

// Points for a finishing position (1-based). Out of the points table = 0.
export function pointsFor(position) {
  return CHAMP_POINTS[position - 1] || 0;
}

// Medal for a race finish. Championship / normal race: by position.
// Time Trial: by best lap against par. Drift: by total drift score.
export function medalForResult({ modeId, position, bestLap, par, driftScore }) {
  if (modeId === MODE_IDS.TRIAL) {
    if (!bestLap || !isFinite(bestLap)) return 'none';
    if (bestLap <= par) return 'gold';
    if (bestLap <= par * 1.08) return 'silver';
    if (bestLap <= par * 1.18) return 'bronze';
    return 'none';
  }
  if (modeId === MODE_IDS.DRIFT) {
    if (driftScore >= DRIFT_MEDALS.gold) return 'gold';
    if (driftScore >= DRIFT_MEDALS.silver) return 'silver';
    if (driftScore >= DRIFT_MEDALS.bronze) return 'bronze';
    return 'none';
  }
  if (position === 1) return 'gold';
  if (position === 2) return 'silver';
  if (position === 3) return 'bronze';
  return 'none';
}

export const MEDAL_LABEL = { gold: 'GOLD', silver: 'SILVER', bronze: 'BRONZE', none: 'NO MEDAL' };
export const MEDAL_COLOR = { gold: '#ffd23c', silver: '#cfd8dc', bronze: '#e09a5a', none: '#8a8f98' };

// Sort cars into race order: finished cars by finish time, then by lap and
// progress (lapDist). Returns a new array, best first.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.lapDist - a.lapDist;
  });
}

// Championship standings: [{ name, color, points, wins }] sorted best first.
export function champStandings(results) {
  const table = new Map();
  for (const race of results) {
    for (const row of race.order) {
      const key = row.name;
      if (!table.has(key)) table.set(key, { name: row.name, color: row.color, points: 0, wins: 0 });
      const e = table.get(key);
      e.points += pointsFor(row.position);
      if (row.position === 1) e.wins += 1;
    }
  }
  return [...table.values()].sort((a, b) => b.points - a.points || b.wins - a.wins);
}
