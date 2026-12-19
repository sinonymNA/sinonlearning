# Classroom Arcade acceptance checklist

- [x] CHRONO guest journey from the garage through all five discoveries and the filed ACE response (browser-tested).

Legend: [x] implemented AND verified (see ARCADE_TESTS.md for how) · [~] implemented, verification partial · [ ] not done.

## Platform & integration
- [x] Arcade homepage `/arcade`, host `/arcade/host`, join `/arcade/join`, live room `/arcade/room/[code]` (+ `/host` dashboard, `/projector`), collection `/arcade/characters`, shop `/arcade/shop`, teacher content `/arcade/content`, private developer lab `/arcade/test-lab`.
- [x] Reuses existing Next.js App Router, Margins accounts (teacher/student roles), PostgreSQL helpers (`lib/db.ts` + new `transaction()`), node-runtime in-memory room pattern from `/api/suspect`. No new runtime dependencies. Linked from Classroom Tools and the footer.
- [x] Existing site pages still build and respond (200): `/`, `/tools`, `/margins/login`, `/dash`; `npm run build` passes.
- [x] Real multiplayer, server-authoritative: state/timers/scores live on the server; clients poll (650–1000 ms) and send validated actions. Transport trade-off documented in README (no WebSocket: Next route handlers cannot upgrade; see "Known limitations").
- [x] Six-character room codes (unambiguous alphabet), nickname + avatar join, live lobby, reconnection (id+token in localStorage; host by account), late-join rule (wait for next game; teacher can disable), automatic grouping, final results, solo and optional team scoring (2–6 teams).
- [x] Capacity 40 (target 35). 35-player in-process sessions and a 35-client HTTP load test complete all five games.

## Games
- [x] Hot Potato: groups of ≤7, random transfer never to self/previous holder, hidden fuse, 3 hearts, real 264k-word dictionary with server validation, repeats rejected, sequences verified to have many answers, ghost participation (cool the potato), reactions, overheat animation, vocab support.
- [x] Quick Draw: shared compact-stroke canvas, pen/eraser/8 colors/4 sizes/clear, touch+mouse, cursor-based incremental sync, secret word never sent to guessers, speed scoring, artist scoring, automatic rotation, hints, close-guess feedback.
- [x] Last One Standing: 35→20→10→5→2→1 ladder, server-side advancement, 250 ms tie window with fair random draw, nobody-correct re-ask, sudden-death finale, consolation competition, platform with falling avatars, teacher questions.
- [x] Telephone: draw 45 s / describe 20 s / draw 45 s, derangement-style chain assignment (nobody gets own chain after stage 1), shared canvas engine, animated reveal of full chains, funniest-chain vote, participation points.
- [x] Imposter: groups of 4–5 (35 → seven × five), exactly one imposter, private roles, 10 s ask / 20 s simultaneous hidden answers / 5 s reveal, every player asks once, fallback questions, "No answer.", disconnect-safe, 15 s vote (no self vote, hidden until close), runoff, 10 s final guess, table UI, scoring.
- [x] Per-game durations measured with bots: HP ≈ 2.4 min, LOS ≈ 1.9 min, QD ≈ 3.5 min (35 players, real-time), Telephone ≈ 3.9 min, Imposter ≈ 4.0 min.

