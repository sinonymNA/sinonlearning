# Class materials (`/materials`)

Slides and notes for Economics (Units 1 to 7) and AP World History (Units 0 to 9), with doors to the study guides and the print room.

- **Front door** (`components/materials/Home.tsx`): a **museum** (the author's choice for this page, in place of the soft house objects): a night entrance, dark display cases with wall labels, limestone walls (charcoal in dark), serif type (Cormorant Garamond, OFL), sharp corners and brass hairlines. Nothing rounded, glossy or toy-like.
- **The pieces** are CC0 3D scans from Poly Haven (`public/materials/CREDITS.md`), listed in `components/materials/pieces.mjs`: one still picture for each unit's case (`public/materials/art`), and five small `.glb` files that float and turn live at the entrance (`gallery.js`, lit by `light.js`, which the stills use too). A new unit needs a line in `ART` there, then `node scripts/materials-gallery.mjs <cache> get`, `art` (and `glb` if the entrance changed). `sheet <png>` shows every scan to choose from. They are modern scans, not historical artifacts, so no label gives one a date or a maker.
- **A unit** (`app/materials/[unit]`): the slides in the page (`Slides.tsx`, drawn from the PDF with pdf.js, only the pages looked at are fetched), files to print, and the teachers' part.
- **The list of units** is `lib/materials/catalog.mjs`. Counts, sizes and the slide each lesson starts on are in `lib/materials/index.json`, which the pack script writes. Never edit that by hand.

- **Sets** (`SETS` in `catalog.mjs`, the same route): things for any unit, such as starters, the big timeline, maps, snapshots, writing guides and activity sheets. Open files are in `public/materials/x`, locked ones in `public/materials/t/x-*.enc`, and `scripts/materials-sets.mjs <folder>` puts them there with the key that already exists. A row with `for: "apwh-7"` also shows on that unit's page.

## Video clips

Every lesson has one short film clip, on its second slide ("Watch and Listen"). `lib/materials/clips.mjs` is the only list: film, start, end, and two or three questions to listen for. It is public, so it never holds an answer (those are in the speaker notes) or words copied from a transcript.

- Every question must be answered out loud between the start and the end, in the order the film answers them (the author sent back questions that were about the lesson in general). Write them from the transcript of that stretch, never from the title or the lesson, and use none that need something the film doesn't say.
- On the page, `Slides.tsx` lays YouTube's own player over the dark box (`FRAME`), in full view, only after a press, and takes it away when the page turns. Films are never downloaded.
- `Clips.tsx` shows the list and copies `scriptOf(unit)`, a Google Apps Script that finds each slide by its first question and puts the film on it with its start and end. It was checked against a stand-in for Google, not a real account.
- The notes packets ask the same questions in a "Watch and Listen" box in every lesson, with room to write (tested). The box took the place of repeat questions and sorting exercises: a lesson stays one sheet, front and back, so something comes out when something goes in. The teacher copies have the answers.
- The slide, the list and the script must agree (tested). When a clip changes: change the row, print its slide again, and put it in the PDFs, the decks, the packets, the notes and the plans.
- A new slide moves every slide number after it: `index.json` (`lessons[].page`, `slides`), the plans (`show`, `skip`, `from`, `to`, `check`) and any number written in the notes.
- `pptxgenjs` does not escape links on pictures, so `pptx.mjs` does.

## Google Slides

Each unit's page builds a PowerPoint file in the browser (`components/materials/Google.tsx`, `lib/materials/pptx.mjs`), which Google Slides opens and can edit: real text boxes, shapes and tables, pictures cut out of the deck's own PDF, and (for teachers) speaker notes. No PowerPoint files are kept on the site.

- The open deck is `public/materials/<id>-deck.json` (no answer slides, no notes); the teachers' is `public/materials/t/<id>-deck.json.enc`. Background pictures are in `public/materials/deck-bg`, once each.
- A diagram and its labels stay one picture (`settle` in `scripts/materials-deck.mjs`), or the labels would print twice.
- To make them: `node scripts/materials-layout.mjs <out>/<id>.json <page.html> [more.html]` for each unit, then `node scripts/materials-deck.mjs <out> <infoDir> [ids]`. Use **the very pages the slides PDF was printed from** (after any enlarging of the words). The script compares every word and letter size with the PDF and refuses a deck that doesn't match.
- Google drops every video when it converts a PowerPoint file and keeps only links, so a player on a slide can only come from a script (`scriptOf` in `clips.mjs`).
- `roomFor` widens text a little, but never under the picture or table beside it (tested on every slide).
- A repack of a unit (`materials-pack.mjs`) needs `layout/<id>.json` in its folder, or that unit loses its button.

## Maps, timeline and starters

- `lib/materials/states.mjs` is the one dated table of who held which land (whole countries, provinces or cuts of them; a later line wins). `mapwords.mjs` has the words. `node --no-warnings scripts/materials-maps.mjs <outDir> [world,blank,<region>] [letter|a4]` draws ten world maps, the blank ones and eight region posters, and says which names it had to leave out. After a change, look at every page. Borders are rough and every sheet says so.
- `lib/materials/timeline.mjs` is the big timeline (`node scripts/materials-timeline.mjs <outDir> [letter|a4]`): six lanes, never more than three rulers at once in a lane, so that the sheets line up when they are taped. Pictures come from `lib/apworld/pictures.mjs` with their credits.
- **Study guides** (`econ-guide`): one sheet for each of the seven units (lessons 1 to 5 on the front, 6 to 10 on the back, numbered and named as in the notes packets, no codes), alone and all together; and the final study guide, all of Economics on 10 pages with every one of the 75 standards (SSEC.17 to 38) by its code. Boxes to fill in, graphs to draw. The teacher copies are locked and have the same pages.
- **Investigations** (`econ-investigations`): 28 longer Economics packets, four for each unit (four pages each, two class periods; the list is `INVESTIGATIONS` in `catalog.mjs`) with a drawing or a map, a puzzle, real figures and a written verdict. News stories are told in short and linked with a code to scan, never copied. Made-up people and prices are called made up on the page.
- **AP World investigations** (`apwh-investigations`): 36 packets of the same kind, four for each unit (the list is `APWH_INVESTIGATIONS`). Quotes come from the checked question bank by id and are never typed again; they end in ACE or in a thesis with reasons A and B, and use HIP. Hard history (slavery, conquest, genocide) is told plainly, never as a game or a role play.
- **Case files** (`econ-cases`): 25 investigations for Economics, one sheet each (front and back), one per standard or group of standards (SSEC.17 to 38). Each is a real event with real exhibits, something to count or draw, and a verdict that has to use two exhibits and answer the other side. Made-up people and numbers are called made up on the page. The list is `CASES` in `catalog.mjs` (its order gives the file numbers `econ-case-01`...), and each case also shows on its unit's page. The teacher copies, one per unit, are locked. The sheets' source holds the answers, so it is never committed.
- `node scripts/materials-simple.mjs <outDir>` draws "Explain it simply", ten one-page infographics for Economics. They are written for somebody who has never heard of the idea: what it is, a picture that shows it working, four words, and a question with its answer upside down. Numbers are worked out or tested; made-up ones say so. The script names words that touch or run out.
- `lib/materials/portraits.mjs` holds the data portraits: twenty new charts in the forms of the ones W. E. B. Du Bois and his students drew for Paris in 1900. `node scripts/materials-portraits.mjs <outDir>` draws them, on tan paper and on white, and names any words that touch. A number goes in only with a source on the poster; lengths, angles and areas are always true; the font is National Park (OFL).
- `node scripts/materials-lywords.mjs <outDir>` draws the "-ly words" organizer for AP World writing (one letter page, four sheets to tape, 18x24) and names any words that touch. Words are sorted by the job they do, each job drawn as its own picture.
- `node scripts/materials-exam-posters.mjs <outDir>` draws two more posters the same way: the "Evidence Wall" (one example for each theme and period, all taught in the study guides, with blank lines to add more) and "Set the Scene" (the context point as three map shots).
- The starters (`node --no-warnings scripts/materials-starters.mjs <outDir>`) are written in `.apworld/starters/*.txt`, which git ignores because the teacher notes are in there. The kept copy is `content/starters.enc`; `node scripts/materials-sets.mjs --words` puts it back. A starter is one question that students would really argue about, with sides to pick. Slavery, genocide and conquest are asked plainly, never acted out, and nobody is asked about their own family, faith or money.

## What must stay locked

This repository is public. Answer slides, speaker notes, day-by-day plans and teacher copies are only ever saved locked, in `public/materials/t/*.enc`. The files are locked with 32 random bytes, and those bytes are inside `public/materials/key.enc`, which opens with the AP World teacher words (`lib/apworld/lock.mjs`). A browser that remembers the words for the print room opens these too. The open slides have no answer slides, and their check pages say that the teacher has the answers. A unit with `whole: true` in `catalog.mjs` (every Economics unit) keeps its answer slides right after each check, so its locked `-answers.pdf` is the whole deck, and slide numbers in its teacher copy and speaker notes follow that deck. Its story slides are written for a teacher who has never taught it: who, where, what happened and why it matters, one story on a slide, every number with a label, and one question to ask out loud.

## Adding or changing a unit

1. Put the files in a folder as listed at the top of `scripts/materials-pack.mjs`.
2. For a new unit, add one line to `catalog.mjs`.
3. `node scripts/materials-pack.mjs <folder>` (it makes a new key, so the folder needs every unit). To change some units only, name them: `node scripts/materials-pack.mjs <folder> apwh-6` keeps the key and leaves every other file alone.
   A unit made of one deck for each lesson (AP World) puts its decks in one PDF; the title slide of each lesson has the id `s1`, `s2`...
4. `node --test arcade-server/tests/materials.test.mjs` and `node scripts/materials-e2e.mjs <url> <outDir>`.

## The day-by-day plans

Every unit has a plan: one sheet, the days on the front and how a 50-minute class runs on the back. `scripts/materials-plans.mjs` makes them all.

- AP World Units 1 to 9 are ten days each, essay and test included. Economics has to fit in 80 days: Units 1 to 5 are ten days each (two lessons share a day), Units 6 and 7 are eleven, the review goes home, and three review days, the final and four spare days are left. The script counts them and stops if fewer than three are spare.
- The words are in `.apworld/plans/plans.mjs` (never committed). The kept copy is `content/plans.enc`; `node scripts/materials-plans.mjs --words` opens it.
- `CHROMIUM=<path> node scripts/materials-plans.mjs <out>` makes the PDFs to look at, and `--put` locks them into the page. It stops if a slide isn't there, a lesson is left out, a search word doesn't find exactly one question set in the print room, or a plan isn't two pages.
- Run it again after slides are added or taken out, after a unit is repacked, or after the questions change. The slide numbers on the last page of an Economics teacher copy have to follow too.

## The lesson kit

The plan, the slide and packet tools and the nine Unit 7 lessons (the quality to match) are locked in `content/apwh-kit.enc` with the teacher words. `node scripts/apwh-kit.mjs open <folder>` (a folder outside the repository) writes them out. Never commit the opened files.
