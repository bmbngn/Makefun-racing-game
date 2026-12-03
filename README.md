# Ember Ridge Rush v2

![Make.fun badge](https://make.fun/badge/best-racing-game-20261202-2000.svg)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/bmbngn/Makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/bmbngn/Makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D circuit racing game, built for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Static files only — no build step, no network, no libraries. Open `game/index.html` in a desktop browser and race.

## What it is

**6 cars, all different.** COMET (balanced), FALCON (top speed, 214 km/h), BADGER (grip), DART (acceleration), EMBER (drift) and the WRAITH (wildcard — 222 km/h, almost no grip, unlocked with 3 gold medals). Each has its own silhouette, colour, stats and handling.

**3 tracks.** Ember Ridge (fast ridge circuit: long straight, kink, hairpin, S-curves, sweeper), Harbour Lights (tight street circuit with a chicane and walls on both sides) and Switchback Pass (mountain hairpins — grip and acceleration beat top speed).

**3 modes.** Championship (3 races, points 10-8-6-4-2-1, standings and a podium), Time Trial (solo against the clock, beat the par lap for gold) and Drift Challenge (three laps, every sideways metre scores, chain drifts for a multiplier).

**Weather that changes the race.** Clear, rain (grip −18%, longer braking) and fog (you can barely see the next corner). Championship races roll their own weather.

**Medals and upgrades.** Gold, silver and bronze medals from every race are currency in the Garage: buy Engine, Grip and Tyres upgrades (3 levels each) and unlock the Wraith. Progress saves in the browser.

## Feel

3-2-1-GO countdown with beeps, speed lines at high speed, drift on Space with skid marks and smoke, screen shake on bumps and off-track, synthesised WebAudio engine and skid sounds (no audio files). Corners reward braking early — a red BRAKE! warning fires when you carry too much speed in, and rubber-band AI keeps the whole field close for a full race.

## Controls

- **Keyboard:** arrows / WASD to drive, Space to drift, P pause, R restart, M mute
- **Mouse:** all menus
- **Touch:** on-screen buttons on phones
- **Demo:** open `game/index.html?demo=1` for a self-driving attract race (`?track=harbour&weather=rain&mode=drift` also work; `?ff=4` fast-forwards the demo)

## Structure

Source is split by job under `game/src/`: `config` (cars/tracks/modes/weather), `tracks` (circuit shapes), `track` (spline + progress + corner scanning), `car` (physics), `rivals` (AI + rubber band), `weather`, `modes` (race plans + medals), `upgrades` (garage + saves), `input`, `audio`, `render`, `main` (state machine + race flow). Plain Canvas 2D, ES modules, no dependencies.

## Handing it in

`main.ts` at the repo root copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Original names, art and sounds only.
