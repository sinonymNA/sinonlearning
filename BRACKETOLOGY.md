# Bracketology (`/bracket`)

A big-screen pixel bracket game for class warm-ups. Put it on the projector, pick a bracket (cartoons, anime, food, candy, fast food, video games, Disney or Pixar, superheroes, animals, desserts, snacks), and each round two huge cards appear. Click the one you want to advance (or press ← / →). 32 contenders, 31 picks, five rounds: Round of 32, Round of 16, Quarterfinals, Semifinals, The Final, then a champion screen with the final four and the path to the title.

- **Only one thing to do:** pick a side. Backspace or **UNDO** takes back a pick (also from the champion screen). Escape goes back to the menu. **PLAY AGAIN** reshuffles the same bracket into a new order.
- **No accounts, no server, no data:** everything runs in the browser. A fresh random seed shuffles each game.
- **Look:** the same 8-bit "party show" style as Pass the Pencil (hard pixel borders, PressStart labels, VT323 names, drifting checker background). Cards slide in, the VS badge pulses, the loser shakes and bursts into pixels, the winner jumps and gets a crown, each round opens with a full-screen banner, and the champion gets repeated pixel confetti. The arcade's SOUND and CALM switches (shared preference) turn sound and motion off.
- **Art:** every contender is a pixel creature generated from its name (`lib/bracket/sprites.mjs`): the same name always makes the same creature, nothing uses anyone's artwork.

## Adding a bracket
Add one `B(id, title, blurb, hue, "Name|Name|...")` entry in `lib/bracket/brackets.mjs` with exactly 32 unique names (a test checks the count, uniqueness and name length).

## Files
`lib/bracket/engine.mjs` (pure, seeded, immutable: `start`, `pick`, `undo`, `championPath`), `lib/bracket/sprites.mjs`, `lib/bracket/brackets.mjs`, `components/bracket/Bracketology.tsx`, `app/bracket/` (page, layout, `bracket.css`). Checked by `arcade-server/tests/bracket.test.mjs` and `node scripts/bracket-e2e.mjs` (projector, laptop and phone sizes; also checks that no matchup screen ever scrolls).
