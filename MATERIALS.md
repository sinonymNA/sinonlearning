# Class materials (`/materials`)

Slides and notes for Economics (Units 1 to 7) and AP World History (Units 0, 1, 2, 6 and 7), with doors to the study guides and the print room.

- **Front door** (`components/materials/Home.tsx`): the house look. The objects are in `objects.js` and are moved by `components/apworld/stage.js`, which takes a page's own objects as its second argument.
- **A unit** (`app/materials/[unit]`): the slides in the page (`Slides.tsx`, drawn from the PDF with pdf.js, only the pages looked at are fetched), files to print, and the teachers' part.
- **The list of units** is `lib/materials/catalog.mjs`. Counts, sizes and the slide each lesson starts on are in `lib/materials/index.json`, which the pack script writes. Never edit that by hand.

## What must stay locked

This repository is public. Answer slides, speaker notes, day-by-day plans and teacher copies are only ever saved locked, in `public/materials/t/*.enc`. The files are locked with 32 random bytes, and those bytes are inside `public/materials/key.enc`, which opens with the AP World teacher words (`lib/apworld/lock.mjs`). A browser that remembers the words for the print room opens these too. The open slides have no answer slides, and their check pages say that the teacher has the answers.

## Adding or changing a unit

1. Put the files in a folder as listed at the top of `scripts/materials-pack.mjs`.
2. For a new unit, add one line to `catalog.mjs`.
3. `node scripts/materials-pack.mjs <folder>` (it makes a new key, so the folder needs every unit). To change some units only, name them: `node scripts/materials-pack.mjs <folder> apwh-6` keeps the key and leaves every other file alone.
   A unit made of one deck for each lesson (AP World Units 0, 1, 2, 6 and 7) puts its decks in one PDF; the title slide of each lesson has the id `s1`, `s2`...
4. `node --test arcade-server/tests/materials.test.mjs` and `node scripts/materials-e2e.mjs <url> <outDir>`.
