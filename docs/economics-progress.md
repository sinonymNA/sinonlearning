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
| 2 | Economics in motion: graph editor, causes, objects into charts; sneaker, basket, income | Done, see below |
| 3 | Personal finance: calendar, loans, ownership, saving, comparisons; payday, car, saving | Done, see below |
| 4 | Connected worlds: neighbourhood, supply chain, datasets, sources, playback | Done, see below |
| 5 | Production polish: timeline, sound, captions, shortcuts, ten styles, both shapes | Done, see below |
| 6 | Release checks, guide | Under way |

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

### Milestone 2: what was built and checked

- **Graphs** (`graph.ts`, `scenes/econ/Graph.tsx`): curves from equations or tables; crossings found, with none, several, the same line and off the picture told apart; price, ceiling, floor, tax or subsidy; wanted, offered and actually sold kept apart; elasticity; shaded areas; old lines kept. 18 ready-made graphs. Consumer surplus under a shortage is refused until the author says who buys first.
- **"The price changes" and "A curve shifts"** are separate buttons that make separate scenes. A curve can be pulled on the picture; the pull changes one shared number.
- **People** (queue, demand steps, incomes in order, shares, Lorenz), **causes** (how, only if, after how long, how sure) and **charts of data** (eight forms; gaps stay gaps; a scale that does not start at zero says so).
- **Films:** sneaker (30 s), basket (30 s), income (25 s). Bread, milk, eggs, basket, car, house, factory, bank, government office, container, truck, ship, piggy bank, shoebox and calendar were drawn.
- Tests: `studioGraph.test.mjs`, `studioMotion.test.mjs` (answers worked out by hand). Browser parts `graph` and `people` build new scenes from a blank film with the editor's own controls.
- `node scripts/econ-fit-check.mjs <dev>/studio`: every film in both shapes, also with money 12,345 times larger, and every ready-made thing: 206 pictures, nothing leaves the frame or overlaps. `econ-shots.mjs <dev>/studio presets:graph out.png` shows them all.

### Milestone 3: what was built and checked

- **Six kinds of thing** share one renderer (`diagram.ts` lays out, `scenes/econ/Diagram.tsx` draws): a month of cash, loans, savings, two versions of a household, what a thing really costs, and a choice. Every bar, label and line has an id, so a calendar square becomes the bar of the same month.
- **Sums** (`cash.ts`, `loan.ts`, `grow.ts`, `plan.ts`, `xray.ts`): level loans, cards at the minimum or a fixed payment, student loans that wait, fees and the APR beside the rate on the note, extra payments; returns by step or path, fees, taxes, withdrawals, prices rising; equal months for both versions, with what is not spent kept as cash; cost to the wallet and economic cost, reconciled.
- **What is assumed is written under the picture**, in the author's words or the program's. A debt that would grow for ever is refused with the reason.
- 22 ready-made things, two more shapes for a breakdown (a paycheck, a house), and settings for all of them with the results shown as facts beside the controls.
- **Films:** payday (30 s), car (45 s), saving (30 s). The payday film ends on bars that read the calendar itself, so moving a date moves them.
- `studioMoney.test.mjs`: 17 tests against answers from a separate decimal calculation. Browser part `money` builds loans and a month from a blank film, a rate of nothing, an earlier due date, and opens it again.
- Fit check on the three films and all new ready-made things: 148 pictures, no faults.

### Milestone 4: what was built and checked

- **A town** (`flow`, drawn in `Flow.tsx`; sums in `ledger.ts`, streets in `town.ts`): eleven kinds of place, eleven kinds of payment. The same payments can be a neighbourhood, a web of ribbons (gross, or only the difference), or everybody's account. A loan is not income and paying it back is not spending. What does not add up is said beside the controls. Only the author can close a building; a count over a roof says "Measured" or carries the author's own claim.
- **The world** (`world`, `WorldMap.tsx`): stops, goods and payments in different line styles, amounts, days, shaded countries, circles, insets, a globe. A line is broken, and says so on the map, until its author ticks that it is the way really taken. It uses the map data and thinning the history side uses.
- **Dates** (`dates.ts`): one clock for a chart's marker, a map's layers, a counter and any formula with `now`. Years pass at an even pace and stand still when told to. A chart can be set against an earlier date.
- **Data** (`data.ts`, `DataPanel.tsx`): CSV or JSON, with columns, decimals, date order and missing marks shown before anything is kept; the file as it came and the list of steps stay with it; a newer file shows what it would change. `look(data, column, date)` never makes up a reading between two; `tax(income, data)` works band by band.
- **Sources** (`report.ts`): credits, a page of numbers and assumptions, and a list of what is unsettled in the export window. Real numbers name their publisher on the picture.
- **Causes** can name the scene that shows each arrow, and "Step through it" makes a scene for each.
- **Films:** one product, many places (40 s, invented); two kinds of work (40 s): monthly construction and manufacturing jobs, U.S. Bureau of Labor Statistics, public domain, taken from vega-datasets 3.3.1 without changing a number.
- `studioWorld.test.mjs`: 18 tests. One found that job counts such as 7,601 were being read as years when a file was brought in; fixed.
- Browser parts: `data` (an empty file changes nothing; brought in, charted, replaced, undone), `worlds`, `playback` (also: the same frame reached from the end is the same picture), `restore` (network off: import, edit, save as one file, open in an empty browser, identical).

Measured: 35 s of 1080p film exported in 84 s in headless Chromium with software rendering on 4 shared cores. A laptop with a hardware encoder has not been measured.

### Milestone 5: what was built and checked

- **Ten looks** with their own paper, colours and pattern; colours an author picked are matched to the look (`dressed`). Contact sheets of all ten viewed; burger, sneaker and product fit in the nine new ones in both shapes (1,080 pictures).
- **Timeline lanes** (`strips.ts`, `editor/Strips.tsx`): captions, the shape of the voice, own sounds, camera moves, named markers. Everything can be dragged and moved with Alt and the arrows, and snaps to cuts, markers and captions. Loop a moment, step a frame, move one cut without moving the rest, a taller timeline.
- **Captions**: SRT and WebVTT in and out; a file that is not captions changes nothing.
- **Sound**: own sounds with volume, fades and trimming; volumes for voice and effects; music fades; export with no sound.
- **Saved pieces** (`kit.ts`) with the numbers they need, across films, as files, and with copy and paste.
- **Editor**: shape of the video in the top bar, guides (thirds, title edge, what phones cover), only the picture, a list of shortcuts, one-press lower size after a failed export.
- **Every template looked at again** in both shapes. Fixed: names of points, areas, taxes and gaps no longer sit on a curve; a graph that is the main thing is a quarter taller in vertical films; Antarctica left out of flat maps.
- **Accessibility**: axe-core (WCAG 2 A and AA) on the home page, all eight panels with every section open, a thing's inspector, shortcuts and the export window: one contrast fault, fixed. The canvas itself is not covered by it.
- Tests: `studioStrips.test.mjs`. Browser parts `captions`, `rhythm`, `sounds` (listens to the exported file), `pieces`.

## Resume here

Milestone 6: release checks. The weakest film is `product` in vertical: the labels on its map crowd each other.
