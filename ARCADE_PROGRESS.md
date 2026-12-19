# Classroom Arcade progress

- CHRONO adds a standalone `/chrono` route and brain-shelf entry. See `CHRONO.md` for controls, persistence, and the playable destination.

## Current phase
Feature-complete against the written spec; in final verification/polish. All five games, party mode, teacher dashboard + projector, coins/characters/packs, content manager, developer lab, load test and e2e tooling are implemented and verified (details in ARCADE_TESTS.md).

## Completed features
See ARCADE_PLAN.md (all boxes ticked except the partially-verified visual/sound item).

## Architecture (where things live)
- `arcade-server/` engine (plain ESM): `room.mjs`, `games/*.mjs`, `api.mjs`, `bots.mjs`, `content.mjs`, `characters.mjs`, `store.mjs`, `drawing.mjs`, `dictionary.mjs`, `moderation.mjs`, `data/words.mjs`, `tests/*.test.mjs`.
- `lib/arcadeRuntime.ts`, `arcadeAuth.ts`, `arcadeDb.ts`, `arcadeHttp.ts`, `arcadeCatalog.ts`; routes `app/api/arcade/{,economy,content,dev}`; pages `app/arcade/**`; UI `components/arcade/**`.
- Scripts: `scripts/arcade-load-test.mjs`, `arcade-e2e.mjs`, `arcade-e2e-sync.mjs`, `arcade-e2e-accounts.mjs`.

## Known bugs / limitations
- Polling (not WebSocket): remote clients see other players' changes up to ~1 s late; fairness handled with a 250 ms tie window and question pre-load, not by trusting arrival times.
- Rooms are in one Node process's memory: a server restart ends live sessions (accounts/coins/content persist in PostgreSQL). Several app instances would need sticky routing or a shared store.
- Moderation is a small blocklist: it over-blocks words containing strong substrings (e.g. place names containing "cunt") and cannot catch everything. Teachers should supervise.
- Imposter: the imposter's text is censored (not rejected) if it happens to contain the secret word, so the game can't be used to probe for the word.
- Hot Potato pass animation is a highlight/feed rather than a flying-potato tween.
- Telephone is ~3.9 min (spec target 4–5), Quick Draw ~3.5 min with 35 players.
- Unit/e2e/load tests ran on one machine against `next dev` (and the production build for the API/account checks). Not yet run on real classroom Wi-Fi, Chromebooks, Safari or Firefox.

## Remaining tasks (optional polish)
- Real-device pass (Chromebook + iPad Safari) on school Wi-Fi with ~35 devices.
- Optional: SSE/WebSocket transport (custom server) if sub-second push is wanted; Redis-backed rooms for multi-instance deploys.
- Optional: flying-potato transfer animation; more built-in content; school-specific moderation lists.

## Next exact action
Run `npm run arcade:load -- --url https://<deployed-host>` and a Chromebook/iPad session against the Railway deployment (set `DATABASE_URL`).

## External blockers
None for development. Needs from the owner: production `DATABASE_URL` (already required by Margins), and a policy/legal review before classroom use with minors.

## Gallery / hot hands / groups / phone fit pass
- Quick Draw: every drawing saved per turn and shown in an end-of-game gallery with the target word (cursor `gal`; tests added).
- Imposter: secret/role can be hidden on screen (tap-to-peek chip + role-phase hide toggle).
- Hot Potato: 8 s hold limit ("hot hands": -5 pts, fuse -2 s), animated potato flight between avatars.
- Groups: partition verified balanced (spread <= 1); players absent >20 s at launch are sat out. Original "10 vs 3" report not reproduced.
- Phone layout (`@media (max-width: 899px)`): at 390x844 most screens fit. Known remaining overflow: Telephone reveal (~70 px), results (~58 px), Imposter (31-109 px depending on phase), Hot Potato ~20 px. Not checked at 360x740 or landscape; no real-device test.

