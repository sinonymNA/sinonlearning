# Resume AutoLab

Use sinonymNA/sinonlearning, branch codex/autolab-workshop, [draft PR 2](https://github.com/sinonymNA/sinonlearning/pull/2). Read the scoped AGENTS.md checkpoint policy. Run git status and git log -3 --oneline before editing. The app is at /autolab. Keep the current career credits, part IDs, service interlocks and independent Expert cases.

## Next action · A47

Connect the Chapter 10 timing order first. The five JSX fixtures and their CSS are saved in app/autolab. Keep the existing service logic in overhaul.mjs, deck.mjs and timingStand.mjs. None of the five is registered in the guided toolbox at this checkpoint.

1. Register the stand tools and timing job in toolkit.mjs. Map guide steps to fixtures with the full step object. Reuse the ratchet, torque wrench and primer where compatible. Provide a safe training example for Free Lab.
2. Route Power unit stand, Stand hoist and Closed fill station to StandTools. Route Crank turning bar, Timing pins, Tensioner pin and Timing gauge to TimingTools with the current service and angle. Route inspections to EngineGauge. Route valve spring, ring, rod and pin handling to RebuildTools.
3. Use DeckTools with the current service and step for head bolt release, removal and both tightening passes. Forward next.bolt to work in Coach.jsx. Preserve partial passes across reload. Handle repeated 90° turns, indexed parts and the final pre-oil, unlock and restart.
4. Extend scripts/autolab-tools-e2e.mjs and autolab-toolkit.test.mjs with the new selectors, realistic operation limits and the four orders timing, headService, headSeal and rebuild. The current 50-step browser and 55-step unit bounds are too short. Test failed choices, resume and a complete run before updating counts. Keep Chapter 11 blind.
5. Repeat the acceptance audit. Test the full career without seeded credits, physical mobile and desktop GPU performance, instructor review, accessibility, persistence and deployment. Railway is unverified. See KNOWN_ISSUES.md and TASK_BACKLOG.md.

## Checks

Use Node 24 and npm ci if dependencies are absent. Start npm run dev -- --hostname 127.0.0.1 -p 3055 for the diagram commands in TEST_RESULTS.md. Use the production checks below and record their actual outcomes. Start the server in a separate process. Run graphics tests serially on CPU-only hosts.

```sh
node --test scripts/autolab*.test.mjs
node_modules/.bin/eslint app/autolab scripts/autolab*.mjs
npm run build
npm run start -- --hostname 127.0.0.1 -p 3160
node scripts/autolab-e2e.mjs http://127.0.0.1:3160/autolab
CHAPTER=1 node scripts/autolab-game-e2e.mjs 'http://127.0.0.1:3160/autolab?diagram=1'
```

Set CHROMIUM_PATH if necessary. Regenerate inventory with node scripts/autolab-registry.mjs --write and node scripts/autolab-assets.mjs --write after model changes. Save a new scoped checkpoint after each milestone and before limits.

## Integration notes for 4f852d0

The saved stand files have default exports. Pass the current guide step and an onComplete callback. DeckTools also receives w (s.service). TimingTools also receives w and angle (s.angle). Check the existing tool names against overhaul.mjs before registering. The bench uses Bench ratchet instead of a size-specific tool name and Pre-oiler instead of Priming pump. Map those explicitly. Never rely on the generic air-filter replacement message on a stand job.

The following selector notes describe intended interactions for future browser coverage. They have not been verified in a full Career session.

- StandTools uses stand load transfer, hoist balance and travel, or oil and coolant volumes. The mount exercise requires isolation and fluid recovery before load transfer.
- TimingTools covers the crank travel, crank and cam pins, one-tooth trial offsets, the three chain references and plunger travel. Confirm all eight quarter turns in the timing order.
- DeckTools uses Head bolt plus the current bolt ID, Bolt stroke, and Bolt rack lift. Check a wrong bolt and reload during the second pass.
- EngineGauge has separate measurement fixtures. Derive expected values from the S1 stand data, including the four different ring gaps. Check rejection of incorrect interpretations.
- RebuildTools handles spring travel, ring opening, piston travel, bore alignment and pin travel. Releasing stored tension and keeping matched parts indexed are essential.
