# Resume AutoLab

Use sinonymNA/sinonlearning, branch codex/autolab-workshop, [draft PR 2](https://github.com/sinonymNA/sinonlearning/pull/2). Read the scoped AGENTS.md checkpoint policy. Run git status and git log -3 --oneline before editing. The app is at /autolab. Keep the current career credits, part IDs, service interlocks and independent Expert cases.

## Done at this checkpoint · A47

All four Chapter 10 orders run in guided Career through the toolbox. toolkit.mjs registers 21 stand tools (chapter 10, `onJob`, with `stand` family and a Free Lab `sample`). `fixture()` returns `{ stand, step }` for them, maps Bench ratchet to the socket ratchet and Pre-oiler to the priming pump, and routes the first head bolt pass (Torque wrench) to the deck fixture. Toolbox.jsx renders StandFixture.jsx, which passes the live `s.service` and `s.angle`. Coach.jsx forwards `next.bolt`, keeps the tool fitted for the next bolt in a pass and for further quarter turns, and uses `standAdvice` (overhaul.mjs) for hand operations instead of the generic filter wording.

## Done · A50 steps 1–2

Lesson engine v2 (`path.mjs`, `Scenes.jsx`, `Study.jsx`, `study.css`) and Milestones 0–1 replace Chapter 1's lessons. See CURRENT_STATE for the rules and the grandfathering.

## Next action · measure, then A50 step 3

1. Open the car-jobs and bay-rules lessons on a real school Chromebook and a phone (DevTools performance panel, or watch for stutter). `.ls3-stage` carries `data-calls`, `data-tris` and `data-scale` (the adaptive resolution; below 1 means it stepped down). If the car scene stutters, the levers are: drop the real-body fade on slow devices, simplify the wheels and struts (about 34k triangles), or switch the coloured parts to Lambert shading.
2. Four-strokes: add the spec's wrong-timing spark failure (spark during intake makes a backfire), using `cutaway.js`.
3. Then Milestone 2 "Keeping it alive" in `path.mjs` (friction and oil, oil path, heat and coolant, thermostat, radiator and fan) with `replaces` for the old oil and cooling lessons, built straight to VISUALS.md: cutaway for oil inside the engine, `carscene.js` for the cooling loop (the radiator, fan, cap and heat glow already exist). Keep `autolab-learning.test.mjs` green and extend `autolab-path-e2e.mjs`.

## Later · A49 then A48

1. A49 stand pacing. The rebuild is 263 guided steps (918 logged browser actions). Proposal: after the first cylinder of an identical operation is done correctly with the fixture, offer "Repeat for cylinders 2–4", which applies the same `work()` calls one by one so every interlock still runs. Keep wrong-choice checks on the first cylinder and on every measurement (the four ring gaps differ). Update the counts in autolab-toolkit.test.mjs and the limits in autolab-tools-e2e.mjs.
2. A48 acceptance. Run Chapter 10 from an empty profile and in 3D (WebGL), then repeat the acceptance audit in QUALITY_AUDIT.md. Physical mobile and desktop GPU performance, instructor review, accessibility, persistence and Railway deployment are still unverified. Keep Chapter 11 blind.

## Checks

Use Node 24 and npm ci if dependencies are absent. On this container Chromium is /opt/pw-browsers/chromium (set CHROMIUM_PATH). Start the production server in a separate process and run graphics tests serially.

```sh
node --test scripts/autolab*.test.mjs
node_modules/.bin/eslint app/autolab scripts/autolab*.mjs
npm run build
npm run start -- --hostname 127.0.0.1 -p 3160
node scripts/autolab-e2e.mjs http://127.0.0.1:3160/autolab
CHAPTER=1 node scripts/autolab-game-e2e.mjs 'http://127.0.0.1:3160/autolab?diagram=1'
node scripts/autolab-path-e2e.mjs 'http://127.0.0.1:3160/autolab?diagram=1'   # SHOTS=<dir> saves screenshots
ENGINE=timing GROUP=10 node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3160/autolab?diagram=1'   # about 12 minutes
ENGINE=timing node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3160/autolab?diagram=1'            # timing only
```

Regenerate inventory with node scripts/autolab-registry.mjs --write and node scripts/autolab-assets.mjs --write after model changes. Save a new scoped checkpoint after each milestone and before limits.
