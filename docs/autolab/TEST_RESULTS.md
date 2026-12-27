# Verification log
Initial Next production build completed including /autolab and /autolab/credits after allowing build-worker networking. A prior sandboxed build stalled. This predates the path overlay changes. node --test scripts/autolab*.test.mjs passed seven test files after combining wheel motion and path traces. See ASSET_REGISTRY and VEHICLE for initial Chromium inspection. Early concurrent SwiftShader runs timed out, including exploratory canvas capture. No physical device or Railway evidence.

A stale development cache returned 404 after environment resume. A clean development compilation returned 200. The exploration script passed orbit, zoom, piston search, exploded restore, block hiding, clipping, start, throttle, pause, scrubbing, stepping, changed canvas, save/reload, lift, tablet and phone viewport checks. Inspected engine, car, raised, 820×1024 and 390×844 screenshots. The Next development badge overlaps the lower left on small screens. These were Chromium viewport tests at DPR 0.6, not mobile hardware tests. Running engine measured 0.563 requestAnimationFrame callbacks/s over the short sample on two shared CPU cores using SwiftShader and full PBR. This motivated lower segment counts and Phong shading on software renderers.

After service expansion, all seven Node test files and targeted ESLint passed. This includes serialized guided paths for all 22 training orders, all 25 hypotheses and rejection of partial axle repairs and hot coolant access. Independent browser checks for each order are outstanding.

## Checkpoint 24bc1e1
All four Playwright scripts exited 0, run serially against Next development in headless /usr/bin/chromium with SwiftShader. The exploration script measured 1.002 RAF callbacks/s at 1280×800 DPR 0.6 after software-specific changes. Different CPU contention limits direct comparison. Neither short sample is a real GPU benchmark. The service script passed an air filter change with a rejected early removal, mid-job reload, installation, restart, score of 95, and an oil-pump diagnosis. Learn passed practical assessment with mastery persistence. Drive rejected an engaged shift, accelerated through 22.3 km/h and stopped under simulated braking at 8000 kPa. These do not establish every later UI action.

## Extended service checks
The e3fa328 production build passed. The Chromium guided harness completed tire rotation in 27 actions and injector service in 15. The next revision added timing, clutch, cylinder head, head gasket and rebuild rules. Eight Node files passed after correcting a test that allowed only 1.5 seconds including cranking. The running gate requires one full simulated second after cranking.

With WebGL disabled in Chromium, the automatic schematic fallback showed four pistons. Tested travel between 0° and 180°, third piston selection, running, pause, save and reload. Reviewed the 1280×800 capture. The diagram shows one representative valve per side. In development mode, the Next indicator can overlap the lower component list. The guided diagram harness completed timing, clutch and head gasket service in 55, 37 and 68 actions. The first attempt timed out waiting for a stored running state. The fallback now saves during operation.

## Checkpoint 2e980cb
The production build completed with /autolab and /autolab/credits. The diagram guide passed cylinder head service in 66 actions and the revised rebuild in 225 actions on fresh projects. These counts predate individual head fastener passes.

Two Chromium batches against the local production server at /autolab?diagram=1 exercised all 38 orders and 25 case paths. 37 orders and 24 diagnostic paths completed, including scored repair and verification. Both remaining runs exposed the same lift interlock conflict in pump service. The guide was trying to lower the vehicle while the sump was open. Generic rule tests had allowed impossible transitions. The follow-up now enforces the UI lift constraints in the automated order checks, and the browser harness detects a blocked transition immediately.

These tests use visible DOM commands and the exported guide, exercise React and browser-local storage and assert the resulting service state. The case sweep fixes the customer draw during one click to cover every case, checks the complaint, scans and clears codes, checks the fault is retained, measures at the correct location and runs the repair. This tests the training workflow. It does not assess an unaided student's ability to infer the fault or exercise all 3D controls.

## Follow-up verification
All eight Node files and scoped ESLint passed after adding head fastener sequences, recovery checks and the oil pump fix. 71 service subtests include the older saved pump service state. The engine tests check the individual bolt poses. Stand tests reject skipped turns, incorrect tool choice, wrong locations and early timing release.