## Round: AI set builder, daily shop, Crew set, Hot Potato variety, everyone draws
- Teacher AI set builder: `ai_generate` in `handleContent` (teacher-only, 12/hour, 60k chars, output run through `sanitizeLoose`); `lib/arcadeAi.ts` uses `callKoraStructured` (needs ANTHROPIC_API_KEY; otherwise "not switched on"). Questions now carry optional `explain` + `concept` (for Mastery Peak). UI: "Build a set with AI" panel in the content manager. NOT run against the real model in this environment (no key): only the plumbing/validation is tested with a fake generator.
- Content libraries: 251 draw prompts, 127 telephone prompts, 70 imposter words, 138 questions (`arcade-server/data/extraContent.mjs`).
- Quick Draw: root cause of "some people don't draw" was `turns = min(members, 4)` with groups up to 7. Now groups max 5 and turns = group size.
- Hot Potato: every pass gets a random challenge (letters / starts-with / class quiz "Brain Pass"), mid-round surprise toss, longer fuse (18-30 s) and hold limit (12 s), wrong quiz answer = -2 pts and -1.5 s fuse. Quiz answer index never leaves the server.
- Shop: `arcade-server/shop.mjs` daily shop (pure function of UTC date): deal of the day (20-40% off, never Starter), spotlight character (3x inside its tier, odds table reflects it), daily check-in +15 coins. Server charges the deal price (client cannot choose a price). New "Classroom Crew" set (16 procedural characters) + Crew Pack (130).
- Mastery Peak: brainstorm + plan in `ARCADE_MASTERY_PEAK.md` (not built).

## Mastery Peak v1
See ARCADE_MASTERY_PEAK.md ("Status"). Tests: `arcade-server/tests/mastery.test.mjs` (engine, API, rewards, double-submit, report, AI variants with a fake generator). Browser-checked (dev auth): start, answer, slip + explanation, map. Not browser-checked: summit screen, teacher report, variants button, phone layout.

## AI builder: coverage + forgiving save (user feedback)
- Saving used strict validation: one bad row (e.g. duplicate choices, over-long text, flagged word) rejected the whole set. `save` now uses `sanitizeLoose` (drops bad rows, reports counts + reasons). Content route body limit raised to 400 KB (a big AI set can exceed the old 90 KB).
- The AI builder asked for ~30 items per type in ONE call. Now: per-type parallel calls (25 questions per batch), `RECOMMENDED` targets per game (60 questions, 60 draw prompts, 40 vocab, 40 telephone, 30 secret words), "fill to recommended" / "big (2x)" modes that ask only for the shortfall and pass existing items so the AI avoids repeats. Content manager shows per-game coverage bars.
- I could not see the user's actual save error, so the cause is inferred, not confirmed.

