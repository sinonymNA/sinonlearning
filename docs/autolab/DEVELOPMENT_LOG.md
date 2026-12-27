# Development log
- Inspected baseline, routing, auth, application isolation, deployment scripts and Arcade instructions. Installed locked dependencies. Split procedural models, pure ESM logic, and React controls.
- Integrated engine and car, timing and shared state, service, diagnostics and lessons. Added eight representative path overlays and roller wheel rotation. Seven test files passed.
- Pushed bef26ee. Added software render fallback, camera history, four preset views, 13 service orders and rule tests. Recovered dev route after stale cache.
- Checkpoint 24bc1e1 passed the four serial Chromium suites. Added fuel, vacuum, gasket, pump, suspension, bearing, CV, rotation and compression fixtures. Added keyboard camera translation, cylinder validation and an inventory generator. Formatted the feature and its tests. The seven Node test files passed again.
- e3fa328 passed build and browser checks of rotation and injector service. Added four stand procedures and clutch service, a workshop, diagram fallback and a generated selection catalog. Added separate roller verification and negative fixture tests. Corrected the stand disassembly sequence so valve extraction follows head removal. Added in-place liner measurement, inspection of removed groups in isolation and automatic periodic saves in the fallback.
- 2e980cb passed build. The production browser sweep found a pump service conflict. Moved the belt operation ahead of opening the sump and made the lift constraints shared. Added recovery for interrupted older orders, individual two-pass S1 deck fastener operations, checked nested save structures and browser tests for the case sweep, assisted practice and damaged saves.
- 64d5c32 passed the updated WebGL exploration run, full lesson sweep in diagram mode, two diagnosis handoffs, an interrupted pump job and independent/assisted recovery. Expanded the browser scripts to support all lessons, forced regression draws, mid-clamping reload and prior project recovery.
- The production build of 64d5c32 completed with all 87 static pages. The following commit 4221fd4 changed the test scripts and documentation only. See TEST_RESULTS for reproduction and checkpoint-specific evidence.
- 5b759a8 deferred chassis geometry, reduced engine draw calls, moved Access controls, and added saved component review rounds.
- Added the S1 career path, Expert customer exams, a persistent test notebook, pinned timing gauges and a manual two-revolution check. Removed diagnostic instrument prompts from exams after reviewing the first graduation run. Retested with manual point selection and a reload.
- 4dd51fa passed the course opening, Expert credit retry and all customer service paths across two diagram runs. Fixed the test harness after a head-service reload and documented six public sources.
- Built the illustrated menu, free exploration entry, chapter dialogue, map, three Leo poses and interactive lesson coach. Corrected battery occlusion, added in-context inspection and moved the two filter jobs into the guided viewport. Retained the prior workstation for practice and regression suites.
- Added landscape rotation gating, Leo's persistent toolbox, live 3D flashlight picking, clip manipulation and electrical training. Evidence comparison exposed and corrected a model error where starter cable loss was being included in voltage at the battery posts. Extended guided service to terminal and battery work.

A36–37 added fuse and belt operation, battery, starter and charging jobs and oil service. Corrected an overlap in the belt diagram after reviewing the tensioner at 80% travel. The same service state machine handles diagram and 3D career sessions. Automated fixtures seed earlier lesson credit in an isolated Chromium context.

A38–40. Extended the guided repair controls through ignition and compression. Added a chapter-by-chapter tool list to the career map, original connector, primer, plug and pressure fixtures, and a regression that derives tool coverage from the service graph. The engine job script accepts ENGINE=<order ID>. Added an unseeded four-chapter Playwright path using JOURNEY=1 CHAPTER=1.

A40–42. Completed the unseeded first four chapters in production diagram mode. Added airflow comparisons, a searchable toolbox, job-based tool awards and five more guided repairs. The inlet knowledge check records incorrect conclusions and survives project serialization. The workshop remains available for expert cases and later orders.

## Checkpoint after 6ccf4bf · Chapters 6–9

- Added cold coolant recovery, vacuum fill, pressure hold and warm checks. The wheel and brake fixtures teach star order, tread and runout measurement, caliper support, brake seating and hydraulic checks.
- Added loaded suspension handling, hub extraction, axle protection, geometry checks, clutch centering and guarded roller verification. Leo now previews chapter goals, tool unlocks and retry reasons.
- The four chapter runs added 15 guided repairs, bringing coverage to 34/38 (89%) across revisions. This is guided job coverage only. The development quality estimate stays at 54/100.
- Preserved five Chapter 10 fixture modules with their CSS. They are not yet connected to Career. See NEXT_SESSION for wiring and verification steps.
- Added ongoing checkpoint instructions to the repository. Keep backups on the review branch, with no automatic merge or deployment.

