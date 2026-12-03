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

## Submission — 2026-12-03 ~06:58 WIB — SUBMITTED
- First submit refused HTTP 422 repo_readme: README rank/reward badge URLs missed the competition-slug segment (builder wrote /badge/bmbngn/.../rank.svg; correct is /badge/<slug>/bmbngn/.../rank.svg) and no bounty-page link. Fixed README (linked badges + bounty link), pushed via push-files (commit 7866e92555e3200914c02c4261e121246dae7c54). Refusal did not count against entries.
- Second submit refused HTTP 422 run_completes: grader ran `node /bot/main.ts` from cwd `/`; main.ts used process.cwd() so cpSync looked for /game and exited 1. Reviser 349f7430 fixed main.ts to resolve paths from import.meta.url (3 lines), verified with a read-only grader simulation from cwd / (exit 0, dossier.json written) and byte-identical work-dir re-runs. Pushed via push-files (commit a24261cef43db529467f8f100fffc19a9a548498). Re-bundled builder+reviser sessions --no-family (bundle sha256 0f972d2f03ea9d8fee8682569543711431337f50a1c636a4ad3b0fda6073a71b, 232,485 bytes, 2 usage rows). Kit check on new commit: 14 passed / 0 failed (main.ts 8 authored lines).
- SUBMITTED: submission 01a2392b-b750-776a-a6fe-0bb09b8dc8f8, claim AF-ZM4BK-76D2A-JDRW3-EDA3X, commit a24261cef43db529467f8f100fffc19a9a548498. Live-verified via makefun status: checks passed, escrow open, counts from round 1 of 4 (next round cutoff 2026-12-03T02:00:00Z). Registry updated to entered.
- LESSON: main.ts entrypoints must NEVER use process.cwd() — the grader runs from cwd / with the repo read-only at /bot. Always resolve repo files from import.meta.url. (Word game's main.ts already did this.)

## Revision — depth rebuild, 2026-12-03 ~10:17 WIB (John: "Yes, rebuild Ember with depth")

Why: v1 was a one-pass build (~40 min) with 3 cars / 1 track; MOTHFLAME (6,125/6,854) and SUNPATCH (2,026/6,503) were screened out with 0 judge matches — thin single-mechanic games never reach a judge. New focus rule: games = max resources, depth-first.
Mechanics (verified from RULES.txt): the contest counts ONE entry — your latest, or one picked as final. Each round judges the latest entry received by its cutoff IF its grade finished when judging begins. Round cutoffs (UTC Dec 3): 02:00 / 08:00 (= 15:00 WIB) / 14:00 / 20:00 (= Dec 4 03:00 WIB close). Round 1 judged (4,221 ranked, board hidden). TARGET: submit the revision before the 15:00 WIB round-2 cutoff with its grade finished, so round 2 judges the NEW entry; otherwise rounds 3–4. Safety valve (verified: `makefun final <slug> [<submission_id> | --clear]` exists): the ORIGINAL submission 01a2392b-b750-776a-a6fe-0bb09b8dc8f8 can be picked back as final if the revision turns out worse.
Constraints: push-files CANNOT delete files — the new game MUST reuse the exact old paths (game/index.html, game/src/audio.js, car.js, config.js, input.js, main.js, render.js, rivals.js, track.js); new files are additions only. Screenshots are binary — push-files rejects them; they go into screenshots/ via a browser task (parent) as last time, then bundle/check/submit run against the commit that includes them.
Builder 1 (fd4daa30) dispatched ~10:17 WIB to ~/workspace/makefun/racing-game-02/ — fresh build, 6 cars / 3 tracks / 3 modes / weather / medals, ≥5 thinking turns, write→run→edit, import.meta.url only, screenshots via Playwright, dossier byte-identical. Second builder pass to follow.
- Builder 1 DONE ~10:38 WIB: v2 complete, ~95 KB source, 13 files. 6 cars (COMET/FALCON/BADGER/DART/EMBER/WRAITH locked behind 3 golds), 3 tracks (Ember Ridge, Harbour Lights, Switchback Pass), 3 modes (Championship/Time Trial/Drift Challenge), weather clear/rain/fog, medals buy Engine/Grip/Tyres upgrades in Garage. Playtest green: interactive 3 laps P3 bronze, demo race P1 gold, menu flow all 0 errors. Dossier byte-identical, 505,556 B, text 94,275 B (all 13 files fit whole). Grader simulation from cwd / exit 0. Screenshots: 1-cover 88,186 B, 2-harbour-rain 95,987 B, 3-phone-drift 62,376 B, 4-results 59,244 B. Known weaknesses for pass 2: (1) cover shows only 2–3 cars, (2) demo AI rarely drifts visibly, (3) championship finishing grace up to 12 s, stragglers show Lap 3/3 not a time, (4) fog wash greys the frame, (5) audio never heard by a human (headless). Do NOT push: node_modules/, package-lock.json, dev/, out/, out2/.
- Builder 2 DONE ~10:51 WIB: all 6 fixes landed + re-verified. (1) Grid rows 5→17 samples apart, cover re-taken at 4200 ms — 5–6 cars in a real pack. (2) AI drift latches for whole corners (0.7 entry roll, 4 s cap), steer-floor flicker fixed, driftScoreRate 42→50, thicker/darker skid marks, more smoke — demo drift 61→466 pts/29 s (7.6×), chains to 3.7 s, mult x3; DRIFT_MEDALS recalibrated to 5000/3000/1500. (3) Grace 12→5 s, stragglers +25% target speed, simulated finish times — results show times for all six cars (1:59.0–2:14.9). (4) Fog vignette 0.42→0.28 alpha, wider open, brighter centre dashes. (5) Audio graph verified in headless (44.1 kHz, engine 118→205 Hz, mute/unmute works, 0 errors) — still never heard by a human. (6) Polish: title subtitle quantifies content ("6 cars • 3 tracks • 3 modes • rain & fog • upgrades • medals"), drift HUD widened, touch hint wording, "1 pt" fix. Re-verification green: demo race 32.8 s P1 gold, interactive FALCON championship P5 2:13.8, menu flow clean. Dossier byte-identical, 502,739 B. Grader sim from cwd / exit 0. Screenshots re-taken (58–91 KB), inspected by eye.
- Coordinator pipeline ~11:00–11:22 WIB: usage rows pulled from muse.db (2 rows) → ~/workspace/makefun/racing-game-02/muse-usage.jsonl (model ipnext/avocado-5.17-v9, as all prior builders). Text files copied racing-game-02 → racing-game-01 (20 paths, 169,848 B total), diff-verified identical, badges checked (slug form), main.ts runs exit 0 in racing-game-01. Remote game/src/ at head a24261ce holds exactly the 8 old files — 4 new files (modes.js, tracks.js, upgrades.js, weather.js) are clean additions; remote head unchanged, no divergence. Manifest at /tmp/racing-v2-manifest.
- PUSH BLOCKED ~11:22 WIB: push-files approval TIMED OUT (approval_expired) — nothing was pushed. The card may remain available for a future attempt; otherwise a retry fires a fresh card. DO NOT re-push blindly — needs John's tap. After the push lands: (1) browser-task upload of the 4 v2 screenshots to screenshots/ (same names), (2) clone repo, bundle, check, submit (resume commands in the coordinator's report).
