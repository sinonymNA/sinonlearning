# Throw Lab (`/throwlab`)

Give it a film of a discus throw and the distance, and it lays out the path to a goal such as 170 feet: how much faster the disc has to leave the hand, what to work on first, and whether strength is what is missing. Everything runs in the browser. Films are never uploaded, throws are kept in `localStorage` (`throwlab:v1`) and no name is ever asked for or stored.

## Layers that stay apart

| | |
|---|---|
| `lib/throwlab/flight.mjs` | How a discus flies. Pure sums. `fly`, `best`, `speedFor`, and `fromTime`, which works back from a distance and a time in the air to the release. |
| `lib/throwlab/space.mjs` | Reading a release off a film taken from any side. Pure: it is given points and never sees a picture. |
| `lib/throwlab/follow.mjs` | Following the disc from picture to picture, and steadying a hand-held camera. Pure: plain arrays of dots in, places out. |
| `lib/throwlab/find.mjs` | Finding the throw in a whole film with nobody pointing at it. Pure. |
| `lib/throwlab/lens.mjs` | Which lens a film was shot with, read from the film's own notes. Pure: it is handed a way to fetch bytes. |
| `lib/throwlab/walk.mjs` | Measuring by walking: steps, GPS, and what is known of this person's step. Pure: it is handed readings. |
| `lib/throwlab/plan.mjs` | What a reading means: how sure it is, what would add feet, what a goal asks for. Also reads typed distances and tidies the store. |
| `lib/throwlab/path.mjs` | The way from one throw to a goal: the steps, which comes first, and what the lifts say. Pure. |
| `components/throwlab/` | The pages. `stage.js` is the front door's 3D objects (from `docs/ui-style/sample.html`); the tools behind the door hold still. |

## The path to a goal (`path.mjs`, `Path.tsx`)

After a throw is read, two short questions that can both be skipped: how far a standing throw goes, and what the thrower lifts. Then up to four steps about 20 ft apart, each with its speed, one thing to work on, a drill, and a number that says when it is done.

**What decides the order.** The film shows a disc and never a body, so the page must not say what anybody's feet did. The order comes from numbers alone:

- **Standing throw against full throw.** Over 92% of the full throw means the turn adds almost nothing, so the turn comes first. Under 72% means the turn works and the finish is behind. In between, the finish comes first, because every full throw ends in it. We found no study with a standard figure. Throwers and coaches say four fifths to nine tenths, so only a throw well outside that decides anything (`STAND`).
- **The angle**, only when it is further off than the reading could be wrong.
- The last step is always about speed. Bartlett (1990, as cited by Tidow 1995) puts 62 to 73% of the release speed in the last part of the throw, which is where "about two thirds" comes from.

**Strength (`LIFTS`, `strong`).** No published standard ties lifts to 170 ft, and the page says so when it has nothing to compare with. What it goes by:

