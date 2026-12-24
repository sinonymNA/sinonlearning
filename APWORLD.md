# AP World History (`/apworld`)

Everything a teacher needs on paper for AP World History: Modern, and study guides a student can read or print. The look is the house look (`docs/ui-style/README.md`) in lapis, saffron and vermilion.

## What there is
- **Study guides, open to everyone**: `/apworld/u1` to `u9` (dates, tables, common mistakes, questions to answer) and one page for each of the 71 topics (`/apworld/2.2`): the story, the terms (with a quiz), evidence for an essay, a warning and a check. A topic prints on exactly one page.
- **The print room, for teachers** (`/apworld/teacher`): 1,000 multiple-choice questions in 276 sets on a source, 108 short-answer questions, 108 long essays and 22 document questions (18 with the full seven documents, 4 shorter ones with five). Every multiple-choice answer has a reason; every writing question has a rubric, points to look for, a sample that earns them and one that falls short.
- Packets: quiz, unit test, essay day, document day, practice exam (55 questions weighted by unit, 3 SAQ, 1 DBQ, 3 LEQ to choose from) and everything there is. Versions A and B, answer sheet, key with a filled sheet, large print, save paper, choosing by hand, leaving out what was printed before. Packets are remembered in that browser only (`apworld:packets`), and an old one comes back with the same key.

## Why the questions are locked
The code of this site is public. A bank in plain text would put every answer one search away from the students. So:
- The written units are in `.apworld/`, which git ignores. `node scripts/apworld-build.mjs --keep` locks them into `content/apworld.enc`; `--open` puts them back.
- `node scripts/apworld-build.mjs` checks every unit, draws maps and charts, fetches the pictures and writes `public/apworld/bank.enc`, which the print room opens in the browser with the teacher words (AES-GCM, PBKDF2 with 900,000 rounds).
- The words come from `APWORLD_PASS` or `.apworld/pass`. They must never be in a commit, a page or a log. To change them: write new ones in `.apworld/pass`, then run the build and `--keep`. Copies in git's history still open with the old words.
- Anyone who has the words can open the bank, so they are for teachers only. There is no way to take a file back that somebody has already saved.

## The parts
- `course.mjs` units, topics, skills. `guides/u1..u9.mjs` + `guide.mjs` the study guides. `parse.mjs` the written form of a unit (its first lines explain it) and `faults`, which a unit must pass. `bank.mjs` turns written units into the bank. `draw.mjs` maps and charts in black and white, made for a copier. `packet.mjs` choosing (seeded: the same seed gives the same packet and key). `paper.mjs` + `app/apworld/paper.css` the sheets; `dress()` puts `p-` before every class so that nothing on the site reaches into them.
- `components/apworld/`: `Home` (globe that turns to the unit in hand, `stage.js`), `Study`, `Bits` (quiz, reveal, print), `PrintRoom`.
- `scripts/apworld-pdf.mjs <folder outside the repository>` makes the books as PDFs: a study guide, a question book, an answer book and a unit test for each unit, and a practice exam.

## Rules for new questions
- A real source is copied by the build from a named public-domain book, never from memory, with a short cut marked by dots. Hard words are explained under it. A passage in the voice of a historian is written for this course and says so.
- Every set tests the source together with what a student should know; each wrong answer is wrong for a stated reason, and only one answer can be defended. The right answer must not be the longest one more often than chance allows (tested over the whole bank).
- No College Board question, passage choice or rubric wording is copied, and the notice that they were not involved stays on every packet.
- Hard history (slavery, conquest, famine, genocide) is asked plainly and never as a game.

## Checks
`node --test arcade-server/tests/apworld.test.mjs` (a made-up bank; with the teacher words also the real one) and `node scripts/apworld-e2e.mjs <url> <outDir> [pages,print,room,small]`. All 1,000 questions were also answered once with the key hidden and the answers mixed: every key held, and about 600 wrong answers that were too easy to rule out were replaced. The writer and the checker were the same, so a teacher's own look at a set before it is used still matters. Not checked: a real printer and a real photocopier.
