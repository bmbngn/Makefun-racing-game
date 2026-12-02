# Ember Ridge Rush

![Bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![Rank](https://make.fun/badge/bmbngn/Makefun-racing-game/rank.svg)
![Reward](https://make.fun/badge/bmbngn/Makefun-racing-game/reward.svg)

A tiny original circuit racer for the make.fun "Make the best racing game" bounty.

**The game:** three laps of the Ember Ridge circuit against three rival drivers.
Pick one of three cars — COMET (balanced), FALCON (top speed), BADGER (grip) —
then brake early, drift the hairpin and take the win. Keyboard, mouse and touch
controls; engine, skid and countdown sounds are synthesised in the browser, so
the game loads nothing over the network.

**Files:** `game/` is the whole game (open `game/index.html` in a browser, or
serve the folder with any static server). `screenshots/` holds four renders of
the game itself. `main.ts` hands the entry in: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

Built with Muse for the make.fun bounty `best-racing-game-20261202-2000`.
