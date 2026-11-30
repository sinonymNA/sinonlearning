# Pass the Pencil

A teacher-led, class-wide lesson in the Classroom Arcade (game id `pencil`). It runs concept by concept in three stages, the "I do, we do, you do" model:

| Stage | What happens | Who sees what |
|---|---|---|
| **I DO** | The teacher steps through the idea, a short story, a three-step "how I think it through" and a worked example. | Every phone and the board show the same step at the same time. |
| **WE DO** | One question. Students pick A to D and may type a short reason. Live counts grow on the board. The teacher reveals, then puts each choice's explanation on every screen. | Board: counts only. Teacher console: names + typed reasons. A reason reaches the board only when the teacher presses Show, and never with a name. |
| **YOU DO** | Three questions per student, each at their own pace, one retry with the wrong choice struck out. | Board: totals only (how many reached each question, finished, perfect). Teacher console: a per-student table. |

Then a wrap screen (class percentages, who to check in with), the next concept, and finally the arcade's normal results screen. The results list names which concepts to reteach.

## Running it
1. Teacher: `/arcade/host`, pick **Pass the Pencil**, choose a concept pack (and untick concepts) in the lobby, share the room code.
2. Board: open the **Projector** page (the host dashboard has a button). Laptop: stay on the host dashboard, which becomes the teacher console. Keys: Right arrow or Space = next, Left arrow = back (during I DO).
3. Students join on phones with the room code, as for any arcade game.
4. Bots (from the lobby) fill the room for a demo or a dry run.

## Content
`arcade-server/pencil/packs.mjs` builds the concept packs from the Economics and Personal Finance review lessons (`lib/finalreview`): a "Quick demo: 3 concepts" pack and one pack per course unit (38 concepts in all). A concept is `idea`, `story`, `approach` (3 steps), `worked` (problem, steps, answer), `we` (question + an explanation for every choice) and `you` (3 questions). Only multiple-choice items are used. Custom packs (a teacher pasting in their own concepts, with AI drafting the questions and a review step before use) are not built yet.

## Architecture
- `arcade-server/games/pencil.mjs`: the authoritative engine (`start`, `act`, `hostCmd`, `view`, `awards`, `highlights`). The teacher drives the pace through `room.host("game", {op})` with ops `next`, `back`, `spot`, `hide`, `focus`. There are no timers.
- Views by mode: `player` (own answers only), `projector` (public: counts and totals), `teacher` (names, typed reasons, per-student table, the next step's text). The host dashboard polls with `mode: "teacher"`, the projector page with `mode: "projector"`. Keys never appear in a player or board view before they are allowed: the we-do key after the reveal, a you-do key only in a student's own feedback after answering.
- Typed reasons pass `cleanText` (the arcade filter and personal-info check) and are limited to 140 characters. Only the teacher can show or remove one.
- Scoring (arcade points, normalised like any game): we-do 100 for correct, +20 for giving a reason; you-do 100 for a first-try correct, 50 for a second try, +100 for 3 of 3 on the first try.
- Not available in solo practice (`teacherLed` in the catalog).

## Look and feel
`app/arcade/pencil.css` plus `components/arcade/pencil/`: 8-bit "party show" style. Hard pixel borders made from box-shadow notches (no blur, no rounded corners), `PressStart` for labels and `VT323` for text, a drifting checker background with twinkling pixels, a pixel mascot ("Penny the pencil") and sprites drawn as crisp SVG rectangles from character grids (`sprites.mjs`, checked by a test), pixel confetti created imperatively, stage wipes that slide a pencil across the screen (I DO, WE DO, YOU DO, NICE WORK), typewriter text, count-up numbers, stepped bar growth, stamp and slam animations. `prefers-reduced-motion` and the arcade "calm" switch turn the motion off. All sizes are in `em` so the same board fits a projector, the teacher's preview and a phone.

## Checks
`node --test arcade-server/tests/pencil.test.mjs` (engine, privacy of keys and reasons, bots, sprite grids) and `node scripts/pencil-e2e.mjs` (needs a dev server started with `ARCADE_DEV_AUTH=1`; plays a lesson through a phone-sized browser, a teacher console and a projector page and writes screenshots).
