# Next Lap (`/nextlap`)

A recruiting center for one track team: which colleges a mark reaches, what each campus is like, small scholarships matched to a student, an email to the coach that the student finishes, and a desk for the coaches.

## The parts

- `lib/nextlap/` is pure and tested. `marks.mjs` reads and compares marks, `schools.mjs` finds schools and builds the shelves, `money.mjs` matches scholarships, `letter.mjs` lays out the email, `plan.mjs` says what comes next, `card.mjs` packs an athlete's card into a link, `facts.mjs` cleans what the team writes down together, `gate.mjs` turns a code into a proof.
- `components/nextlap/` is one client app. `App.tsx` changes pages with `pushState` under `app/nextlap/[[...at]]`. `store.tsx` keeps everything a student types in `localStorage` (`nextlap:v1`). `objects.js` has the floating objects for `components/apworld/stage.js`.
- `app/api/nextlap` and `lib/nextlapDb.ts` keep the team's shared notes: the public work address of a college coach, a link to a school's sheet, and the day somebody checked a scholarship. Entries by athletes wait until a coach confirms them.
- The story (`/nextlap/story/<event>`, `story.mjs`, `Story.tsx`, `poster.ts`) plays when a mark goes in: the mark, how many teams it reaches, where the athlete could walk on, where it reaches scholarships, a lane to drag that shows what each bit of improvement opens, the gap to named schools, and a poster. It plays by itself, a tap moves it, a press holds it, and with reduced motion it waits to be moved. Its counts are the finder's counts (tested). The poster is drawn on the phone without a name and goes nowhere unless the athlete shares it.

## Rules

- **No student's information goes to the server.** Marks, ticks, schools and emails stay on the device. A card travels after the `#` of a link, which a browser never sends. Ticks are never on the card, and scholarships travel as a date without a name. Ask the school before this ever changes.
- **The marks are honest.** A school with its own sheet shows that sheet, its year and its link. Every other Division I, II, III, Ivy or NAIA school shows the middle of the published sheets at its level and the page says so. Junior colleges and the small associations don't publish marks: their pages show NAIA as a rough guide and they never count toward "in your range". Division III and the Ivy League never show the word scholarship for a mark.
- Reaching a mark promises nothing, and the page says it. Most track scholarships are partial.
- The student writes at least twelve words of their own before a first email can be sent. Nothing is ever sent from the site, and there is no sending to many schools at once.
- Never put the codes, the name of the school, or the scholarship list in the open. They live in `.nextlap/` (ignored by git) and in `public/nextlap/team.enc`, locked with the team code.

## Changing things

- Scholarships: edit `.nextlap/money.mjs`, then `node scripts/nextlap-build.mjs`. `st: "own"` means it was read on the giver's own page on the day in `ck`; `st: "ask"` needs a `why`. Deadlines are for one year, so go through the list every fall.
- If `.nextlap/` is gone: `node scripts/nextlap-build.mjs open` with the team code writes `opened.json` from the locked file.
- Schools: `python3 -I scripts/nextlap-colleges.py <folder>/` makes `public/nextlap/colleges.json`. A school's own sheet goes into `.nextlap/marks.json`, copied from the school, never from memory.

## Where the facts come from

- Teams and how many athletes: Equity in Athletics Data Analysis (`gov/track.json`, `gov/inst.json`), U.S. Department of Education.
- Price after aid, graduation, majors, salaries: College Scorecard (the "Most Recent Cohorts, Institution" file).
- Pictures, opening year and the name on Wikipedia: Wikidata (`wd.json`). Pictures load from Wikimedia in the visitor's browser with the photographer named on the school's page.
- Marks: each school's own published sheet.

## Checks

`node --test arcade-server/tests/nextlap.test.mjs`, then against a local server without `DATABASE_URL`: `node scripts/nextlap-e2e.mjs <url> <outDir> [walk|sizes|story]`.