### Saved checkpoint 4f852d0

Confirmed the code revision on GitHub on codex/autolab-workshop. Production build, exploration and Chapter 1 replay passed. Guided repair browser coverage across revisions stands at 34/38 (89%). Resume A47 by integrating the Chapter 10 timing order into Career. See NEXT_SESSION.md for the fixtures, remaining orders and verification steps.

### A47 · Chapter 10 guided engine stand

- Registered 21 stand tools in toolkit.mjs with fixture families and Free Lab examples. The stand orders joined the guided order list, so Career opens them in the in-view coach.
- Added StandFixture.jsx and routed the five saved fixtures from the toolbox with the live service record and crank angle. The bench ratchet, priming pump and torque wrench are reused.
- Coach.jsx forwards the head bolt ID, keeps the fitted tool for repeated bolts and quarter turns, and has stand-specific wording for hand steps (standAdvice in overhaul.mjs).
- Unit and browser tests cover all four orders, wrong choices, resume during the second bolt pass and the tool credits. Guided coverage is 38/38 orders across revisions (diagram mode, seeded credits). Quality estimate unchanged at 54/100. Open: stand pacing (A49), empty-profile and 3D runs, devices and deployment.

### Learning path review

User testing: "there is no teaching… it's quizzing on random stuff you don't know". Measured 38/50 lessons whose answers are absent from the text shown before the question. Wrote LEARNING_PATH.md (lesson format v2, ten milestones from zero to graduation, engine stand as an elective, model audit). Added A50/A51 and lowered A49. No code changed.

### A50 · Lesson engine v2 and Milestones 0–1

- New `path.mjs` (lessons, glossary, beat state machine), `Scenes.jsx` (8 interactive SVG explainers), `Study.jsx` and `study.css` (lesson screen). Chapter 1 now teaches what a car does and why an engine runs before the filter jobs.
- The content test enforces the rule the old lessons broke: every answer is taught on screen first, and no word is used before it is defined. Two of the new drafts failed it (gearbox and radiator used too early) and were fixed.
- Grandfathering keeps old saves in place; veterans gain 250 XP. Workshop mode now opens path lessons too (it would otherwise have shown the old panel).
- Updated the game, tools, career and exam e2e for the new Chapter 1 and added `autolab-path-e2e.mjs`. Screenshot review fixed the four-needs art (lines crossed the label) and an ambiguous wrong-part hint.

### A52 · 3D cutaway explainers

- The user's review of the flat drawings led to a style spec and two concept images. Wrote VISUALS.md (style, colour language, status) and built `cutaway.js`: one procedural three.js scene, posed by `cycle()`, with an instanced particle pool, fire volume, spark, force and torque arrows, trails and overlay labels that stack without overlapping.
- Scenes.jsx wraps it (`withCutaway`), keeping the SVG drawings as the fallback and every control label the tests use. Push-spin adds dragging the piston by hand.
- Bugs found by screenshot review: additive fire vanished on the light backdrop, a back-face-culled fire volume, the phase tween wrapping through extra strokes, a point light flooding the engine orange, and React removing the canvas when a status badge appeared (three.js now owns a separate stage node).
- New `scripts/autolab-lesson-shot.mjs` screenshots any lesson beat directly. The path e2e now waits for the 3D view and drags the piston.

### A52 part 2 · See-through car lessons

- The user asked for the opening modules to be upgraded next. Built `studio.js` (shared studio, labels with insets, adaptive resolution, unlit ghost shader) and `carscene.js`, which builds the real S1 model, drops the engine internals, merges static parts per colour and keeps wheels, clutch, fan, hood and radiator cap live. Car-jobs, power-flow, bay-rules and air-paths now use it; the SVG drawings stay as the fallback with the same control labels.
- Found by screenshot review: the headlight hid the drivetrain, the tyre hid the brake (wheels now go clear in that view), grey parts competed with the focus (unfocused systems now fade), the clutch and fan were hidden behind the gearbox case and radiator (an X-ray fade), blue + red heat read as pink (heat now tints strongly to red), white steam vanished on the light backdrop (shaded puffs), and the painted intro faded before the model finished loading.
- Performance: 260k triangles at first. Dropping the hidden engine internals and drawing transparent two-sided shells in one pass brought it to about 135k; a cheaper unlit ghost shader and adaptive resolution followed. The lesson shot script now prints fps, draw calls and triangles.
- The first-lesson shot path now walks through the mentor intro; the path e2e now requires a ready 3D view in every lesson.