| | |
|---|---|
| One real throw, given by the author | 180 ft with a 185 lb bench and a 225 lb squat. Anybody with that is told they are strong enough for any goal up to 180. The page says "somebody" and never who. |
| [Throws University's chart](https://www.throwsuniversity.com/post/benchmark-lifts-to-throw-150-feet-high-school-discus) for 150 ft, boys | bench 275, squat 300, clean 235. Shown beside the real throw, which went 30 ft further with far less. |
| [The same for girls at 120 ft](https://www.throwsuniversity.com/post/benchmark-lifts-to-throw-120-feet-high-school-girls-discus) | bench 135, squat 165. Used for the 1 kg disc up to 120 ft. |
| Energy | A 1.6 kg disc at the speed for 170 ft carries about what it takes to stand up with 145 lb on the bar (the bar rises 0.6 m, and the body under it is left out). |

A lift within 3% counts as there. A set such as `155 x 5` is turned into one lift with Epley's sum, so nobody has to test a heaviest lift for a web page. One thrower is one example: it proves that 170 can be done with those lifts and does not prove that everybody will do it, so the wording stays "strong enough" and never promises a distance or a date.

Answers are kept with the throws in this browser (`told`), checked by `tidyTold`, and a new throw asks again, because the next throw may be somebody else's. "Same answers as last time" fills them in. "Send the path" makes plain text with no names and hands it to the phone's own share sheet.

## Ways to measure

**Film and distance.** The main way. Give it the film, type the distance, press one button. It plays the film once, finds the disc by itself, follows it, and works out the rest. No taps.

What each part is for: near the best angle, feet are almost all speed, so **the distance settles the speed** (within about 1 mph, nine times in ten) and **the film gives the angle** (within 4 to 5 degrees). Four taps on the circle afterwards are optional and make the angle surer: within 1 degree from the side and about 3 from behind or the corner. Those figures come from made-up throws with shaky dots, wind, an unknown lens and discs that fly their own way. The stated give held in at least nine out of ten.

**A wrong distance cannot be caught by the film alone.** 120 typed for 169 fits the dots just as well. With the circle tapped the film has its own opinion of the distance, and the page says when the two do not agree.

**Stopwatch and distance.** Hold a button while the disc is in the air, then type the distance. At these angles a timing slip mostly changes the angle and hardly touches the speed: with the clock off by 0.12 s and nothing known about how cleanly the disc flew, a 120 ft throw is known to about 1.7 mph and 8 degrees.

**Film with no distance.** The disc is found the same way, and then the circle has to be tapped, because something of a known size is needed. Speed within about 2 to 3 mph.

**No tape? Walk it.** Stand where it landed, hold the button, walk to the circle, let go with the phone over the edge. See "Walking it" below.

### Opening a film (`Film.tsx`, `repack.ts`)

A film once sat on "Opening the film" for ever, for four different reasons, so nothing here waits for the browser to say that it is ready.

- **An iPhone loads no picture until the film has been asked to play**, and in Low Power Mode it only plays while somebody is pressing a button. So the page asks at once, keeps asking, and asks again when "Work it out" is pressed. That button is never locked while a film opens, because the press may be the thing that opens it.
- **A browser can play a film's sound and not its picture.** iPhones save HEVC, which some computers cannot show. The page says so, and offers a code to open it on the phone.
- **A phone writes the list of contents at the end of the file**, and some browsers never find it. After four seconds `repack` copies the same pictures into a plainer file (mediabunny, on the device, nothing re-encoded) and tries again.
- **Safari answers "which picture is this?" with the time it was asked for**, half a picture late, and sometimes with the answer to the question before. `learn` asks one question it knows the answer to. If the browser only repeats the question, picture times are worked out from the ones heard while the film was playing (`clock`, `seek`).

A film that breaks partway goes back to picking with a reason (`giveUp`). Listeners on the playing film must be switched off when it stops, or later steps are taken for playing.

### How the throw is found (`find.mjs`)

It looks for blobs that are in this picture and not in the ones a tenth of a second before and after. Every pair of blobs that could be the first two of a throw starts a path. Paths are first ranked by how unlikely it is that stray specks would line up that well (`rate`): behind a net there are specks everywhere, so a near miss means little once and a great deal twenty times running. Each good path is then solved as a real flight, and the one that is flown best, over the most pictures and across the most of the frame, is the throw. That is what tells a disc from an arm, a foot or a bird: only a disc obeys the flight sums.

`worth` is how sure it is, and the page believes nothing under 8 (`SURE`). The three real throws score 14 to 25 whatever distance is typed, and sixteen made-up ones filmed by hand through a net score 9 to 36. With the throw cut out of the real films, the best of everything else scored 4. When nothing reaches 8 it looks again slower, then one picture at a time, and only then says so and asks for two taps on the disc.

Things that went wrong and are now handled, each with a test:

- The arm's swing runs straight into the flight, so no path may swallow another.
- A cage post hides the disc for a moment. It looks past the post, back to the hand, and joins two pieces only when both are flown as one throw with no more than one place left unexplained.
- Half behind a post, the middle of what shows is not the middle of the disc. A blob that is suddenly smaller than its neighbours counts as a rougher place (`hid`).
- A busy device leaves pictures out, or hands one over late with the wrong time on it. It goes back over the first half second one picture at a time, or watches the whole film again.
- Slow motion saved as an ordinary film: the flight only fits at the right speed (`pace`).
- **A dark disc in front of dark trees** disappears for six pictures and comes back flying level, so its second half never looked like the start of a throw. Paths of every direction are now followed, and each clean piece is tried as the second half of any path that stops just before it and points at it. The follower is told every place that the finder saw (`hints`), so it cannot wander onto the net in between, and `onward` stops the path once the disc has gone for good and only the net is moving.
- **One place by itself before a gap** is as likely the hand as the disc, and it once turned the angle by nine degrees. It no longer starts a throw (`together`).
- Arms, hands and shirts are always in a crowd of specks and a disc soon has the air to itself, so a path through a crowd is worth less (`clear`). Without this, the arm in that film scored 9 with the throw cut out.
- **A film in the hand, through a cage net, on the 0.5× lens.** Four specks of net once outscored twenty pictures of flight, the swaying net read as "the camera moved too much", and the lens was taken for the ordinary one. See the next part.

### How a film is read (`space.mjs`, `follow.mjs`)

`read` moves a camera, a circle and a flying disc together until the drawn ones sit on the marked ones, and says how far each number could move before they stop fitting. It works from the side, from behind and from a front corner. The page shows the dots and the fitted flight on the film, and says where it thinks the phone was, so a wrong reading can be seen.

It assumes the disc leaves on the right hand side, loosely, because nine throwers in ten use the right hand. With a distance this makes no difference. With only the circle, from the side, a left hander's speed can lean by up to about 2 m/s, which is inside the stated give.

**The lens** matters more than anything else about the camera. A throw filmed on the 0.5× lens and read as if it were 1× comes out up to twenty degrees too flat, with the speed nearly right. An iPhone writes the lens into the film, so `lensIn` reads it from there: it steps from box to box, fetches only the list of contents, and picks out that one number. The same list can hold where the film was made, which is never read. When the film does not say (a screen recording, some phones), the page asks, with nothing chosen beforehand. When nobody answers either, a taped throw is read with each lens it could have been, the likeliest gives the answer, and the give is wide enough for the others (`once`).

**The disc can drift sideways.** It leaves the hand banked a little, so part of the lift pushes it across. From behind, over two seconds, a flight that was not allowed to drift read as 57 degrees and sure of it. `SIDE` allows about one metre a second, every second.

**The start matters.** Beginning three pictures late moves the angle by about five degrees, so after following forwards the page follows backwards from the first place it was sure of (`known`), and `toHand` keeps the earlier places for as long as the same flight explains them.

**A phone in the hand** slides, and then near things (the net, the ground) slide further than far ones. `follow` keeps two holds on the view (`Hold`): one on everything, for seeing the disc, and one on the band where the trees and the horizon are, for saying where it is. Each hold stays with whichever corners it has been going by (`trust`), and takes a fresh grip when fewer than half still agree. What is left over counts against the later places: each one carries a `give` of a quarter of how far the view has slid. Without that, made-up cage films read 4 or 5 degrees low, and outside the stated range one time in four. With it, sixteen out of sixteen were inside, and 2 degrees off as a rule. Resting the phone on something still gives a surer angle.

`follow` compares each picture with the one three before and three after; while the disc is hidden it asks the solver where it should come out; what it finds after a gap must fit the same flight or is thrown away. A screen recording shows every picture twice and has black bars, and both are noticed (`doubled`, `inside`), because either one would spoil the answer.

### Walking it (`walk.mjs`)

GPS on a phone is good to about 16 ft under an open sky ([GPS.gov](https://archive.gps.gov/systems/gps/performance/accuracy/)), which is too rough by itself. Counting steps misses almost nothing, but nobody knows how long a step is. The two are put together, weighed by how far off each usually is, and standing still for a moment at both ends counts for a lot. Every walk teaches it this person's step a little, and a walk of a throw that was also taped teaches it a lot.

| Made-up walks of 100 to 180 ft | nine in ten within | the page says |
|---|---|---|
| The very first | 11 ft | about 12 |
| After one that was also taped | 7 ft | about 7 |
| GPS alone | 13 ft | |
| Steps alone, never taught | 23 ft | |

**No real walk has been checked yet.** Those walks are made up, with GPS that drifts and a hand that sways. The give is carried into the throw: 7 ft of doubt is about 1 mph.

Only the length of the step is kept, never where anyone was. iPhones ask for motion and location, and only after a tap, so `requestPermission` has to stay the first thing that happens in `begin`. If the phone takes the long touch away, it keeps counting and one press at the circle ends it.

## What it was checked against

| Check | Known | Throw Lab |
|---|---|---|
| Best still-air throw, 2 kg at 25 m/s (Hubbard and Cheng 2007) | 69.4 m | 69.5 m (`LIFT` was set to match this) |
| A study throw: 19.89 m/s, 38.5 degrees, 1.69 m | 42.1 m | 42.4 m |
| London 2017 finalists (official release figures) | 69.21, 69.19, 65.83 m | 69.5, 68.5, 65.7 m, if there was an 11 mph headwind. In still air it says 63.8, 63.0, 60.2. The wind that day is not known to us. |
| An old clip with 69.40 m printed on it, 320 dots wide, two pictures | about 24 to 25 m/s for that distance | 24.4 m/s, give or take 1.9 |
| Films made from a known throw, handed to the page in a browser with the distance and nothing else: from behind, from the side by hand, a screen recording on a phone, slow motion | 44.7 mph, 36 degrees | 45 mph in all four, 34 to 37 degrees, slow motion noticed |
| **A real throw, filmed on a phone from about 27 ft behind the thrower** | **169 ft on the tape** | **145 ft, give or take 19, said before the distance was known. With the circle alone the page now says 150, give or take 32. Given the film and the 169, with no taps: 49 mph at 35 degrees, give or take 1 and 8. With the circle too: 48 mph at 35 degrees, give or take 1 and 3** |
| **A second real throw, through a cage net, in the hand, on the 0.5× lens** | **about 121 ft, told to us afterwards** | **Said beforehand, with the circle alone: 121 ft, give or take 18, at 41 mph and 39 degrees, the phone 13 ft from the circle and 4 ft up. The answer hardly changes with the first 0.8, 1.2 or 2 seconds of the flight.** |
| A third real throw, the same way, with the disc lost against dark trees for a third of its flight | about 90 ft | With the circle alone, 90 ft give or take 27, at 35 mph and 37 degrees. This was worked out after the distance was known, so it is a weaker check. Given the film and the 90, with no taps: 35 mph at 40 degrees, give or take 2 and 9 |

**The old clip is one throw and a rough one.** Its reading depends on the pictures being 1/30 s apart. The file says 25 a second, but every fifth gap is about 1.7 times as long, both in how much the picture changes and in how far the camera's view moves, which is what dropping one picture in six from a 30-a-second film does. Taken as 25 a second it would read 20.4 m/s. The clip was used for private checking and is not in the repository.

**What the 169 ft throw showed.** The first version of the page could not read it at all, because it only knew the view from the side. The new solver's answer, given before the distance was known, was 24 ft short, and the tape was 2 ft outside its range. Looking for the reason turned up one real mistake: filming trims the picture more than was allowed for, so the lens figure was wrong. That only accounts for a few feet. The rest is within what wind and an unseen flight can do, and one throw cannot say more. The range is wider now, and nothing was adjusted to make this throw come out at 169. The places of the disc in that film are in the tests; the film is not in the repository.

**In Safari's engine** (WebKitGTK, driven from here): the made-up films from behind and in slow motion with playing blocked until a button is pressed, and the screen recording, all read 45 mph and 34 to 36 degrees. The real film opens there after `repack`, but that Linux build cannot jump about in large local files, so it was not read to the end.

**Not yet checked:** whether throwers who follow the path get there, a real film from the side, a real walk, and the page on a real phone.

## What the numbers say about 120 ft to 170 ft

With a 1.6 kg disc: 41 mph to 49 mph. One mile an hour is worth about 6 ft. A clean flight is worth about 2 ft over an ordinary one, and a poor one costs about 5. Release height is worth almost nothing.

## Looks

- **Two lights.** The page follows the device. Every colour is a variable at the top of `throwlab.css`; `--on` is the ink for anything bright and stays dark in both. The e2e part `lights` measures every word against what is behind it.
- **Computers.** From 600 px wide with a mouse, picking a film and walking show a code (`Scan.tsx`, the page's address and nothing else) that opens the same page on a phone, and a film can be dropped anywhere. From 900 px the answer shows the flight beside the film. The big disc on the front door takes the room that the words leave, so it can never sit under a button. The part `desk` checks six window sizes.

## Rules

- Every answer carries its give. The angle is only commented on when it is off by more than the reading can blur.
- A time and a distance that do not belong together are questioned, never quietly used.
- Never keep films, faces, names or where anybody walked. Never commit anybody's footage.
- Never tune a number to make one throw come out right. Change it only for a reason from outside that throw, and write the reason down.
- It does not look at the body yet, and must not pretend to. The next step is timing the feet and the release from film.

## Checks

`node --test arcade-server/tests/throwlab*.test.mjs` and `node scripts/throwlab-e2e.mjs <url> <outDir> [door,time,film,cage,open,taps,walk,throws,path,fit,desk,lights,plain]` (makes its own films, and a pretend phone that walks; needs ffmpeg). After touching `find.mjs`, check both ways: the real throws must still be believed, and a film with no throw must still get none. Run the parts two at a time at most: the front door's 3D page times out on a crowded machine. A type check is only worth something with the dev server stopped (its generated files can stop the checker early); `npm run build` always is.
