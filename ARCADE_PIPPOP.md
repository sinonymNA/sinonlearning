# Pip Pop

A dice-merge puzzle at `/arcade/pippop`, built from a teacher's single-file prototype ("Dice Merge"), renamed and rebuilt on the arcade's pure-engine pattern.

## Rules (all in `arcade-server/pippop/engine.mjs`)
- 5x5 board. You are dealt one die or a domino of two. Tap the piece to turn it, drag it onto the board.
- Three or more touching dice (no diagonals) with the same face merge into one die a pip higher, on the square you just played. The merged die keeps chaining; each wave scores more (`count x face x 10 x wave`).
- Merging sixes makes a gem (+200). Gems never merge. Three touching gems explode with every die around them (+1000).
- Hold: spend 200 points to put the piece away or swap it back, once per piece.
- Hammer: every merge charges it; a full hammer smashes one die. Each smash makes the next charge 1.35x longer.
- Game over only when nothing can save you: the piece fits nowhere, no single smash would make room, and a hold would not bring in a piece that fits.
- Daily Roll: the seed comes from the date, so the class gets the same dice to start (the smart dealer reacts to your board, so later pieces depend on your play).

## Changes from the prototype (and why)
- Game over was checked before merges finished animating, so a move that freed space could still end the game. The engine now resolves every merge first.
- A domino whose two dice both made matches only merged one. Both are checked now.
- The prototype ended the game even with a full hammer or a useful hold.
- Pieces could be placed while merges were still animating. Input is locked during the replay.
- Balance: the prototype dealt faces 1-6 evenly. A greedy test bot jammed in about 30 turns. Fresh dice now only go up to your highest die on the board (never below 3, `RULES.dealFloor`). The bot's median went from about 30 turns to 45.
- The hammer button overlapped the NEXT box on phones; the controls are now one row (portrait) or a side panel (landscape).
- No CDN (Tailwind, Font Awesome) and no emoji: the gem and icons are inline SVG.

## Code
- Engine: pure ESM, JSON state, seeded mulberry32 whose position lives in the state (`st.rng`), so a saved game continues the same sequence. No wall clock and no global random. `place`/`hold`/`smash` return `{st, events}`. The client only replays events (place, merge, gem, boom, smash, over).
- Client: `components/arcade/pippop/PipPop.tsx` + `pippop.css` (class prefix `pip-`; `pp-` is taken by another game). The board size comes from a ResizeObserver. Drag, ghost and hover are imperative; particles and floating text are made directly in the DOM. Sounds come from `prefs` `sfx`/`tone` and honour mute. Calm mode and reduced motion stop the looping and shaking effects.
- Keyboard: arrows aim, Enter drops (or smashes), R/space turns, H holds, X arms the hammer, Esc cancels.
- Save: localStorage `pippop:v1` = `{best, daily: {day, best}, game, dailyGame}`. An in-progress game is saved after every move, and a finished one is cleared.

## Tests
- `node --test arcade-server/tests/pippop.test.mjs` (17 tests): rules, chains, double merges, gems/booms, hold, hammer, game over judged after merges, the dealer, whole bot games, purity.
- `node scripts/pippop-e2e.mjs --url <dev>`: six sizes, no scrolling, no overlaps, real drags, tap-to-turn, a planted merge chain, keyboard play, a jammed board ending the game, Continue after reload, Daily Roll, frame times.

## Not verified
- Real phones (only Chromium emulation), and whether 200 points is the right hold price with real players.