## Checkpoint 64d5c32
The first cold development request took 112 seconds during a competing build. The original 90-second timeout was too short. Retried with the server compiled. Chromium completed the oil-pump diagnosis through 26 guide actions with the shared lift rule. It then confirmed low compression and completed head gasket service through 108 actions. The test reloaded after four turns of the first pass and checked the exact stored deck array before continuing. The reduced-scale desktop diagram capture displayed all ten positions and a distinct highlighted target.

Across the checkpoint runs, every diagnostic case has now completed a guided service handoff in a browser at least once. Head removal and rebuild have extra fastener gates since the first sweep and still require a fresh UI pass. No implication of full 3D, handheld or independent practice coverage.

The dedicated recovery suite passed in Chromium. Expert mode rejected removal of the filter before releasing the clips. An Assisted hint and the removed clip group survived reload. Starting from a deliberately corrupted service history, the app saved a byte-identical recovery copy and wrote a clean, stopped project. Only the fresh anonymous browser context was modified. Storage quota exhaustion and signed-in identity switching have no browser evidence.

With ALL_LESSONS=1, the Chromium diagram run completed all 50 practical sequences and knowledge checks using the authored answers, then verified 50 clean results in the restored history. Reviewed the Progress capture at 1440×930 CSS pixels, DPR 0.5. The run verifies controls, persistence and scoring. It does not establish content accuracy. The review section at full completion has no recommendation and could use a clearer end state.

The RESUME_PUMP=1 regression uses a seeded incomplete job matching the earlier order of operations in an isolated browser. It confirmed that lowering was blocked, then completed the original work order and verification in 27 guided actions without discarding the project.

The 3D exploration test on 64d5c32 passed in Chromium against development with SwiftShader, DPR 0.6, during build and test contention. Time to the tree was 50.104 s. A short running sample averaged 0.528 RAF callbacks/s. No page or console errors were collected. These numbers include software rendering and contention and fall far below the desktop target. Reviewed captures of the engine, vehicle, raised lift and engine at 820×1024 and 390×844 CSS pixels. The new floor and tools are visible. The Access panel overlays part of the raised vehicle. Engine cutaway leaves unsupported-looking bolt shanks and hoses visible. The dev indicator overlaps the lower left. Panel reopening and document bounds passed at both smaller sizes. Physical mobile touch, thermal behavior, hardware GPU performance and real workshop dimensions remain unverified.

The build of the application at 64d5c32 passed compilation, type checks and 87/87 static page generation. The route report shows dynamic /autolab and static /autolab/credits. Reuse the same Next.js start command for local production testing. No Railway deployment is implied.

For reproducible browser coverage run these commands sequentially in a separate terminal with the server on port 3000.

```sh
node scripts/autolab-e2e.mjs
node scripts/autolab-diagram-e2e.mjs
node scripts/autolab-service-e2e.mjs
node scripts/autolab-drive-e2e.mjs
node scripts/autolab-recovery-e2e.mjs
ALL_LESSONS=1 node scripts/autolab-learn-e2e.mjs 'http://127.0.0.1:3000/autolab?diagram=1'
ORDERS=all node scripts/autolab-bay-e2e.mjs 'http://127.0.0.1:3000/autolab?diagram=1'
CASES=all node scripts/autolab-bay-e2e.mjs 'http://127.0.0.1:3000/autolab?diagram=1'
RESUME_PUMP=1 node scripts/autolab-bay-e2e.mjs 'http://127.0.0.1:3000/autolab?diagram=1'
```

The default profile in each test is ephemeral. The local production server uses no existing user profile. The browser suite requires Playwright and Chromium. The two complete service sweeps cover both standalone and customer-initiated work orders.

Final targeted reruns at 64d5c32 passed. A fresh Chromium session using the development diagram completed the updated cylinder head order in 107 guided actions, standalone pump in 25 and rebuild in 264, including reload during fastener release. On the local production server, the WebGL-disabled fallback check passed and a deterministic customer sweep repeated oil pump and cylinder 3 compression loss through service, restart and verification in 26 and 108 guided actions respectively.