## App shell, boot intro, Daily Puzzle home
- `components/arcade/AppShell.tsx`: every /arcade page except /arcade/room/* now lives in a screen-locked shell (fixed 100dvh): top bar (logo, streak, coins, account) + bottom menu bar (Home/Play/Solo/Peak/Shop/Me, +Host for teachers); only the middle area scrolls. Boot intro (potato drop, letter pop-in, loading bar, tap-to-skip) plays once per browser session on /arcade, skipped for prefers-reduced-motion. Entrance animations on bars, tiles, cards.
- Front page: generic hero copy removed. It is now the Daily Puzzle (`arcade-server/daily.mjs`, `handleDaily`, `/api/arcade/daily`): 5 puzzles/day (unscramble, number sequence, odd one out, missing vowels, trivia), same for everyone per UTC date, 2 tries each, answers stay on the server until solved/failed. Signed-in: progress + streak stored server-side, coins once a day (5 + 3 per solve, capped 20/day). Guests: stateless checks, progress in localStorage, no coins.
- Not verified: real-device Safari, the finish/summary screen in a browser (unit-tested only), rooms (/arcade/room/*) are unchanged and not inside the shell.

## Abyss mode + Party/Abyss mode switch
See ARCADE_ABYSS.md. App shell has a Party | Abyss switch; Abyss has its own ocean theme and tab bar (Dive, Unlimited, Fish, Log). Browser-checked (dev auth): Abyss home, question, miss reveal, fish pack page, fish art grid, phone layout. Not browser-checked: finishing a dive (unit-tested), opening a fish pack, archive, Safari/real devices.

## Abyss v2 (user feedback)
- Rule fix: unlisted answers no longer consume the prompt (retry until a match, the clock expires, or 12 guesses). Client sends `expired: true` at 0 s; the server only honours it near the real limit.
- Visual rebuild: centred fish + timer ring in an animated depth-reactive underwater scene, title-screen home with dock + sheets. Browser-checked (dev auth): home, wrong guesses, reveal, a full 7-prompt dive to the done screen (pearls + streak awarded), phone sizes 390x844 and 360x640 fit without scrolling. Not checked: Safari/real devices, Unlimited death/cash-out in browser.

## Abyss v3 (pixel art, from reference screenshots)
Pixel canvas ocean + pixel HUD/menus, lead-in countdown, DOM labels for crisp text. Browser-checked (dev auth): home, lead-in, question, wrong guess, sink + tier banner, full 7-prompt dive to results at 390x780, 360x640, desktop. Not checked: real iOS Safari (canvas text/pixelation, safe areas), performance on low-end phones.

## Content round 3 (user: "way more questions and word banks")
- Abyss: 23 -> 58 prompts (~5,500 answers, 17 categories): + US states, Europe/Asia/Africa, rivers, islands, deserts, presidents, bones, gems, constellations, trees, flowers, insects, safari animals, reptiles, weather, vegetables, spices, pizza toppings, desserts, candy, breakfast, drinks, NBA/NFL teams, Pixar, superheroes, video games, cartoons, bands, colours, jobs, animals/countries starting with S. `npm run abyss:audit`. `npm run abyss:draft` (untested, needs a key) drafts more for review.
- Party banks (`data/extraContent2.mjs`): draw prompts 251 -> 612, telephone 127 -> 229, imposter words 70 -> 115, quiz questions 138 -> 277. The 139 new questions carry concept labels (Fractions, Geometry, Living things, US history ...), so Mastery Peak's built-in set now has real subject camps; the 138 older ones are still grouped as generic camps. Hot Potato Brain Pass and Last One Standing draw from the bigger pool.
- Not done: Hot Potato vocab list (still dictionary + teacher vocab), per-grade tagging of questions, more imposter "related word" depth.
- Known risk: answer correctness of deep-tier Abyss entries is unverified by a second person.

## Hub redesign (v4): three doors + pixel look
- /arcade is now a lobby: welcome card with coins/pearls/streak, a featured Daily Puzzle card, and three animated portals: Solo Games, Multiplayer, Shop; a ticker of the six party games; teacher tools row (teachers only). Bottom bar is five tabs: Home, Solo, Multiplayer, Shop, Me (the old Party|Abyss switch and Play/Peak tabs are gone).
- /arcade/solo = hub (Abyss, Practice vs bots, Mastery Peak, Daily Puzzle) with live status badges; the old practice menu moved to /arcade/solo/practice. /arcade/multiplayer = join with a code, host (teachers), the six games, 3 steps. /arcade/shop = one shop with tabs (Characters/coins, Abyss fish/pearls, `?tab=fish`). /arcade/daily = the daily puzzle on its own page.
- Fonts: hub/shell pages now use the Abyss pixel fonts (VT323 body, Press Start 2P headings). Swap by editing `--f-body` / `--f-head` on `.app-shell:not(.immersive)` in `arcade.css` (Fredoka is still what the live game rooms use, deliberately: long text in the pixel fonts is harder for kids to read). Components: `components/arcade/hub/*`.
- Browser-checked (dev auth) at 1366x768 and 390x844: home, solo, multiplayer, shop (both tabs), daily, practice. Not checked: real devices; the old content/account/test-lab/characters pages inherit the new fonts but were only spot-checked.

## Round: Abyss any-screen + 242 prompts + Puffer Party
See ARCADE_ABYSS.md "v4". Browser-checked (dev auth): Abyss at 820x1180 (iPad), 1366x768, 390x844; Puffer Party solo practice at phone + desktop (own turn, wrong guess, bots passing, said-answer bubbles, no horizontal overflow). Not browser-checked: Puffer Party projector view and the pop animation in motion; multi-human tables; real devices. Auto-tiered Abyss prompts have not been reviewed by a person.

## Round: Retro Gridiron
Built a complete 2D pixel football game (see ARCADE_GRIDIRON.md). Engine first (`arcade-server/gridiron/*`, 45 node:test cases covering routes, defence states, throws/catches/INT/drop/deflection/sack, carry steering/tackles/TD/OOB, downs/first downs/turnovers/clock/quarters/FG/punt/safety/two-minute/CPU drives, and bot-played full games), then the canvas client, controls, menus, and arcade integration. Balance pass with a bot: tackle radius/probability and pursuit speed raised after YAC was too high (median now ~6 yd, breakaways <2%); INT/drop rates reduced. `scripts/gridiron-e2e.mjs` smoke-tests the browser flow.

## Round: Gridiron feel pass
User feedback: "not really playable or fun, drops the ball too much". Changes: skill-based catches (open = caught; dice only when a defender is on the throw), tighter 46x30-yard camera with 2x sprites and edge markers, auto play-calling with a one-tap audible (replaces the 8-card grid), juice (hit-stop, shake, particles, ball trail/bounce, TD celebration), faster pocket + x1.2 game speed, skippable CPU drive log. Engine tests 220 passing; browser smoke re-run on desktop/tablet/phone. Not human-playtested for feel.

## Round: Gridiron run game + juke/boost
User: still "doesn't feel like a good football game", asked for a Retro-Bowl-style remake. Not copying any commercial files/art (not available, and copyrighted); instead added the missing arcade mechanics as original work: handoff run plays with a RB, free-feel carrying (steer, boost with stamina, brake) and a juke with a tackle-whiff window. Runs average ~2.9 yd unsteered. 226 engine tests; browser run verified a handoff, jukes and boost with no console errors. Still needs human playtesting.

## Round: Gridiron drag/swipe controls + any-size layout
User feedback: much better; wanted Retro-Bowl-style drag/swipe strafing, a visible running back, and portrait/any resolution. Added tap-to-throw on the field, drag steering (up boost / down brake), flick-to-juke, a PASS/RUN toggle with an RB label, and a canvas whose logical height follows the container. Browser-verified: 11/11 tap throws, drag steering, boost via drag, flick juke, nine viewport sizes without overflow. 228 engine tests.

## Round: Gridiron drag-and-place passing
User: wanted to drag and place the ball instead of pressing receiver buttons. `PlaySim.throwAt(x,y)` (aim assist, free throws, nearest-receiver catch), reticle + arc UI, tap still throws to a receiver. Browser-verified (assist 4/5, free throws 5/5, no errors). 232 engine tests.

## Round: Gridiron drag-and-place + Abyss themed dives
User: drag-and-place passing in Gridiron; make Abyss better with animations, more questions and specialty themed modes with themed backgrounds (like movie / sports trivia in a competitor). Built original equivalents: `throwAt` drag-and-place passing with aim assist, and Abyss themed dives (5 themes, 58 prompts, themed animated scenes, ocean creatures + reaction effects). 240 engine tests (new `abyssThemes.test.mjs`); browser e2e for a full themed dive.

## Round: Abyss rarity + performance fixes
User: themed button lags badly; "not niche" answers (Hulk) rated as the most niche. Rarity is now fame-aware (cross-bank caps, sequel/extension rule, alias-merge data fix; 244 tests), and the themed scenes were rebuilt around cached strips (draw calls per frame: sports 2,724 -> 31, TV 3,953 -> 369, movies 3,153 -> 567) with a 30 fps cap and pausing behind sheets. Not verified on a physical iPhone (measured by draw-call counts and 4x CPU throttle in headless Chrome).

## Round: Dacula Dash
Built a complete multiplayer trivia board game (see ARCADE_DACULA.md). Because every map service was unreachable, the playable board is a hand trace of the user's two Apple Maps screenshots (clearly labelled approximate), with a tested OSM importer ready to replace it. Engine, bots, simulations, 40+ tests (287 total passing), pixel client, browser verification at desktop and phone sizes.


User: add coaching career mode (season, free agents), a student's nine plays, and WASD/Shift/R hotkeys to Gridiron
- Done: nine student plays (interpreted from a drawing), hotkeys, `career.mjs` + `Career.tsx` + menu button + persistence, tests, docs. See ARCADE_GRIDIRON.md. Not playtested by a human.


User: add Telatro (external HTML game) as a solo game, embedded by link
- Done: `/arcade/telatro` embeds https://telatro.tomcat.sh in a sandboxed iframe mounted only after PLAY (no load on the hub), responsive via 100dvh + safe areas, Full/Open-in-new-tab buttons, hub card. Layout checked at 6 viewport sizes. NOT verified: that the host actually allows framing (sandbox network blocks the host). No Telatro files were in the repo/branches visible to the agent, none were touched.


User: replace the Telatro embed (an unofficial Balatro port) with an original idle pack-cracker; fantasy football idle game to follow
- Done: Pack Rush (`ARCADE_PACKS.md`), hub card, tests, economy simulator, browser smoke. Telatro route and card removed. Next: fantasy football idle game.


User feedback: Pack Rush felt like a robot idle game; cards were icons. Rebuilt as shop -> table -> tap-to-tear packs -> framed cards with 6 finishes -> sell duplicates -> staff.
- Done: engine v2, parts-based card art, tear/flip/particle UI, album close-ups, odds lab, tests, econ sim, browser smoke. Reboot tree dropped.


User: make Pack Rush as good as possible, better pack art, sprite sheets, mechanics, feel
- Done: combo, golden packs, fusion lab, orders, layered peeling pack art with light leak, damage numbers, shake, rarity suspense + rays, coin flights, counting cash, pitch-rising tap sound, sprite-sheet loader + template sheets + artist guide (ARCADE_PACKS_ART.md).


User: wants cards like a full-art holographic trading card (art fills the whole card). Done: CardFace rebuilt (portrait 5:7 full-bleed art, floating name/value, bottom text panel, per-finish foil, star sparkles, pointer-tilt sheen), portrait procedural art, portrait sheet support in loader + build script, portrait ChatGPT prompts, template sheets regenerated.


User: does not need holo; wants the Pokemon/trading-card rectangular feel with distinct card arts. Done: Classic trading-card frame as default (name bar, art window, finish strip, flavour text, collector number) with Full art as a toggle; flavour text per card; same art serves both layouts.


User: more games without overstimulating. Done: catalog-driven hub with mood shelves (max 3 cards each, See all), Continue pills, calm-by-default hub CSS, intro animation once per device, tests + browser check. Not done: teacher class playlist.


User: build a Meowdoku-style game in our pixel style. Done: Meowdoku (/arcade/meowdoku): generator with unique-solution repair, 200 pre-built levels, teaching hint engine, original pixel cats and fish, responsive board 5x5 to 9x9, hub Brain shelf entry, tests and browser check.


User feedback on Meowdoku (iPhone): too hard, double-tap unreliable, not smooth, rename + pixel logo. Done: difficulty tiers and a gentle 4x4 start (levels rebuilt), deterministic gestures + TAP switch + free coach, animation pass, how-to card, rename to Meowdoku with a pixel logo and redirect from /arcade/catgrid.


User: swipe to draw X's; the X marks did not look like X's; candy-crush style map with 100 levels in 10 themed worlds. Done: swipe-to-draw (strokes undone together), X bug fixed (bars rotated about their left end), 100-level map with 10 worlds and pixel scenery, stars, unlocks, area theming, difficulty ramp stretched over 100 levels (levels rebuilt).


User: significant upgrades (difficulty, power-ups, level generation, animation, gameplay, a home screen). Done: Home screen; Daily Puzzle with streaks; Endless (size x difficulty); Sweep and Sardine power-ups + yarn shop; combo, speed bolt, ripple and win-banner animations; generator region styles per world (levels rebuilt); the pixel font name fixed for Meowdoku.


User: improve the Meowdoku map so it is more fun and fills the blank space. Done: ground textures, a real road, scattered props/decor/landmarks sized to the screen, per-world weather, tappable cats that talk, checkpoint flags.


User: build the nut sort game without lag. Done: Bolt Sort (/arcade/nuts), pre-rendered 3D-look sprites + GPU transforms, solvable generator, hints/undo/extra bolts/mystery nuts/colour-blind symbols, hub entry on Chill.


User: the nut/bolt skin looked 2D and the bolt tip showed behind the top nut; asked for a theme that works in 2D. Done: reskinned as Cat Stack (pixel cats in glass tubes, mystery cats in boxes), same engine; renamed paths to stack/catstack; hub entry updated.


User: replace Cat Stack with Shelf Stocker (shirts, books, mixed levels), emphasise animation/feel/smoothness, not too much. Done: three departments with labelled/typed shelves and carts, flat vector art, arc/squash/dust/sparkle/stamp animations, sound and haptics, hub entry replaced. Deferred on purpose: daily, shop decorating, class decks.


User: full upgrade of Shelf Stocker (more animation, background visuals, a home screen), mystery shirts as boxed products, and wrapped items must not move with a colour run. Done: home screen, three animated scenes, purple gift-box mystery shirts with paper-fleck unwrap, engine rule (wrapped items never join a run; finished shelf unwraps all; solver/generator updated), target glow, lifted bob.
- Shelf Stocker icon: public/arcade/shelf-icon.png made by scripts/shelf-icon.mjs; roadmap written in ARCADE_SHELF.md.


User: do the plan. Done: measured difficulty curve with a pre-picked level table and near-optimal par, stricter stars + perfect, breathers and Stock Take bosses, guided first move on levels 1-3 of each department, two new departments (Toy Aisle size order, Pantry fragile jars) with their own scenes, art and e2e coverage.


User: do them all. Done: drag-to-move, animated ghost hint, dead-end nudge, a synthesized sound pass with music, Shoe Wall (pairs), Gift Corner (padlocks), Customer Orders (bag + ticket), Mixed Day (two rules), Daily Delivery with streaks, coins and a decor shop, seasonal scene variants; level table rebuilt for 180 levels; a bug fixed where non-fragile levels reported cracked jars.
User: new game, crates of old newspapers where each level is a paper with a time limit; starts with only a crossword and adds sudoku, word search, cryptogram and more puzzles per paper. Done: Back Issues (engine, generators, 10 crates, UI with on-screen keyboard, timeout/relaxed mode, hints, stars, hub entry). See ARCADE_ISSUES.md.
User feedback: Back Issues felt generic/AI-looking with no animation. Done: period fonts, paper grain, SVG icons, typewriter keys, pop/ripple/stamp/highlighter/unfold/spinning front page/confetti/vignette/tick, attic home with swinging bulb, paper-style crate tiles; fixed paper vanishing on win, crate grid overflow on phones, masthead clipping, tiny boards on iPad.
User feedback: Back Issues still looked terrible and clues repeated across games. Done: word bank 240 -> 625 words plus 90 sayings, rotating per-paper word windows (no repeats within a paper, few within 3 papers), clue styles (hint/unscramble), front-page redesign (flag, headline, woodcut scene, columns, puzzle page with live miniatures, lean-in zoom), era palettes, six-puzzle fit.
User: Meowdoku needs a better store, more levels, and as many customizable things as possible (breeds, square colors, backgrounds, fish skins). Done: closet system (24 breeds, 20 hats, 8 specs, 15 colour sets, 36 scenes, 12 fish skins, 10 poofs, 7 marks, 10 frames; bought with yarn or earned), new Shop & Closet screen with live try-before-you-buy preview, NEW badges and unlock list on result cards, hints name the equipped colours, 100 new levels (worlds 11-20 with art, weather and talking cats; 10x10 boards from level 131; levels 1-100 unchanged). Also made the economy.test daily-deal flake deterministic.
User: full upgrade of the Shelf Stocker visuals and shop (like Meowdoku). Done: closet with 129 collectibles in 11 tabs (23 rooms, 15 shelf styles, 8 item looks, 8 labels, 13 pets, 14 corner pieces, 9 light strings, 11 signs, 9 awnings, 9 rugs, 10 finishing pops), live-preview shop, earned unlocks (department clears, stars, perfects, streaks) with NEW badges and result-card list, pets/corners/rooms in the play room, shelf depth, readable home over any floor; coin payouts raised.
User: a reader on the website that takes a PDF or EPUB and makes it autoscrolling text for learning to read fast with adjustable speeds. Done: Pacer at /pacer (see PACER.md): client-only PDF/EPUB/text/paste reader, Focus/Pacer/Scroll modes, 60-1200 wpm, ramp and recall check-ins, resume and progress, four themes; linked from tools, footer and sitemap.

User: upload my books and save progress on the site to read on phone/iPad. Done: opt-in Pacer account sync (extracted text in Postgres, per-user, quotas, newest-wins progress, settings/session merge, account bar + cloud badges + download-on-open + remove/sign-out dialogs). Verified with real Postgres, real signup, phone and iPad contexts. Not done: offline/PWA.

User: look up words in Pacer and jump to that place. Done: find box (word/phrase, prefix while typing, snippets with chapter and %, Enter = next after your spot, `/` or F shortcut); engine test + 10 new e2e checks.

User: read the words aloud in a non-robotic voice as Pacer goes, plus YouTube links as background music. Done: Sound panel (voice ranking/choice, voice-driven highlight with boundary events + timer fallback, wpm->rate), YouTube dock (video/playlist links, visible 200px+ player, follows reading, volume). Verified with fake speech/YouTube in headless Chromium; real voices and YouTube playback not verifiable here.

User: wanted the lighter voice model, and music without a visible video. Done: HD voice via Piper in the browser (opt-in, ~63 MB, fallback to device voice; neural.mjs + hdVoice.ts), found that Piper low = medium size. NOT done: tiny/hidden YouTube player (conflicts with YouTube rules; offered alternatives). Real model not verifiable here.

User: add a rain noise and make the fixes. Done: synthesized rain (3 strengths, volume, follows reading); HD voice fixes: runtime self-hosted under /pacer-hd (no cdnjs/jsdelivr), own awaited size-checked cache writer that works on Safari, removed the re-download warning. Still unverified: real Piper download/quality/iPad, per-voice licences, how the rain sounds.

User: Kokoro too slow; go back to Piper, try deeper male voices. Done: reverted the Kokoro commit (Piper restored), voice list now led by 9 male voices (ryan default), per-voice download note. Kokoro kept out; pitch shifting not built.

User: fitness tracker, then (changed) a Japanese interval walking tool as a Pacer add-on with tone cues, height/weight calories, Apple Health steps before/after, running while the book reads aloud. Done: Pacer Walk (/pacer/walk + reader integration): engine+tests, one-file cue track, shared session, banner, pocket lock, finish calc, history, weight trend/goal, backup/restore, resume. Not done / unverified: real phones (lock screen, iOS audio mixing), account sync, GPS tracking (engine exists, unwired).

User: books from the phone were not on the iPad (same account). Done: device-only books now auto-upload after sign-in, uploads are verified, failures stay visible with Retry/Sync now/Sync details, downloads are plain JSON. Root cause on their device not confirmed (likely books added before sign-in or an upload that failed quietly).

User: complete Economics & Personal Finance diagnostic + personalized review page with four-digit return codes, from the district final blueprint. Done: /final-review/<slug> student app (50-item diagnostic with autosave, personal plan, 38 lessons x 10 parts, guided/fresh/mixed practice, statuses, optional tutor), teacher page under Margins classes, Postgres persistence, throttled codes, docs in FINAL_REVIEW.md. Not verified: real AI tutor output, real devices, screen readers, content expert review of the question bank.

User feedback on Final Exam Review (phone screenshots): figures made no sense, lessons too complex. Done: circular-flow, Georgia map (real border coordinates), supply/demand label collisions redrawn; lessons cut to three steps (The idea with a short story, Watch me do one with a 3-step approach for each of the 38 lessons plus the worked example, Your turn with 2 guided + 2 fresh questions), everything else under "Need more detail?"; fixed one question that said "the table" with no table and added tests so no stem or worked example can point at a missing picture.

User: build Pass the Pencil (I do / we do / you do) with Jackbox-style pixel animations. Done: engine + 38 concepts from the Econ lessons, teacher console, projector board, phone view, pixel mascot and stage wipes, live answer bars, anonymous reason spotlight, bots, tests and a browser e2e. Not done / unverified: custom concept packs and AI question drafting (planned with a review step), real projector or classroom use, sound beyond the arcade's existing effects.

User: a quick pixel bracket game (cartoons, anime, food, candy...) to project as a class warm-up, only picks between two big choices. Done: Bracketology at /bracket (11 brackets x 32, generated pixel creatures, animated rounds and champion, undo, keyboard), engine tests and a browser e2e at three sizes. Not verified: real projector, sound on real speakers.

- APWH Time Dive (Abyss theme): 75 prompts, notes, era scene, 12 tests. Not teacher-reviewed.

- Pacer public library + PDF novel cleanup (drop caps, dialogue, headers). 494 tests, e2e 35 checks.

- Economics & Personal Finance (Abyss theme): 100 prompts, 7 topic dives, balanced full course, multi-answer refusal, plural matching, econ scene. 512 tests, build clean, e2e at phone size.

- Throw Sync (/sidesync): align two videos, play in sync, record side-by-side file. Verified in Chromium with generated clips (export gave a 1686x720 H.264 file). Real phone and wheel-scrub not verified.

- Throw Sync: per-video speed (B vs A, presets + Fit B to A's length). Recorded a 5s/4s pair and read both on-screen clocks: B advanced 1.24x vs 1.25x expected.
- CHRONO visual overhaul phases 0–1 (see CHRONO_VISUAL_PLAN.md section 9):
  - Added a perf overlay, a forced quality tier from the URL and a fixed-camera shot script.
  - Added a physical sky with image-based lighting, a cloud dome, height fog, a lake wave shader, and the High/Ultra post stack (GTAO, bloom, grade).
  - Verified by screenshots only. Real-device fps is not measured; chrono-e2e times out under software GL both before and after this work.
- CHRONO visual overhaul phase 2, people and mobile (see CHRONO_VISUAL_PLAN.md section 9):
  - Added scanned CC0 surfaces and props from Poly Haven, built by `scripts/chrono-assets.mjs`, plus leaf-card willows.
  - Replaced the block figures with skinned, animated people in period dress.
  - Added touch controls with phone HUD layouts. Phone Low tier measures 40–63 draw calls.
  - Real-device fps is not measured yet.

- Rift Runner (`/arcade/rift`): an original arcade racer replacing the CHRONO driving idea.
  - Includes drift-for-nitro, 5 AI rivals, a time-trial ghost, 8 paints, and touch, gamepad and keyboard controls.
  - Checked with 12 engine tests and a 33-check browser e2e.
  - Real-device fps is not measured, and rift gates are not built yet.
- Rift Runner Phase 1:
  - Added tilt steering (the default on phones) with a CENTER recalibrate button and a fallback to the drag pad.
  - Added slipstream, near-miss bonus, perfect start, gear-shift pops and backfire, Android vibration, and car scuffs.
  - The plan for the next phases is in `RIFT_UPGRADE_PLAN.md`.
  - Not yet tried on a real phone.
- Rift Runner on computers: fixed the car steering left with the gas held down on touchscreen laptops and Chromebooks (they were treated as phones: auto-gas plus tilt steering from the lid sensor), guarded against phantom gamepads, picked the starting graphics from the GPU instead of the CPU core count (school laptops were landing on High), and added mid-race auto-lowering when it still runs slow.
- Rift Runner Downtown: a new city track (open from the start) with skyscrapers, a street grid, an elevated highway, traffic lights at 11 junctions and other people driving (cars that queue at red lights, cross traffic on their green, wrecks that get towed). Getaway now always takes place there: police light bars and a siren, +100 per red light run, and the pavement as your escape route through jams. New LOOK BACK button (tap to toggle, hold or B for a quick look) and a rear-view mirror in Getaway on Medium graphics and up (Settings > Rear mirror). Two AI fixes came out of balancing it: drivers no longer get stuck behind a slow civilian, and cops no longer ride the gap you just cleared.
- Rift Runner Phase 4, worlds and progression: a second track (Neon Harbor, a night street circuit) plus mirrored and reversed layouts of both; two rift gates per lap that flip the world between the sunlit canyon and a neon night city (lighting, sky, wet roads, lit city blocks, neon barriers, street lights, headlights); three car bodies with their own handling and look (Rift GT, Dust Hatch, Iron Comet); six liveries and chrome/matte/pearl paints; unlocks earned only from career stats; a replay of your best lap with every car and camera cuts; and photo mode with PNG snaps. New CC0 assets: the `shanghai_bund` night HDRI and six street props.
- Rift Runner Phase 3, modes: Bomb Tag, Elimination, Drift Attack, Getaway and a seeded Daily Run, from a new Modes menu with a HUD panel and results for each. Daily Run bests are local only.
- Rift Runner Phase 2, Class Grand Prix: a new arcade room game where the whole class races Rift Runner at once. Phones drive their own car and upload positions; the server referees (start time, speed clamps, laps, finish order, points). Classmates are ghost cars with name tags; the projector shows a live map and standings.
- Rift Runner real cars: every car is now the Khronos Car Concept model (CC-BY, logos removed) in team paint with a contrasting roof, with hi/lo versions per tier, plus CC0 pit-lane props. The tilt-denied case no longer shows two stacked messages.
- Rift Runner full upgrade ("feels unfinished"):
  - The canyon has real formations: flat-topped buttes, hoodoos with cap rocks and boulders, built in code with the terrain's strata. They replace the oversized boulder scans that looked like crates.
  - Cars have a proper contact shadow on every tier.
  - New title screen: Career first, cards for the next event, the track (with a drawn map) and the next unlock, and key caps.
  - Track picker shows a drawn map per track and layout chips that say how to earn locked ones.
  - The garage docks right with the car in view and stat bars.
  - Results show a big medal-coloured place, drift points, and unlock progress. "1 races finished" is fixed.
  - New Career tour: 12 events in 4 cups with 1-3 star goals; stars open the next cup.
  - Races open with a title card and a camera sweep, and end with a slow-motion trackside shot and a place card.
- Rift Runner Long Haul: a truck driving mode. Drive a big rig with a trailer on the new Mesa Interstate (a desert town and a freeway through the canyon) and deliver three loads per shift to truck stops, a ranch, a quarry and a diner. Deadlines, cargo that breaks if you drive rough, speed cameras and red-light fines, jackknifes, pay and stars. Modes > Long Haul, or `/arcade/rift?track=interstate`.
- Rift Runner Long Haul, driver's seat: you now drive from inside the cab: a dashboard with gauges, a steering wheel that turns, two live side mirrors that show the trailer, and a phone on the dash with turn-by-turn directions (it can talk), a map, your speed and the limit. The screen is otherwise clear. Phones get cruise control (auto gas holds the speed limit) and steering help that keeps the truck in its lane until you steer. VIEW switches to the chase camera.
- Pip Pop: a new Chill game. Drag dice onto a 5x5 board, three matching faces merge into a higher die, sixes make gems and three gems blow up the board. It has hold, a hammer, a Daily Roll with the same dice for the whole class, and best scores. It is built from a teacher's prototype with its bugs fixed and the dice dealing rebalanced so boards do not jam early.
- Dice Merge (was Pip Pop): rebuilt after teachers found dice "disappearing". The cause: the game ignored any drop made while the last merge was still animating. Now nothing waits: a new move finishes the old animation instantly. While you drag, the dice that would merge wiggle and the points show. It also has new dice art, bigger merge, gem and boom effects, combo banners, a counting score, a danger glow when the board is nearly full, and new sounds.
