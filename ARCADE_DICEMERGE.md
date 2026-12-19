# Dice Merge

A dice-merge puzzle at `/arcade/dicemerge`, built from a teacher's single-file prototype. It was called Pip Pop for one release: `/arcade/pippop` redirects here, and a `pippop:v1` save is read once and rewritten as `dicemerge:v1`.

## Rules (all in `arcade-server/dicemerge/engine.mjs`)
- 5x5 board. You are dealt one die or a domino of two. Tap the piece to turn it, then drag it onto the board.
- Three or more touching dice (no diagonals) with the same face merge into one die a pip higher, on the square you just played. The merged die keeps chaining, and each wave scores more (`count x face x 10 x wave`).
- Merging sixes makes a gem (+200). Gems never merge. Three touching gems explode with every die around them (+1000).
- Hold: spend 200 points to put the piece away or swap it back, once per piece.
- Hammer: every merge charges it, and a full hammer smashes one die. Each smash makes the next charge 1.35x longer.
- Fresh dice only go up to your highest die on the board (never below 3). The prototype dealt 1-6 evenly and boards jammed in about 30 turns.
- Game over only comes when nothing can save you: the piece fits nowhere, no single smash would make room, and a hold would not bring in a piece that fits.
- Daily Roll: the seed comes from the date, so the class starts with the same dice.

## How the client is built (and why)
- **Board = `board.ts`, imperative, like the original HTML.** There is one element per die inside its cell, and no React inside the board. `play(prev, events, final)` replays the engine's events (place, merge, gem, boom, smash) as a timeline. `skip()` cancels every running animation and timer and snaps to the final board. Every timeline ends with `sync(final)`, which also removes leftover classes, inline styles and stray elements. What you see therefore always matches the engine.
- **Input is never locked.** The first version locked input while a move animated, so a quick next drop was thrown away: the piece snapped back and "disappeared", which was the bug teachers saw. A new move now calls `skip()` and plays at once. The e2e quick-play check drops pieces 90 ms apart and requires 0 lost drops and 0 mismatched dice.
- **Drag** is imperative: a ghost element follows the finger (lifted above it on touch) and tilts with speed. The engine's `preview()` marks the landing squares (with a faint die of the right colour) and makes the dice that would merge wiggle. A tag shows the points ("+150 x2", "GEM", "BOOM"). A refused drop flies back to the hand.
- **Feel:** dice land with a squash; merging dice arc into the target, which spins up to the new face with a coloured ring and particles; COMBO banners climb in colour with the wave; gems shine; three gems flash, blow out with a white flash, rings and shards, and shake the board; the hammer swings onto the die and cracks it. The next piece slides from NEXT into your hand, the score counts up, a NEW BEST banner fires mid-game, the board glows red when 4 or fewer squares are left, and on game over the dice tumble off and the final score counts up.
- **Dice** are a single element each: a bevelled gradient body with a gloss highlight, and pips drawn as radial gradients on `::after`, sized from `--ds`. The home screen has a CSS 3D tumbling die and an animated merge demo.
- **Sound** (`audio.ts`) is synthesized WebAudio and honours the arcade mute. It has a wooden clack on landing, merge notes that climb a pentatonic scale with the wave, a gem sparkle, a boom, a hammer clank, a hold whoosh, and new-best and game-over jingles.
- **Calm mode and reduced motion** turn off the shake, particles, looping animations and the tumble, and halve the timings. The merge preview becomes an outline.
- Keyboard: arrows aim, Enter drops (or smashes), R/space turns, H holds, X arms the hammer, Esc cancels.
- Save: localStorage `dicemerge:v1` = `{best, daily: {day, best}, game, dailyGame}`, saved after every move and cleared when a game ends.

## Tests
- `node --test arcade-server/tests/dicemerge.test.mjs` (18 tests): rules, chains, double merges, gems/booms, hold, hammer, game over judged after merges, the dealer, the preview, whole bot games, purity.
- `node scripts/dicemerge-e2e.mjs --url <dev>`: six sizes, no scrolling, no overlaps, quick play (0 lost drops, every die checked against the save), the board checked after calm moves, the preview, chain/COMBO, gem + BOOM, hammer, hold, keyboard, refused drops, game over, Continue, Daily Roll, the Pip Pop migration and redirect, frame times.

## Not verified
- Real phones and Chromebooks (only Chromium emulation; one real touch-event drag was checked through CDP). The hold price and the dealer curve with real players.