Across 2e980cb and 64d5c32 all 38 standalone work orders and 25 diagnosis paths have completed in the rendered diagram interface. This combines the earlier sweep and changed-order reruns, not a single pass of every job on the final commit. Only a subset has browser evidence in 3D. Complete final-commit testing on representative hardware and independent negative tests are outstanding.

## Career checkpoint
- node --test scripts/autolab*.test.mjs passed all ten test files, including curriculum coverage, XP gates, invalid timing installation, hand rotation, wrong diagnosis, evidence limits and invalid save recovery. Scoped ESLint passed.
- Chromium diagram mode, scripts/autolab-career-e2e.mjs passed three opening lessons, reload at 150 XP, filter service, verification, 250 XP and cabin order resume at 390 CSS pixels. Reviewed both desktop and mobile captures. scripts/autolab-exam-e2e.mjs seeded prior credits, compared battery and intake findings, reloaded the Expert repair, checked the log, selected tools manually through automation, verified the repair and restored graduation at 10,050 XP. These are focused checks with scripted answers.
- ORDERS=timing in scripts/autolab-bay-e2e.mjs passed 65 guided actions in diagram mode. The earlier timed review run covered reload and expiration. The career build passed scripts/autolab-e2e.mjs in development and scripts/autolab-loading-e2e.mjs in production, including deferred battery selection, guided selection, dock bounds, camera and WebGL context loss. Reviewed engine and raised car captures. These tests preceded the final measurement log change.
- Chromium SwiftShader production profile, 1280 × 800 DPR 1, scripts/autolab-profile.mjs. First cutaway submission at 1891 ms, 502 × 448 buffer, heap 23.95 MiB. Adaptive buffer 326 × 292. Cutaway 149 calls, 79,302 triangles, 10 frames over 3017 ms, 2.98 FPS, median/p95 300/500 ms and heap 26.51 MiB. Vehicle 151 calls, 102,378 triangles, 12 frames over 3017 ms, 3.65 FPS, median/p95 267/333 ms and heap 48 MiB. Short samples, JS heap only. Prior production sample used 274 and 489 calls respectively. Resolution and visible groups changed. No hardware performance conclusion.
- Final career production build with the test log passed npm run build. All 87 static pages generated and the dynamic /autolab route was included.

### Expert case sweep at 4dd51fa
Run EXAM=1 CASES=all node scripts/autolab-bay-e2e.mjs 'http://127.0.0.1:3022/autolab?diagram=1' with the dev server on that port. Disposable profiles start with earlier lesson and job credits. The script forces each customer draw, selects the test point through search, scans and clears codes, obtains evidence, confirms the diagnosis and checks Expert controls. It uses the service rules as its answer key to choose tools and parts. This checks UI reachability and scoring, not independent human reasoning.

The first 13 files (battery through fuelPump) completed. During compression the test harness attempted a Guided-only shortcut after reload. The corrected harness reselects the part and tool. A second run from compression through abs completed all 12 remaining files including 109 guide actions for headSeal. All 25 reported verified repair, cleared fault, installed inventory, full score and removal from the unsolved pool. No single uninterrupted run or complete 3D sweep claimed.

The separate last-file test submitted an incorrect evidence-backed battery diagnosis, then repaired the air filter successfully. It confirmed no graduation at 9,900 XP. A clean repeat restored 10,050 XP and the rank after reload.

## Title and mentor
Run node scripts/autolab-game-e2e.mjs with the full /autolab URL. Add ?diagram=1 for the schematic. CHAPTER=1 additionally exercises a hint, interrupted lesson, clean retry, the first three activities, an interrupted air-filter order, running verification, cabin filter service, chapter two at 350 XP, reload, Free Lab and menu return. This passed in Chromium diagram mode with a touch-enabled 390 × 844 viewport. Reviewed 320 × 568, 390 × 844, 820 × 1180 and 1366 × 768 captures. These are emulated viewport checks. The first 3D capture showed the hood blocking the battery. Retested after isolating the part and adding Show in vehicle. Both battery views, first credit and Free Lab passed in WebGL development mode. Original workstation scripts now request play=workshop through autolab-workshop-url.mjs. Workstation 3D exploration and the original diagram career regression passed during development. The 10 Node test files and scoped ESLint passed after the introductory service changes.

