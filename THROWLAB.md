# Throw Lab (`/throwlab`)

How fast did a discus leave the hand, and what would send it further? Everything runs in the browser. Films are never uploaded, throws are kept in `localStorage` (`throwlab:v1`) and no name is ever asked for or stored.

## Three layers that stay apart

| | |
|---|---|
| `lib/throwlab/flight.mjs` | How a discus flies. Pure sums. `fly`, `best`, `speedFor`, and `fromTime`, which works back from a distance and a time in the air to the release. |
| `lib/throwlab/space.mjs` | Reading a release off a film taken from any side. Pure: it is given points and never sees a picture. |
| `lib/throwlab/follow.mjs` | Following the disc from picture to picture, and steadying a hand-held camera. Pure: plain arrays of dots in, places out. |
| `lib/throwlab/plan.mjs` | What a reading means: how sure it is, what would add feet, what a goal asks for. Also reads typed distances and tidies the store. |
| `components/throwlab/` | The pages. `stage.js` is the front door's 3D objects (from `docs/ui-style/sample.html`); the tools behind the door hold still. |

## Two ways to measure

**Tape and stopwatch.** Hold a button while the disc is in the air, then type the distance. This is the everyday way. At these angles a timing slip mostly changes the angle and hardly touches the speed: with the clock off by 0.12 s and nothing known about how cleanly the disc flew, a 120 ft throw is known to about 1.7 mph and 8 degrees.

**Film.** Five taps on the circle (left end, right end, far edge, near edge, and the front, where the throws go out) and two on the disc. `follow` finds the disc in the rest of the pictures. `read` then moves a camera, a circle and a flying disc together until the drawn ones sit on the marked ones, and says how far each number could move before they stop fitting. It works from the side, from behind and from a front corner. The page shows the dots and the fitted flight on the film, and says where it thinks the phone was, so a wrong reading can be seen.

Things worth knowing about `follow`: it compares each picture with the one three before and three after, so a thing that is only there now stands out; while the disc is hidden it asks the solver where it should come out; what it finds after a gap must fit the same flight or is thrown away. A screen recording shows every picture twice and has black bars, and both are noticed (`doubled`, `inside`), because either one would spoil the answer.

**Film and tape together** are far better than either alone: the film sees the angle, the tape pins the speed.

On 540 made-up throws with shaky taps, wind, an unknown lens and discs that fly their own way, nine in ten speeds were within 4 to 9 in 100 and nine in ten distances within 14 to 22 ft, depending on the view, and at least 97 in 100 were inside the stated range. Knowing the phone's lens or its distance exactly hardly helped, so the page does not ask.

## What it was checked against

| Check | Known | Throw Lab |
|---|---|---|
| Best still-air throw, 2 kg at 25 m/s (Hubbard and Cheng 2007) | 69.4 m | 69.5 m (`LIFT` was set to match this) |
| A study throw: 19.89 m/s, 38.5 degrees, 1.69 m | 42.1 m | 42.4 m |
| London 2017 finalists (official release figures) | 69.21, 69.19, 65.83 m | 69.5, 68.5, 65.7 m, if there was an 11 mph headwind. In still air it says 63.8, 63.0, 60.2. The wind that day is not known to us. |
| An old clip with 69.40 m printed on it, 320 dots wide, two pictures | about 24 to 25 m/s for that distance | 24.4 m/s, give or take 1.9 |
| Films made from a known throw, read in a browser | 44.7 mph, 36 degrees | 45 mph from behind, 47 from the side by hand, 45 with the tape added |
| **A real throw, filmed on a phone from about 27 ft behind the thrower** | **169 ft on the tape** | **145 ft, give or take 19, said before the distance was known. The page now says 147, give or take 31. With the tape: 48 mph at 36 degrees, give or take 1** |

**The old clip is one throw and a rough one.** Its reading depends on the pictures being 1/30 s apart. The file says 25 a second, but every fifth gap is about 1.7 times as long, both in how much the picture changes and in how far the camera's view moves, which is what dropping one picture in six from a 30-a-second film does. Taken as 25 a second it would read 20.4 m/s. The clip was used for private checking and is not in the repository.

**What the 169 ft throw showed.** The first version of the page could not read it at all, because it only knew the view from the side. The new solver's answer, given before the distance was known, was 24 ft short, and the tape was 2 ft outside its range. Looking for the reason turned up one real mistake: filming trims the picture more than was allowed for, so the lens figure was wrong. That only accounts for a few feet. The rest is within what wind and an unseen flight can do, and one throw cannot say more. The range is wider now, and nothing was adjusted to make this throw come out at 169. The places of the disc in that film are in the tests; the film is not in the repository.

**Not yet checked:** a second real throw, a real film from the side, and the page on a real phone.

## What the numbers say about 120 ft to 170 ft

With a 1.6 kg disc: 41 mph to 49 mph. One mile an hour is worth about 6 ft. A clean flight is worth about 2 ft over an ordinary one, and a poor one costs about 5. Release height is worth almost nothing.

## Rules

- Every answer carries its give. The angle is only commented on when it is off by more than the reading can blur.
- A time and a distance that do not belong together are questioned, never quietly used.
- Never keep films, faces or names. Never commit anybody's footage.
- Never tune a number to make one throw come out right. Change it only for a reason from outside that throw, and write the reason down.
- It does not look at the body yet, and must not pretend to. The next step is timing the feet and the release from film.

## Checks

`node --test arcade-server/tests/throwlab.test.mjs` and `node scripts/throwlab-e2e.mjs <url> <outDir> [door,time,film,throws,fit,plain]` (makes its own films; needs ffmpeg).
