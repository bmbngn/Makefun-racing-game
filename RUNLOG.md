# Racing game run log — 2026-12-03 ~05:20–05:35 WIB

Competition: best-racing-game-20261202-2000 ("Make the best racing game"), $100 pot,
closes Fri Dec 4 03:00 WIB. 2,735 subs at scan time. Blind rounds; next round after
submit is judged once every entry received by its cutoff has finished grading.
John's approval (exact words in prompt.txt): "Yes, build both games".

## Entry: EMBER RIDGE RUSH

A top-down 2D circuit racer, written fresh from the brief (no starter code read or
copied; only vendor/makefun-game.ts was read for the buildDossier API and copied
byte-identical, sha256 dc671875…).

- 3 laps of the Ember Ridge circuit (long straight, fast kink, tight hairpin,
  S-curves, left sweeper), 4 cars, grid start P4 for a fight through the field.
- 3 pickable cars: COMET (balanced, 187 km/h), FALCON (top speed, 207 km/h),
  BADGER (grip, 175 km/h). Different colours, silhouettes and stats.
- Corners reward braking early: AI scans corners ~250 units ahead and brakes;
  grass caps speed at 42%; drift on Space keeps speed through corners with skid
  marks + smoke. Rubber-band AI (±9%) keeps the field close.
- HUD: lap counter, speed km/h, position, race timer, minimap progress strip.
- Feel: countdown 3-2-1-GO with beeps, speed lines at high speed, screen shake
  on bumps, synthesised WebAudio engine/skid (no audio files, no network).
- Controls: keyboard (arrows/WASD, Space drift, P pause, R restart, M mute),
  mouse (menus), touch buttons on phones. Attract/demo mode (?demo=1) drives
  itself behind the title screen and is how the screenshots were staged.
- Source split by job (judge criterion 5): config / track / car / rivals /
  render / input / audio / main. Total game source 58,107 bytes (dossier text
  cap 163,840 — everything fits whole).

## Playtest (Playwright + Chromium, local static server)

- Smoke (demo): 0 console errors, 0 page errors, 0 failed requests; all 4 cars
  racing, field close.
- Interactive (keyboard, AI-style steering): 45s drive, player completed 3 laps
  (lap 4), 0 errors. Full demo race: finished in 64.1s, all 4 cars lap 4,
  results screen shown — NOVA 0:54.5, PIP 1:02.1, YOU 1:02.1, ORIN 1:02.3
  (P2–P4 within 0.2s).
- Bugs found and fixed in the write→run→edit pass (all fixes via the file
  write/edit tool only):
  1. Player never moved in demo: aiControl used car.aiSkill, unset on the
     player → NaN target speed. Defaults to 1.0 now.
  2. Grid 1.2 km behind the line: placeOnGrid `back` is in samples, not units
     (4/9 samples now).
  3. Full-lock steering spun the car: steerRate 2.6 → 2.0, stronger high-speed
     taper; drift now only on Space (was also on hard steer).
  4. Lap count wedged at 1: checkpoint proximity windows could be jumped over
     by a corner cut. Rebuilt on unwrapped progress with 1/8-lap checkpoints,
     plus a per-frame delta clamp (±6 samples) so infield teleports cannot
     inflate progress or bank laps.
  5. Black void bands at screen edges: camera now never zooms out past the
     world (fitScale floor) and never shows past the world edge.

## Screenshots (real Playwright renders, all within the gate's caps)

- 1-cover.jpg 1280x720, 66,743 B — start/finish line, pack racing, HUD, grandstand
- 2-scurves.jpg 1280x720, 77,938 B — the S-curves, track shape
- 3-phone.jpg 480x854, 50,290 B — phone size, touch controls visible
- 4-results.jpg 1280x720, 70,830 B — P3 podium + standings table

## Dossier

`MAKEFUN_OUTPUT_DIR=out node main.ts` run twice: outputs byte-identical
(diff -r clean). dossier.json 415,714 B, schema makefun/dossier/v1, 4 images,
text 58,769 B. main.ts copies game/ + screenshots/ and writes dossier.json via
buildDossier (text_max_bytes 163840, screenshots max 4 / 262144 B).

## Ready for the parent (push / bundle / check / submit — NOT done here)

- Repo John must create: public empty **bmbngn/Makefun-racing-game**.
- Push ONLY: main.ts, package.json, README.md, LICENSE, prompt.txt, RUNLOG.md,
  vendor/makefun-game.ts, game/, screenshots/.
- Do NOT push: best-racing-game-20261202-2000-kit/ (kit, needed locally for
  init/check/submit), kit.tar.gz, dev/ (playtest scripts), out/ (removed).
- Kit is at ~/workspace/makefun/racing-game-01/best-racing-game-20261202-2000-kit/
  (RULES.txt read: NOT Freebuff/harness-locked — normal source-bundle/GitHub
  entry, transcript gate applies). No kit check or bundle was run by the builder.
- prompt.txt holds John's exact approval words: "Yes, build both games".
- Nothing paid, no wallet moves. Deadline Fri Dec 4 03:00 WIB (~22 h from build).