The expanded browser run passed both filters on the development server in diagram mode. A development WebGL run passed through the first filter, including job resume, running verification, 250 XP and re-entry to Free Lab. The full 50 lessons and all advanced repairs have not been replayed with the new navigation.

Final npm run build included /autolab and /autolab/credits and completed generation of 87 static pages. The screenshots directory contains captures from the local production build, converted to WebP. No production deployment or physical iPhone check was performed.

CHAPTER=1 node scripts/autolab-game-e2e.mjs http://127.0.0.1:3135/autolab passed on the local Next production server. The WebGL run included a component close-up, vehicle view, resumed lesson, retry, restored filter disassembly, engine verification for both jobs, Tools and starting unlocked at 350 XP, reload, Free Lab and return to the main menu.

The separate production workstation regression scripts/autolab-e2e.mjs passed with no collected errors. The software renderer reported 2304 ms ready time and 5.01 RAF callbacks/s while running. This is below the target and is not a physical GPU benchmark.

## Landscape and first four tools
CHAPTER=1 node scripts/autolab-game-e2e.mjs http://127.0.0.1:3045/autolab passed in development Chromium. Covered phone rotation, Leo, both flashlight targets via 3D picking, a hint followed by a clean retry, clips by drag and keyboard, handoff to service, both filter inspections, saved progress and chapter two at 350 XP.

node scripts/autolab-tools-e2e.mjs http://127.0.0.1:3045/autolab passed with prior chapter credits seeded. Checked both meter readings, reversed diagnostic conclusion and retry, three electrical comparisons, wrong tool, incorrect socket, ratchet strokes and timed torque, terminal repair and persistent earned tools. The earlier diagram run covered the meter before the comparison questions. This automation uses simulated viewports, keys and pointer actions.

The first four-tool production build passed with all 87 static pages. Fourteen Node test files and scoped ESLint passed.

## Accessories and oil
Development Chromium at 844 × 390 with touch enabled passed EXTENDED=1 node scripts/autolab-tools-e2e.mjs in diagram mode for the six Chapter 2 jobs. It rejects a 20 A fuse and attempting belt transfer with the tensioner at rest. OIL=1 passed the guided oil job in diagram mode, including misaligned pan, unseated band and overfill prevention, used oil, 4 L restored and reload. Practice setups seed prerequisite credits and exercise real service transitions. Fourteen Node files passed. Physical gestures and workshop accuracy still require review.
The nine-tool production build completed all 87 static pages. Scoped ESLint reported no findings.

The c4ec920 production server passed EXTENDED=1 in Chromium diagram mode and OIL=1 with the 3D renderer. CHAPTER=1 passed in 3D including both air filters, XP recovery and Free Lab. Workstation exploration passed with no captured errors. Software rendering reported 3263 ms ready time and 5.50 animation callbacks per second. The targets for physical devices remain unverified.

## Guided Chapters 3 and 4
Use ENGINE=oilPump, ENGINE=gasket, ENGINE=coil, ENGINE=plug or ENGINE=compressionTest with node scripts/autolab-tools-e2e.mjs and a diagram URL. Each run seeds prior credits and exercises one real order. All five passed in development Chromium with a touch-enabled 844 × 390 viewport, keyboard and pointer input. Checked incomplete pump return, forced connector travel, complete refitting, compression comparison rejection then correction, restart and empty tray on reload. The first three runs predate the final plug and compression controls. No full four-chapter continuous unseeded test yet.

