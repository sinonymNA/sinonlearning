# Economics print room

`/econ/print` makes a test for the seven Economics units from 560 questions, eight for each of the 70 lessons (six multiple choice and two of another kind). Everyone can print the questions. The answers open with the same teacher words as in the AP World print room.

## Never commit an answer
This repository is public. The written questions (`u1.txt` … `u7.txt`), the order of the answers (`order.json`, drawn by real chance) and the teacher words (`pass`) live in `.econprint/`, which git ignores.
- `content/econprint.enc` is the kept copy: `node scripts/econprint-build.mjs --keep` writes it, `--open` puts it back into `.econprint/`.
- `node scripts/econprint-build.mjs` checks every question and builds `public/econprint/bank.json` (questions only) and `key.enc` (locked). After any change of a question run it, and then `--keep`.

## How a question is written
The top of `lib/econprint/bank.mjs` shows the line for every kind. The number in front is the depth of knowledge. The kinds are the ones of the state's course: multiple choice, multiple select, drag and drop (a word bank on paper), matching, dropdown menus (circle the word), categorization, hot spot (circle a letter on a graph or a line of a table), ordering and multipart. Pictures are words too (`@sd ; D2=right`, `@grid`, `@ppc`, `@table`…), drawn by `draw.mjs` in black, white and gray.
- Every question is original. No released state question is copied.
- Do the sums by hand and put them in the reason. Example numbers are easy to check in the head.
- Wrong answers are mistakes that students really make, about as long as the right one (tested: the right one is the longest no more often than chance).

## A test
`course.mjs` holds the blueprint: 31 multiple choice (62 points) and 7 others (16 points), 22 / 46 / 10 points by level. The blueprint does not say how 16 points are spread over 7 questions; two multipart questions of 3 points and five others of 2 is the only way with 2 and 3 points, and that is what the practice final uses. It does not give weights for the units either, so all units count the same. `choose` in `packet.mjs` takes the question that is needed most, one at a time, from a seed; the test asks for the exact blueprint 60 times.

## Paper
`paper.mjs` makes HTML strings that wear the AP World sheets' rules (`app/apworld/paper.css`) and a few of its own (`app/econ/econ.css`). The rules of `APWORLD.md` for Safari and for `sheetpdf.ts` hold here too. The multiple choice is one long list (`p-flow`), which may break anywhere between two questions.

## Checks
`node --test arcade-server/tests/econprint.test.mjs` and `node scripts/econprint-e2e.mjs <url> <outDir>`. Not checked: a real printer. The writer and the checker were the same, so a teacher's own look at a test before class still matters.
