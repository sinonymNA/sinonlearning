# Current development checkpoint

## Latest save · See-through car lessons (A52, part 2)

All eight Chapter 1 lessons now teach with 3D scenes. The four remaining flat lessons (car-jobs, power-flow, bay-rules, air-paths) use a see-through version of the real S1 car (`app/autolab/carscene.js` on the shared `studio.js`): the painted car fades to glass, each system lights up in its colour, the drivetrain carries gold power and the clutch really separates, the hot bay glows red with pressure rings and steam, and the two air paths carry dirt that stops at the filters. Flat drawings stay as the no-WebGL fallback with the same controls. **The car scene is about 4–8 times heavier than the cutaway and has not been measured on a Chromebook**; it lowers its resolution automatically when frames are slow.

## Previous save · 3D cutaway explainers (A52, part 1)

The user rejected the flat lesson drawings ("terrible visuals for how a car works") and supplied a style spec plus concept images. Four of the eight path lessons (fire-push, push-spin, four-strokes, four-needs) now use a real-time 3D cutaway engine, `app/autolab/cutaway.js`: a sectioned block and head, piston with rings, connecting rod, an offset crank with counterweights, valves with springs, spark plug and injector, posed by `cycle()` from sim.mjs. Gas particles, fire, spark and gold force arrows follow the visual language in [VISUALS.md](VISUALS.md). The old SVG drawings remain as the no-WebGL fallback. Car-jobs, power-flow, bay-rules and air-paths are still flat (**4 of 8 lessons upgraded**). Not measured on a Chromebook or phone.

## Previous save · Learning path v2, Milestones 0–1 (A50 steps 1–2)

Chapter 1 of Career is now **"What a car is and why it runs"**: 8 new lessons from zero knowledge, then the two filter jobs. Milestone 0: What a car does, Following the power, Rules of the bay. Milestone 1: Fire pushes a piston, From push to spin, Four strokes, The four needs, Two kinds of air filter. **8 of 8 path lessons** pass in Chromium from an empty profile. Chapters 2–11 still use the old lessons (about 8 of 45 planned path lessons exist). Quality estimate unchanged at 54/100.

- Lesson engine v2 (`app/autolab/path.mjs`, pure ESM): five beats (Why, See it, Try it, Check, Find it) and a done screen. Progress is saved per beat in `s.learning.study`; finished ids go in `s.learning.studied`. A wrong answer shows that choice's own explanation and a retry. Credit comes on completion: mistakes are explained, not punished.
- Content rules are tested (`scripts/autolab-learning.test.mjs`): every check answer cites the see/play lines that teach it, and its key words must appear there. A lesson may only use words it or an earlier lesson defines (22 glossary terms, at most 5 new per lesson). Find-it targets are real part ids.
- `Scenes.jsx`: one original interactive SVG explainer per lesson. The learner must reach its goal before "I've got it" unlocks. The four-strokes scene runs the real `cycle()` from sim.mjs. `Study.jsx` and `study.css` are the lesson screen (landscape, small-height layout, reduced motion guarded). It opens from guided Career and from the Workshop (`?play=workshop`).
- Old saves keep their place. A path lesson counts as done if studied, if Chapter 1's jobs are already qualified, or if every old lesson it replaces was credited (bay-rules replaces lessons 0–1, air-paths replaces lesson 40). Eight lessons at 50 XP replace three, so a veteran's total rises by 250 XP (seeded graduate: 9,900 to 10,150).
- No tool drill blocks a lesson now. The flashlight is trained just before the first filter job.
- Not verified: find-it in 3D/WebGL, physical phones, screen readers, instructor review of the lesson text.

## Previous save · Guided Career through Chapter 10 (A47)

**38 of 38 career repairs (100%)** have passed the guided browser flow across revisions. This counts feature coverage, not release quality. **63 tools** are registered (21 new Chapter 10 stand tools). The full quality estimate stays at **54/100** until the acceptance audit is repeated. Hardware, mechanical review and release verification remain open. See [the next action](NEXT_SESSION.md), [development log](DEVELOPMENT_LOG.md), [test evidence](TEST_RESULTS.md) and [remaining work](TASK_BACKLOG.md).

