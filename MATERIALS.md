# Class materials (`/materials`)

Slides and notes for Economics (Units 1 to 7) and AP World History (Units 0, 1, 2, 6 and 7), with doors to the study guides and the print room.

- **Front door** (`components/materials/Home.tsx`): the house look. The objects are in `objects.js` and are moved by `components/apworld/stage.js`, which takes a page's own objects as its second argument.
- **A unit** (`app/materials/[unit]`): the slides in the page (`Slides.tsx`, drawn from the PDF with pdf.js, only the pages looked at are fetched), files to print, and the teachers' part.
- **The list of units** is `lib/materials/catalog.mjs`. Counts, sizes and the slide each lesson starts on are in `lib/materials/index.json`, which the pack script writes. Never edit that by hand.

- **Sets** (`SETS` in `catalog.mjs`, the same route): things for any unit, such as starters, the big timeline, maps, snapshots, writing guides and activity sheets. Open files are in `public/materials/x`, locked ones in `public/materials/t/x-*.enc`, and `scripts/materials-sets.mjs <folder>` puts them there with the key that already exists. A row with `for: "apwh-7"` also shows on that unit's page.

## Maps, timeline and starters

- `lib/materials/states.mjs` is the one dated table of who held which land (whole countries, provinces or cuts of them; a later line wins). `mapwords.mjs` has the words. `node --no-warnings scripts/materials-maps.mjs <outDir> [world,blank,<region>] [letter|a4]` draws ten world maps, the blank ones and eight region posters, and says which names it had to leave out. After a change, look at every page. Borders are rough and every sheet says so.
- `lib/materials/timeline.mjs` is the big timeline (`node scripts/materials-timeline.mjs <outDir> [letter|a4]`): six lanes, never more than three rulers at once in a lane, so that the sheets line up when they are taped. Pictures come from `lib/apworld/pictures.mjs` with their credits.
- **Study guides** (`econ-guide`): one sheet for each of the seven units (lessons 1 to 5 on the front, 6 to 10 on the back, numbered and named as in the notes packets, no codes), alone and all together; and the final study guide, all of Economics on 10 pages with every one of the 75 standards (SSEC.17 to 38) by its code. Boxes to fill in, graphs to draw. The teacher copies are locked and have the same pages.
- **Investigations** (`econ-investigations`): 28 longer Economics packets, four for each unit (four pages each, two class periods; the list is `INVESTIGATIONS` in `catalog.mjs`) with a drawing or a map, a puzzle, real figures and a written verdict. News stories are told in short and linked with a code to scan, never copied. Made-up people and prices are called made up on the page.
- **AP World investigations** (`apwh-investigations`): 36 packets of the same kind, four for each unit (the list is `APWH_INVESTIGATIONS`). Quotes come from the checked question bank by id and are never typed again; they end in ACE or in a thesis with reasons A and B, and use HIP. Hard history (slavery, conquest, genocide) is told plainly, never as a game or a role play.
- **Case files** (`econ-cases`): 25 investigations for Economics, one sheet each (front and back), one per standard or group of standards (SSEC.17 to 38). Each is a real event with real exhibits, something to count or draw, and a verdict that has to use two exhibits and answer the other side. Made-up people and numbers are called made up on the page. The list is `CASES` in `catalog.mjs` (its order gives the file numbers `econ-case-01`...), and each case also shows on its unit's page. The teacher copies, one per unit, are locked. The sheets' source holds the answers, so it is never committed.
- `node scripts/materials-simple.mjs <outDir>` draws "Explain it simply", ten one-page infographics for Economics. They are written for somebody who has never heard of the idea: what it is, a picture that shows it working, four words, and a question with its answer upside down. Numbers are worked out or tested; made-up ones say so. The script names words that touch or run out.
- `lib/materials/portraits.mjs` holds the data portraits: twenty new charts in the forms of the ones W. E. B. Du Bois and his students drew for Paris in 1900. `node scripts/materials-portraits.mjs <outDir>` draws them, on tan paper and on white, and names any words that touch. A number goes in only with a source on the poster; lengths, angles and areas are always true; the font is National Park (OFL).
- The starters (`node --no-warnings scripts/materials-starters.mjs <outDir>`) are written in `.apworld/starters/*.txt`, which git ignores because the teacher notes are in there. The kept copy is `content/starters.enc`; `node scripts/materials-sets.mjs --words` puts it back. A starter is one question that students would really argue about, with sides to pick. Slavery, genocide and conquest are asked plainly, never acted out, and nobody is asked about their own family, faith or money.

## What must stay locked

This repository is public. Answer slides, speaker notes, day-by-day plans and teacher copies are only ever saved locked, in `public/materials/t/*.enc`. The files are locked with 32 random bytes, and those bytes are inside `public/materials/key.enc`, which opens with the AP World teacher words (`lib/apworld/lock.mjs`). A browser that remembers the words for the print room opens these too. The open slides have no answer slides, and their check pages say that the teacher has the answers. A unit with `whole: true` in `catalog.mjs` (Economics Unit 1) keeps its answer slides right after each check, so its locked `-answers.pdf` is the whole deck, and slide numbers in its teacher copy and speaker notes follow that deck. Its story slides are written for a teacher who has never taught it: who, where, what happened and why it matters, one story on a slide, every number with a label, and one question to ask out loud.

## Adding or changing a unit

1. Put the files in a folder as listed at the top of `scripts/materials-pack.mjs`.
2. For a new unit, add one line to `catalog.mjs`.
3. `node scripts/materials-pack.mjs <folder>` (it makes a new key, so the folder needs every unit). To change some units only, name them: `node scripts/materials-pack.mjs <folder> apwh-6` keeps the key and leaves every other file alone.
   A unit made of one deck for each lesson (AP World Units 0, 1, 2, 6 and 7) puts its decks in one PDF; the title slide of each lesson has the id `s1`, `s2`...
4. `node --test arcade-server/tests/materials.test.mjs` and `node scripts/materials-e2e.mjs <url> <outDir>`.