The twelve-tool production build completed all 87 static pages. All fourteen Node files and scoped lint passed. CHAPTER=1 passed in production diagram mode with the empty and first-earned toolbox counts on the career map. The four-chapter integration test runs with JOURNEY=1 CHAPTER=1 node scripts/autolab-game-e2e.mjs and the diagram URL. It uses the exported S1 inventory to identify the correct choices.
The production diagram spark plug regression passed, including socket alignment, extension depth, wrong size, torque, connector retention and restart.

## Continuous play and Chapter 5
The dd6327d production application passed the new-profile diagram JOURNEY run with CHAPTER=1. It completed 23 lessons and all 14 orders in Chapters 1 through 4, earned 12 tools and reached Chapter 5 in one browser profile without setting credits in test code. The test uses authored answers. Production workstation exploration passed with no collected errors, 3711 ms until ready and 4.65 RAF callbacks/s on software rendering with other testing in progress.

In development Chromium at 844 × 390, individual diagram orders maf, vacuum, injector, fuelPump and oxygen passed with earlier credits provided. Tested incorrect airflow conclusions, incorrect Torx size and direction, clamp interlocks, invalid regulator settings, incorrect delivery choice, lock ring tabs, seal check and warm restart. Fourteen Node test files passed after the inlet assessment moved into the state model. Scoped ESLint passed.

ENGINE=maf INTAKE=1 node scripts/autolab-tools-e2e.mjs in development diagram mode passed all five Chapter 5 orders in sequence. It seeds earlier work and the Chapter 5 lessons, checks clearing an empty search result, uses all nine new tools, reaches Managing heat and verifies 21 tool credits after reload.
The Chapter 5 production build generated all 87 static pages.

## Guided Chapters 6–9

The development Chromium diagram runs below each reached the next chapter and checked saved chapter tools, a completed service and an empty tray after reload. The harness seeds prior credits and lesson completion. It uses an 844 × 390 touch-enabled viewport with pointer, slider and keyboard operations. Chapter 6 passed five jobs, Chapter 7 passed five, Chapter 8 passed three and Chapter 9 passed two. These were successive runs during integration.

```sh
ENGINE=hose GROUP=6 node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3055/autolab?diagram=1'
ENGINE=wheel GROUP=7 node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3055/autolab?diagram=1'
ENGINE=bearing GROUP=8 node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3055/autolab?diagram=1'
ENGINE=axle GROUP=9 node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3055/autolab?diagram=1'
```

The 14 Node test files passed at the save checkpoint. The previous 6ccf4bf production exploration passed with 4018 ms ready time and 5.50 software RAF callbacks/s. The new engine stand controls have no integrated browser result yet.

At 4f852d0 scoped ESLint passed and the production build generated 87/87 static pages. Production workstation exploration passed with no collected errors, 2790 ms ready time and 4.96 animation frame callbacks/s under software rendering. The Chapter 1 production diagram replay passed, including guided filter jobs, 350 XP, reload and Free Lab. This run did not verify a physical GPU or Railway deployment.

## Checkpoint A47 · guided engine stand

Production build at this revision, local server on 127.0.0.1:3160, headless Chromium (/opt/pw-browsers/chromium), diagram mode, 844×390 touch viewport.

- `node --test scripts/autolab*.test.mjs`: 126/126 passed. New toolkit tests: every stand tool step maps to a fixture that receives the full step. Hand steps have stand-specific advice. A wrong head bolt is refused. A reload at bolt 14 of the tightening passes restores the exact deck log and next step. All 21 Free Lab examples are accepted by their fixtures. Guided step counts: timing 63, headService 105, headSeal 107, rebuild 263. The existing every-job loop now includes the four stand orders and still sees every registered tool.
- ESLint on app/autolab and scripts/autolab*.mjs: clean. `npm run build`: passed.
- `ENGINE=timing GROUP=10 autolab-tools-e2e.mjs`: exit 0. All four orders completed in one session with earlier chapters seeded, then a reload confirmed all 21 Chapter 10 tool credits, an empty tray and the Chapter 11 heading. Logged browser actions: timing 248, headService 349, headSeal 360, rebuild 918. The run tried a wrong choice once per fixture family (wrong trial-mark direction, reuse chain, deck over limit, intake leak path, bore and journal over limit, reuse rings, an oversize feeler leaf, wrong head bolt, unbalanced hoist, overfilled oil, over-spread ring) and checked the refusal before continuing. All eight quarter turns were made through the turning bar.
- `ENGINE=timing` alone: passed. Regression: `autolab-e2e.mjs` passed (running RAF 24.3/s, not a GPU benchmark), `CHAPTER=1 autolab-game-e2e.mjs` passed, `EXTENDED=1 autolab-tools-e2e.mjs` passed, `ENGINE=axle GROUP=9` passed.
- Free Lab, ad hoc Playwright script (not committed): Stand hoist, Timing gauge, Bore gauge, Pin press, Angle torque fixture and Reverse-sequence socket each completed their training example with no page errors.
- Not run: Chapter 10 from an empty profile, 3D/WebGL, physical devices, assistive technology, Railway.