Chapters 1–4 passed together from an empty profile. Later chapter runs seeded earlier credits and tested actual job transitions in the landscape diagram view. Chapter 10 now runs in guided Career. Timing, head service, head gasket and rebuild passed in one Chromium run with earlier credits seeded (diagram mode, 844×390 touch viewport). The run then reloaded and confirmed all 21 Chapter 10 tool credits. The five stand fixtures (StandTools, TimingTools, DeckTools, EngineGauge, RebuildTools) open from the toolbox through StandFixture.jsx. Each tool has a Free Lab training example. Not yet verified: Chapter 10 from an empty profile, in 3D/WebGL or on a physical device. The rebuild takes 263 guided steps (about 900 browser actions), which is too long for a class period. See KNOWN_ISSUES. Chapter 11 retains the Expert customer files and was not touched.

## Repository and earlier milestones

Use the codex/autolab-workshop review branch based on 571edfe, PR 2 into claude/classroom-arcade-build-pfy4tb. The application and notices are at /autolab and /autolab/credits. /autolab?diagram=1 bypasses WebGL. Railway deployment is unverified. Commercial acceptance is open.

The S1 training model has 243 selectable entries, including 231 physical groups after exclusions. The engine, transmission roller fixture, service graph, diagnosis and 50 lesson activities share a per-browser project. All 30 requested work-order topics plus eight additional jobs have rule paths. Each of the 25 single-fault diagnostic exercises leads to service. These counts describe training models with uneven depth and do not establish manufacturer accuracy, independent verification or production readiness.

Read SERVICE, SIMULATION_SPEC, VEHICLE, CURRICULUM and COMPONENT_REGISTRY for assumptions and limits. TEST_RESULTS records the coverage of specific revisions.

Checkpoint 64d5c32 introduced per-position fastener passes and recovery for interrupted service and damaged local records. The two initially blocked pump paths share a fix verified through the diagnosis-to-repair browser flow. This supersedes the earlier pump limitation. The unassisted workflow, geometry and device acceptance criteria still need separate verification.

The earlier application build at 64d5c32 passed. Across two revisions, browser coverage includes the complete set of guided diagram orders, cases and 50 lesson paths, plus focused 3D, history and recovery checks. Standalone pump, head removal, gasket and rebuild have been rerun with the revised code. Full 3D service coverage remains open. The provisional audit is 52/100. See TEST_RESULTS before using any counts as acceptance evidence.

The title screen opens at /autolab. Choose Career to meet Leo, then Start lesson. Free Lab opens exploration directly. Chapter one leads to engine and cabin filter service. Free practice remains open. See CURRICULUM for credit rules and TEST_RESULTS for the scope of the seeded graduation run. Career data and measurement history live on this device. Performance remains below target in software rendering.

At 4dd51fa the production build passed. All 25 Expert UI paths were exercised in diagram mode across two runs with preloaded earlier credits. Independent field review is open. REFERENCES records six public conceptual sources.

The game menu defers 3D mounting until a player chooses a workspace. Leo introduces each chapter and presents the existing 50 lessons through dialogue, part selection and knowledge checks. The two introductory filter orders use a simplified set of action buttons in the viewport. Later guided repairs have a mentor in the workshop panel. Expert diagnosis keeps the player responsible for the evidence. The shared device save still uses the existing account or guest key. Direct workstation access for the original training interface is /autolab?play=workshop.

Guided Career shares the saved vehicle with Free Lab. Finishing an interactive lesson requires the original condition and assessment checks. Chapter one now includes both filter repairs in the in-view controls and unlocks Tools and starting at 350 XP for a new player.

Landscape checkpoint supersedes the portrait layout on phones. Forty-two interactive tools and the first 34 career services now use the guided fixtures. The provisional quality assessment is 54/100. See TEST_RESULTS and QUALITY_AUDIT. No Railway verification.
