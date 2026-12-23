# Everyday Economics: progress

A workspace inside Sinon Story Studio (`/studio/economics`). It uses the same projects, player, timeline, maps, sound and export as the history side. The request is a build in six milestones; this file says where it stands and where to resume.

## Baseline, before any of this work

`npm run arcade:test` 738 pass, `tsc` and `eslint` clean, `npm run build` fine, `scripts/studio-e2e.mjs` 27 of 27 parts, `scripts/studio-fit-check.mjs` fine in 2,886 scenes. No failures existed beforehand.

## Decisions

- **One storyboard format.** `storyboard.econ` (numbers, scenarios, sources, datasets) and one scene type, `econ`, holding `objects`. Old episodes have neither and open unchanged.
- **Three layers.** Sums (`src/studio/econ/exact.ts`, `units.ts`, `formula.ts`, `model.ts`, `loan.ts`) know nothing of pictures. Timing (`stage.ts`) knows nothing of money. Drawing (`scenes/econ/`) does no arithmetic of its own.
- **Exact fractions** (BigInt), rounded only when shown or where a loan rounds to cents.
- **A thing keeps its identity by its `id`.** The same id in the next scene moves on from where it was; there is no hidden state between frames.
- **A loss is never drawn as a share of the total.** It is a hatched amount, named "short by", or a bar below zero.
- **Pushing.** The specification says not to push unless asked. The author asked separately for all work to go on `codex/autolab-workshop`, so it is pushed there and nowhere else. Nothing is deployed.

## Milestones

| | What | State |
|---|---|---|
| 1 | One film, fully editable: format, sums, bindings, editor, save, export, the burger | Done, see below |
| 2 | Economics in motion: graph editor, causes, objects into charts; sneaker, basket, income | Next |
| 3 | Personal finance: calendar, loans, ownership, saving, comparisons; payday, car, saving | |
| 4 | Connected worlds: neighbourhood, supply chain, datasets, sources, playback | |
| 5 | Production polish: timeline, sound, captions, shortcuts, ten styles, both shapes | |
| 6 | Release checks, guide | |

### Milestone 1: what was checked

- `node --test arcade-server/tests/studioEcon.test.mjs`: the sums, unsafe formulas, units, circles, missing values, scenarios, the $16 and $12 figures, proportional bands, continuity, save and reopen, old episodes, the contextual actions.
- `node scripts/econ-e2e.mjs <server>/studio <outDir>` on a production build:
  - `launch` opens on the burger, stopped, with Play
  - `price` $15 to $16 to $12 in the Numbers panel reaches every scene; undo twice; scrub back; save, reload, reopen
  - `hands` pick, drag, nudge, resize, copy, delete, a place of its own in tall videos
  - `actions` change one thing, before and after, hold, ribbons into a waterfall
  - `blank` a scene from nothing, a shared number, cutting it loose, a formula, a circle refused
  - `product` a copy of the film with the burger swapped for a coffee
  - `timing` bars and frame numbers edit the same time; a move is a press and a drag
  - `history` a history episode opens as it was and can hold an economics scene
  - `offline` edit, save, reopen and export a 1080p MP4 with the network off
- Contact sheets in both shapes: `node scripts/econ-shots.mjs <dev>/studio burger out.png [--tall] [--set price=12]`.

Measured: 35 s of 1080p film exported in 84 s in headless Chromium with software rendering on 4 shared cores. A laptop with a hardware encoder has not been measured.

## Resume here

Milestone 2: `graph` and `causes` objects, then the sneaker, basket and income films.
