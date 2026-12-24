# Throw Lab (`/throwlab`)

How fast did a discus leave the hand, and what would send it further? Everything runs in the browser. Films are never uploaded, throws are kept in `localStorage` (`throwlab:v1`) and no name is ever asked for or stored.

## Three layers that stay apart

| | |
|---|---|
| `lib/throwlab/flight.mjs` | How a discus flies. Pure sums. `fly`, `best`, `speedFor`, and `fromTime`, which works back from a distance and a time in the air to the release. |
| `lib/throwlab/measure.mjs` | Reading a release off taps on a film. Pure: it is given points and never sees a picture. |
| `lib/throwlab/plan.mjs` | What a reading means: how sure it is, what would add feet, what a goal asks for. Also reads typed distances and tidies the store. |
| `components/throwlab/` | The pages. `stage.js` is the front door's 3D objects (from `docs/ui-style/sample.html`); the tools behind the door hold still. |

## Two ways to measure

**Tape and stopwatch.** Hold a button while the disc is in the air, then type the distance. This is the everyday way. At these angles a timing slip mostly changes the angle and hardly touches the speed: with the clock off by 0.12 s and nothing known about how cleanly the disc flew, a 120 ft throw is known to about 1.7 mph and 8 degrees.

**Film.** Tap the left end, right end, far edge and near edge of the circle (2.5 m across, so it is the ruler), then the disc in a few pictures after release. The reading allows for the camera's height, a tilted phone, a moving camera (tap something fixed as well), and the disc being nearer the camera than the circle is. Ordinary footage filmed square from 50 ft reads within about 6 in 100, nine times in ten. From 20 ft away it is about twice as bad. The angle is good to about 2 degrees.

## What it was checked against

| Check | Known | Throw Lab |
|---|---|---|
| Best still-air throw, 2 kg at 25 m/s (Hubbard and Cheng 2007) | 69.4 m | 69.5 m (`LIFT` was set to match this) |
| A study throw: 19.89 m/s, 38.5 degrees, 1.69 m | 42.1 m | 42.4 m |
| London 2017 finalists (official release figures) | 69.21, 69.19, 65.83 m | 69.5, 68.5, 65.7 m, if there was an 11 mph headwind. In still air it says 63.8, 63.0, 60.2. The wind that day is not known to us. |
| An old clip with 69.40 m printed on it, 320 dots wide, two pictures | about 24 to 25 m/s for that distance | 24.4 m/s, give or take 1.9 |
| Films made from a known throw, read in a browser | 42.5 mph, 36 degrees | 43 mph, 36 degrees |

**The old clip is one throw and a rough one.** Its reading depends on the pictures being 1/30 s apart. The file says 25 a second, but every fifth gap is about 1.7 times as long, both in how much the picture changes and in how far the camera's view moves, which is what dropping one picture in six from a 30-a-second film does. Taken as 25 a second it would read 20.4 m/s. The clip was used for private checking and is not in the repository.

**Not yet checked:** a real throw with a taped distance filmed on a phone, and any thrower at 100 to 170 ft. Those are the throwers it is for.

## What the numbers say about 120 ft to 170 ft

With a 1.6 kg disc: 41 mph to 49 mph. One mile an hour is worth about 6 ft. A clean flight is worth about 2 ft over an ordinary one, and a poor one costs about 5. Release height is worth almost nothing.

## Rules

- Every answer carries its give. The angle is only commented on when it is off by more than the reading can blur.
- A time and a distance that do not belong together are questioned, never quietly used.
- Never keep films, faces or names. Never commit somebody else's footage.
- It does not look at the body yet, and must not pretend to. The next step is timing the feet and the release from film.

## Checks

`node --test arcade-server/tests/throwlab.test.mjs` and `node scripts/throwlab-e2e.mjs <url> <outDir> [door,time,film,throws,fit,plain]` (makes its own films; needs ffmpeg).
