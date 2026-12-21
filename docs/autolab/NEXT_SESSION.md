# Resume AutoLab

Use sinonymNA/sinonlearning, branch codex/autolab-workshop, [draft PR 2](https://github.com/sinonymNA/sinonlearning/pull/2). Read the scoped AGENTS.md checkpoint policy. Run git status and git log -3 --oneline before editing. The app is at /autolab. Keep the current career credits, part IDs, service interlocks and independent Expert cases.

## Done at this checkpoint · A47

All four Chapter 10 orders run in guided Career through the toolbox. toolkit.mjs registers 21 stand tools (chapter 10, `onJob`, with `stand` family and a Free Lab `sample`). `fixture()` returns `{ stand, step }` for them, maps Bench ratchet to the socket ratchet and Pre-oiler to the priming pump, and routes the first head bolt pass (Torque wrench) to the deck fixture. Toolbox.jsx renders StandFixture.jsx, which passes the live `s.service` and `s.angle`. Coach.jsx forwards `next.bolt`, keeps the tool fitted for the next bolt in a pass and for further quarter turns, and uses `standAdvice` (overhaul.mjs) for hand operations instead of the generic filter wording.

## Next action · A50 learning path (priority over A49)

User testing found the game does not teach: 38 of 50 lessons quiz on content shown only after the question, there is no starting point for a beginner, and the incomplete 3D model is the only picture of each idea. Follow [LEARNING_PATH.md](LEARNING_PATH.md): build lesson engine v2 with its content test, then Milestones 0 and 1, tested from an empty profile. The engine stand becomes an elective.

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
ENGINE=timing GROUP=10 node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3160/autolab?diagram=1'   # about 12 minutes
ENGINE=timing node scripts/autolab-tools-e2e.mjs 'http://127.0.0.1:3160/autolab?diagram=1'            # timing only
```

Regenerate inventory with node scripts/autolab-registry.mjs --write and node scripts/autolab-assets.mjs --write after model changes. Save a new scoped checkpoint after each milestone and before limits.