## Teacher & party
- [x] Dashboard: code, player count, game picker, playlist order, content set, scoring mode, late-join rule, start, pause/resume, skip, remove player, end, live leaderboard, projector mode (no private roles/answers).
- [x] Arcade Party: intro → play → results → leaderboard → next game, normalised cumulative scores (per-game points scaled to ≤1000 vs. the game's best / par), final podium, game winners, team board.

## Progression & content
- [x] Coins separate from points; awarded server-side to signed-in players only (≥3 players, 150/session cap, idempotent per game); 12 original characters (5 rarities); four packs (Starter 40, Classic 100, Super 250, Legend 600) with published odds per pack; atomic, duplicate-safe pack opening (row lock + request-id idempotency); guests can play but cannot keep coins; delete-my-data.
- [x] Teacher content sets (questions, vocab, draw prompts, telephone prompts, secret words), manual entry, CSV import, per-game compatibility check, built-in defaults, reuse of existing Game Shows (Race/Memory/Wheel import).
- [~] Visual/sound polish: CSS/SVG/Canvas only; WebAudio sfx with mute and reduced-motion toggle. Verified by screenshots in Chromium (desktop + 390 px phone). Audio itself is not machine-verifiable; no real Chromebook/Safari/Firefox runs.

## Developer lab & tests
- [x] Lab: create test room, up to 39 bots + 1 real player, pick game/behavior (smart/average/sloppy/afk/chaotic/mixed), start/pause/skip/end, disconnect/reconnect bots, game log, scores, metrics; every call re-authorised server-side (signed-in teacher required).
- [x] Game-specific bots act only through `room.act()` (same validation as students).
- [x] Separate network load script `scripts/arcade-load-test.mjs` (independent HTTP clients, not objects in one browser).
- [x] Automated tests (89 unit/integration), browser e2e scripts, account/PostgreSQL integration script, production build.

## Safety
- [x] Private room codes, teacher auth, nickname filter, text moderation + PII blocking, teacher remove, rate limiting (join/act/create/draw), server-side validation, private role delivery, no chat/DMs/public profiles, minimal data (nickname in memory only; account link only for coins), rooms auto-deleted (4 h idle / 30 min after end), delete-my-data. No compliance claims; needs school review.

## Accounts & solo (added)
- [x] Username + password arcade accounts (no email/real name), hashed session tokens, delete-account, rate limits.
- [x] Solo practice vs bots for all 5 games, 3 difficulties, placement coins x difficulty, 150/day cap, guests earn nothing.
- [ ] True solo modes (see ARCADE_SOLO_IDEAS.md): Potato Rush, Streak Climb, Daily Challenge - brainstormed, not built.

## Session 3 additions
- [x] Second chance in Last One Standing: knocked-out players keep answering; 2 correct in a row puts them back on the platform (never into the finale, capped per game).
- [x] Piggy Bank (6th game): nobody is eliminated; answer for coins, then pick SAFE / SPICY (steal) / WILD (jackpot, steal from leader, swap, oops; unlocked by a right answer); shields; heist feed; awards.
- [x] Teachers can add/remove practice bots in a normal room (lobby only, max 40 players, bots never earn coins).
- [x] Quick chat: curated jokes/cheers/emoji + per-game phrases, pop-ups on every screen incl. projector, cooldown, teacher on/off. No free-text chat by design.
- [x] More drawing time: Quick Draw 55 s per turn (4 turns), Telephone 75 s / 25 s / 75 s.

## Imposter pacing change (owner request, overrides the original 10/20/5 s spec)
Timers are now role 6 s, ask 20 s, answer 30 s, answers shown 10 s, vote 20 s (runoff 12 s), final guess 15 s. The asker can click one of six private preset questions (shuffle up to 3 times) or type their own; fallback questions still cover silence. A typical 5-player group now takes ~5-6 minutes if everyone uses the full time.

## Drawing + icons
- [x] Paint bucket fill in Quick Draw and Telephone (one shared tool: protocol segment t=3, validated, capped at 60 fills/drawing, flood-filled identically on every client).
- [x] Uploaded-image characters supported (`IMG(...)` in `characters.mjs`, files in `public/characters/`), documented in ARCADE_ICON_GUIDE.md. No custom icons have been added yet.

## Packs (rebalanced, cheaper)
- [x] Four packs: Starter 40 (78/18/3.5/0.5/0 %), Classic 100 (60/26/10.5/3/0.5), Super 250 (no commons: 0/55/33/10/2), Legend 600 (rare+: 0/0/55/37/8). Odds per rarity and per character are shown per pack; shop has a pack picker; the free demo has the same picker. Old 150-coin pack replaced (existing `basic` id kept, now "Classic" at 100).

## Snack Squad (second character set) + Snack Pack
- [x] 16 new hand-built food mascots (7 common, 4 uncommon, 3 rare, 1 epic, 1 legendary): Pickle Pete, Fry Guy, Toasty, Cheddar, Sunny Egg, Berry, Popper, Taco Tina, Boba Bean, Slice, Nori, Dazzle (donut), Cone-y, Bruno (burger), Cupcake Queen, Sundae Supreme.
- [x] Snack Pack (120 coins, 55/28/12/4/1 %): a specialty pack that drops ONLY Snack Squad; every other pack never drops them. Collection page groups characters by set with per-set progress. Next set idea: Classroom Crew.

## Teacher gift button
- [x] "🪙 Give 100 coins" on the host dashboard: pays every signed-in student currently in the room (guests and bots skipped). Safeguards: host only, max 3 gifts per session, 300 gift-coins/day per student, one payment per press per student. Students see a toast and the coins appear in their wallet.

## Retro Gridiron (solo pixel football)
- [x] Engine: 8-play playbook with formations + waypoint routes, real-time route running, man/zone/blitz defence, pass rush, QB throw with lead solver, catch/drop/deflection/INT/sack, lateral-only carry, tackles/broken/missed, blockers, OOB/TD (`arcade-server/gridiron/`, unit-tested).
- [x] Rules: downs, first downs, TD/XP/FG/punt/safety, clock, quarters, halftime, final; Quick Play (4 quarters) and Two-Minute Drill; CPU drives simulated with play-by-play.
- [x] Client: pixel field with scrolling camera, route overlays, A-D targets + keyboard, left/right steering (pad, keys, touch), HUD scoreboard, play select, 4th-down choice, FG timing meter, pause/restart/exit, results; landscape + portrait.
- [x] Arcade integration: `/arcade/gridiron` (immersive), Solo hub card, no new backend.
- [x] Browser-verified in headless Chromium: full Two-Minute Drill to FINAL, FG + punt flows, steering, desktop/tablet/phone layouts, no console errors.
- [ ] Not verified: physical phones/tablets, audio by ear, long-run feel/balance with human players. Not built: interception returns, penalties, fumbles, 2-point tries, defence control.

## Abyss themed dives
- [x] Five themed modes (movies, sports, music, TV, games) with 58 new themed prompt banks (also added to the general pool: 300 prompts), a themed run mode in the engine + API, per-theme best scores and pearls.
- [x] Five original animated pixel scenes + a rolling fish-bowl vehicle, themed HUD labels/units, Themed Dives sheet on the Abyss home.
- [x] Ocean polish: sea creatures, reaction bursts, speed lines.
- [x] Browser-verified: a full themed dive and a daily dive on a phone viewport, no console errors.
- [ ] Not verified: physical phones, human review of the new answer lists, rarity tuning from real play data.

## Dacula Dash (turn-based trivia board game)
- [x] Hand-traced Dacula board (from user reference screenshots) with explicit junction connectivity, 67 movement spaces, six checkpoints + school; all reachable both ways (tests).
- [x] Server-authoritative turn engine: dice, route validation, wedges (one per category), final question, events (green light / shortcut / construction), catch-up, 75% home-stretch bell, 20-minute cap with defined ranking, idle/disconnect auto-play, host skip, boards of <=6.
- [x] 182 original questions + validated CSV/JSON teacher import (module + tests).
- [x] Pixel-art map client (pre-rendered map, cars, wedge pins, route preview, dice, question card, intro/finish overlays), integrated with rooms, bots, solo practice, catalog, chat phrases.
- [x] Simulations (2/4/6 players x 3 accuracies), 40+ new tests, browser runs at desktop and phone size.
- [x] OSM importer (retryable, provenance, GeoJSON) tested on a synthetic fixture; not run against real OSM (network refused).
- [ ] Not done / unverified: real OSM geometry, verified school address, three requested landmarks (substituted), teacher upload UI, host minutes UI, physical-device and audio checks, a full human match in a browser. See ARCADE_DACULA.md.

- [x] Abyss AP World History Time Dive (verified by tests + guest playthrough; content needs teacher review)

## Rift Runner (arcade racer)
- [x] Pure-ESM physics, track, AI and race engine with 12 tests (handling targets, no spins, clean AI laps, determinism).
- [x] CC0 asset pipeline (Poly Haven sky, textures, scans) with credits; procedural original GT car.
- [x] Renderer: IBL sky, sun shadows, road/kerb/terrain shaders, chunked instanced scenery, particles, High/Ultra post.
- [x] Game: race vs 5 rivals, time trial vs saved ghost, garage paints, settings, pause, results, touch/gamepad/keyboard, hub entry.
- [x] Browser-verified (SwiftShader): rift-e2e 33 checks at desktop and phone size; build clean.
- [ ] Not verified: real-device fps, real phone feel, sound on real speakers. Not built: rift gates, more tracks, daily track, class ghosts.
- [x] Rift Phase 1 (tilt steering, slipstream, near miss, perfect start, shift/backfire sound, vibration, scuffs): 16 engine tests, 47-check e2e. [ ] Real-phone tilt feel not verified.
- [x] Real car model (Khronos Car Concept, CC-BY, logos stripped) with hi/lo LODs, plus CC0 pit-lane props; e2e 47/47.
- [x] Rift Phase 2: Class Grand Prix room game (server referee, ghosts, projector map): 6 server tests, 13-check browser e2e. [ ] Not tried with a real class on school Wi-Fi.
- [x] Rift Phase 3: Bomb Tag, Elimination, Drift Attack, Getaway, Daily Run (pure `modes.mjs`, 7 tests, e2e plays each mode). [ ] Daily Run class leaderboard and Answer Gates not built; balance only tuned with AI drivers.
- [x] Rift Phase 4: Neon Harbor + mirror/reverse layouts, rift gates into a neon night city, 3 car bodies with their own handling, liveries/finishes, earn-only unlocks, best-lap replay, photo mode (`riftWorld.test.mjs` 7 tests, e2e Phase 4 section). [ ] Real-device fps in the neon world and real-player feel of the bodies not verified.
- [x] Rift Downtown (Phase 5): city track with skyscrapers, street grid, elevated highway, 11 signalised junctions, civilian + cross traffic (pure `traffic.mjs`, `riftTraffic.test.mjs` 11 tests); Getaway always in Downtown with police light bars, siren, +100 per red light; LOOK BACK button (click/hold/B) and a rear-view mirror (Medium+); `rift-e2e.mjs` city checks. [ ] Real-device fps downtown and real players' feel of city Getaway not verified (balanced with AI drivers only).
- [x] Rift full upgrade:
  - World art: procedural sandstone buttes, hoodoos and boulders replace the crate-like scaled scans; contact shadows on every tier.
  - Menus: title rail with Career, track and next-unlock cards; track picker with drawn maps and layout chips; docked garage with stat bars; results with medal colours and the singular wording fix.
  - Career tour: 12 events in 4 cups, 3 star goals each (`career.mjs`, `riftCareer.test.mjs` 4 tests).
  - Race presentation: title card, countdown camera sweep, slow-motion trackside finish shot with letterbox.
  - Verified by `rift-e2e.mjs` Career section and screenshots at 1366x768 and Pixel 7.
  - [ ] Not verified: star targets with real players (Drift Attack targets are guesses), real-device fps.
- [x] Rift Long Haul: truck delivery mode on the new Mesa Interstate route (7.8 km, desert town + freeway, 5 stops, speed cameras): rig with a kinematic trailer and jackknife, seeded 3-job shifts, docking on pads, cargo condition, fines, pay and stars (`haul.mjs`, `riftHaul.test.mjs` 12 tests); job HUD, limit sign, side mirror, beacon, horn, diesel sounds, results and logbook in `game.js`; browser-checked with screenshots at High, Low and phone size.
- [x] Rift Long Haul driver's seat: cab interior with a turning wheel and a lit gauge cluster, two live door mirrors, a dash phone sat-nav (turn-by-turn from `haulNav`, heading-up map, speed vs limit, notifications, browser speech), a clear windscreen (job card/minimap/speedo/limit/LOOK BACK gone), VIEW button; steering help (lane hold) and cruise control in `haulAids` (`riftHaul.test.mjs` 15 tests); tilt CENTER no longer covers LOOK BACK. Checked in screenshots at 1366x768 and 844x390 and by `rift-e2e.mjs`.
- [ ] Long Haul driver's seat on a real phone: frame rate with the door mirrors on Low, the speech voice and iOS speech priming.
  - [ ] Not verified: deadlines, damage rates and star lines with real players (tuned with the test pilot only); real-device fps on the route.
- [x] Pip Pop (dice merge, from a teacher prototype): pure engine with 17 tests (prototype bugs fixed: game over before merges, half-merged dominoes, ending with a full hammer), seeded Daily Roll, hold, hammer, gems and booms, keyboard play, a hub entry on the Chill shelf; `pippop-e2e.mjs` passes at six sizes.
  - [ ] Not verified: real phones; the hold price and the dealer curve with real players.
- [x] Dice Merge rebuild (renamed from Pip Pop): imperative, interruptible board (`board.ts`), so drops during animations are never lost (the old version lost about half of quick drops), with a live merge preview while dragging, a new look (bevelled one-element dice, 3D home die), new animations and synthesized sounds, `/arcade/pippop` redirect and save migration. `dicemerge-e2e.mjs` 147/147 at six sizes.
  - [ ] Not verified: real phones/Chromebooks.