## Checkpoint A50 · learning path Milestones 0–1

Production build at this revision, local server on 127.0.0.1:3160, headless Chromium (/opt/pw-browsers/chromium), diagram mode.

- `node --test scripts/autolab*.test.mjs`: 131/131 passed (new: evidence rule, term order, real part ids, beat walk with reload; career: old saves keep progress).
- ESLint on app/autolab and scripts/autolab*.mjs: clean. `npm run build`: passed.
- `autolab-path-e2e.mjs`: all 8 lessons from an empty profile at 844×390 (four-needs at 667×375). One wrong answer and one wrong part per lesson with feedback checked, a reload mid-question with resume, 400 XP, air job unlocked, no page errors. Screenshots reviewed.
- `CHAPTER=1 autolab-game-e2e.mjs` (flashlight drill, both filter jobs, 600 XP after reload, Chapter 2 unlocks), plain `autolab-game-e2e.mjs`, `autolab-e2e.mjs`, `EXTENDED=1` and `ENGINE=timing GROUP=10` tools e2e, `autolab-career-e2e.mjs` (Workshop lesson screen, 400 to 500 XP), `autolab-exam-e2e.mjs` (10,150 to 10,300 XP) and `autolab-bay-e2e.mjs`: all exit 0.
- Not run: find-it in 3D/WebGL, physical devices, assistive technology, Railway.

## Checkpoint A52 · cutaway explainers

Production build, local server on 127.0.0.1:3160, headless Chromium with SwiftShader.

- `node --test scripts/autolab*.test.mjs`: 131/131. ESLint clean. `npm run build`: passed.
- `autolab-path-e2e.mjs`: passed from an empty profile; the 3D view became ready in all four cutaway lessons and dragging the piston turned the crank. `CHAPTER=1 autolab-game-e2e.mjs` and `autolab-e2e.mjs`: passed.
- Screenshots reviewed at 844×390 (DPR 1 and 2) and 667×375: sealed and open fire, crank with trails, the four strokes, every missing-need case.
- Not run: frame rate on a Chromebook or phone (SwiftShader timing is not representative), screen readers, Safari.

## Checkpoint A52 part 2 · see-through car lessons

Production build, local server on 127.0.0.1:3160, headless Chromium with SwiftShader.

- `node --test scripts/autolab*.test.mjs`: 131/131. ESLint clean on the changed files. `npm run build`: passed.
- `autolab-path-e2e.mjs`: passed from an empty profile, with a ready 3D view required in all eight lessons. `CHAPTER=1 autolab-game-e2e.mjs` and `autolab-e2e.mjs`: passed.
- Screenshots reviewed at 844×390 (DPR 1 and 2): painted-to-glass fade, every car-jobs system, clutch pressed and slipping, the bay off/fan/cool/cap frames, steam on a hot cap, cooled bay, both filter paths and a clogged filter.
- Measured in SwiftShader, 844×390, full resolution: cutaway lessons about 48–53 fps at about 16k triangles; car lessons about 10–17 fps at 122k–135k triangles, pixel-bound. Not representative of a GPU; not measured on a Chromebook or phone.
