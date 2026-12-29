# Movy (`/movy`)

First called Sinon Story Studio. `/studio` still opens the same thing, and folders, saved films, storage keys, `.story` files and `/api/studio` keep the old name so that nothing already made is lost.

Makes pop history videos in the browser. Paste a script and get a draft; then drag, drop, draw and record on it; then export an MP4 or publish it. No backend (but for passing a film on to TikTok or Instagram), no accounts, no map tiles, no paid APIs, and no AI that writes or draws. (The optional narrator is an AI voice; it reads only what the author wrote, on the author's own device.) Clips, pictures and recordings never leave the computer.

## One prompt out, one answer back

**What a real answer taught us (a film about Song China).** Four things were wrong, and none of them could be seen in a made-up answer:

- *Wrong pictures under right captions.* `commons.ts` now looks first at the picture on top of the Wikipedia article the chatbot names (`article`), then at articles and files that a search finds. `fits` (`search.ts`) wants the thing itself named: a dynasty, a country or a metal counts for little. Below `SURE` nothing is put in, because a hole can be seen and a wrong picture cannot. "A or B" is two searches, and the one that goes with the caption wins. `Pictures.tsx` ("Check the pictures") shows each picture beside its words with others to tap.
- *Slivers.* A picture wider than 2.4 passes behind its frame (`sweeps` in `upright.ts`), and very long scrolls are the last choice.
- *Lost places.* Movy used to know 360 cities, so a film about Korea lost Busan, Incheon, its routes and its ship without a word. Now `places.ts` has two lists: the short one for history, which wins, and `public/studio/map/places.txt` with every city of 15,000 people (`scripts/studio-places.mjs`; Natural Earth and GeoNames, credited on the credits card). `gazette` picks between cities of one name by where the story is, takes a region for its land, and `readScript` asks Wikipedia for the coordinates of whatever is left (`whereIs`). What nobody knows is in `lost` and the author is told. Never drop a place in silence. The coordinates of a voyage's stops go into the film.
- *Maps that show the story.* `follow.ts` frames close, takes in what comes within the next moment, and `stand` keeps the story over the date and the captions in a tall picture. Countries of about the size of the story become `areas`, each its own colour; far larger ones and, from 1950 on, the ground it happens on are `quiet` highlights: a pale tint and an atlas name.
- *Badges.* `EMBLEM` in `commons.ts` keeps patches, seals and logos out unless one was asked for.
- *Empty stages.* `paced` (`direct.ts`) keeps things on their words only as long as nobody has to look at nothing: rows come in order, a journey starts in the first third, a note has two seconds to be read. Notes get their id before the cues are read, or `noteWhen` does nothing.
- *Things on top of each other.* On a square map the date stands under the title, the camera keeps cities out from under both, names keep off handwritten notes (`noteBox`), and an empire named in the headline has no second tag. An empire told by two years also shows the changes in between (`turnsOf`).

The front door asks for a topic and a length. The next screen copies one prompt (`filmPrompt`), opens a chatbot, and takes the answer back with one press (the clipboard, or the box below it). An answer that stops half way is refused, with a "go on" message to send. "I want to tell the story myself" goes to the five steps below; both keep what was typed with the film.

The prompt never asks for coordinates, because chatbots get them wrong and everything after that looks broken. It asks for names and plain words, and Movy stages them:

| The answer says | What makes it a scene |
|---|---|
| places by name, a ship from Lisbon to Calicut | `direct.ts` finds them, frames everything and swaps latitude and longitude back when they were given the wrong way round; `seaWays` in `table/chart.ts` takes ships round the land |
| `"empires": [{"name": "Ottoman Empire", "years": [1300, 1481]}]` | `realms.ts`: about forty old states as modern land by year. Rough borders, to be checked by the author |
| a battle: `field`, who `defends`, `where` each unit stands, what it `does` to whom | `muster.ts` lays out ground, armies and moves |
| `"find": "Mehmed II portrait"` | `search.ts`: the words travel as a Wikimedia Commons search and the best free picture comes in with its credit. A search can bring the wrong picture, and Movy says so. When nothing is found the words stay as a "Find:" note |

Only raw answers are staged. A film made here, and a battle laid out by hand, are never touched. Whatever staging makes must open again, or the plain answer is used. `studioDirect.test.mjs` holds all of this, and the e2e part `quick` goes the whole way.

## Making an episode

1. **Start** by answering five questions (the question, the world, the evidence, the turn, the point). The answers are the script, word for word. Or paste a script (one paragraph per scene), or pick a template, a project file or the finished example. Pick a look: six are whole worlds (Tattered journal, Museum walk, Case file, War room, Newsreel, Comic book), the rest are colours. Or make your own look from any picture in the episode.
   **Make it with a chatbot** copies one prompt for a topic and a length (`partnerPrompt`). It runs in five steps, one at a time: you say what you know; it writes a reading that fills only your gaps; you tell the story out loud, by speech to text; it asks creative questions with options to pick from and a numbered list of pictures to find, with search links to tap; then it tidies your telling into a script, shows it to you and, when you approve, sends the file to paste under "I have a script". You decide and tell; it teaches, checks, tidies and builds. It may not add sentences of its own unless they are in [brackets], and it never picks a picture. "Lay out my script" (`layoutPrompt`, in the Script panel) is for a script that is already finished.
   What comes back is read by `readAnswer` in `mend.ts`: talk around the file, several parts, loose commas and bent quotes are fine; a value that is not allowed is put right or left out, a scene that cannot be drawn becomes a plain one, and the narration is always kept. An answer that stops halfway is refused with what to tell the chatbot. `"when":"words from the scene"` on notes, marks and camera moves becomes a time, and moves with those words into the first recording. The Code tool stays strict (`readStoryboard`).
   **Links become pictures.** A link in the file, typed in the Media search, or pasted anywhere is fetched into the library (`links.ts`), and takes the link's place in every version without an undo step. Any address of a file on Wikimedia Commons works, and so do Smithsonian links to pictures in the studio's list; both bring their credit. Other sites work only when they allow copying (few do). What cannot be fetched stays a link, is named by the Coach, and is never played from its site, since it would be missing from the export.
   **Ctrl+K** opens one box for everything: "map of Boston", "longer", "tense music", "newsreel", "tidy". It works by fixed rules, not AI.
2. **Edit on the video.** Click a layer to move, resize or turn it (hold Alt to stop snapping). Drag a map to move it, scroll to zoom, drag pins. Drop or paste pictures and clips anywhere; several at once become one scene each.
3. **Time it** below: drag scenes to reorder, pull an edge to change length, slide layer bars, split at the playhead.
   Picking an animation or a transition plays it at once.
4. **Check** the Coach tab: slow openings, dead air, rushed words, missing pictures and sources.
5. **Record** from the teleprompter, or **Film yourself** to hang on the wall or tape to the page. Each scene becomes as long as its take, and what you name appears as you say it. Tap along to place the rest.
   **Cut it by the words**: pick the first and last word of a mistake, and the sound, captions and pictures close up together. One button takes out the long pauses.
   Choose a **soundtrack** in Sound; one scene can change it, or make it fall silent for the big line. **Close in** on a face or a town with the camera.
6. **Sign it.** The credits scene says who researched, wrote and told it, and lists every source in the episode. It stays last.
7. **Export** the video (for everyone, or for class with its question cards), a one-page class sheet, a thumbnail, subtitles (SRT), credits, or a `.story` project file with everything in it. The same story also makes a poster (1600 by 2400), PowerPoint slides (pictures of the scenes, your script as speaker notes) and a new vertical short from the scenes you pick.
8. **Go back.** A version is kept every few minutes with a picture of it (the clock in the header); keep one by name before a big change. After one visit the studio also opens, edits and exports with no internet.

9. **Publish** (the last step on the path). The wide film and the tall short stand side by side, with the title, the words and the picture that go out with them. See "Publishing" below.

The first screen (`Home.tsx`) has one box for the topic and the length, your films, and the six steps from idea to published (`path.ts`: learn, tell, choose, build, voice, publish). In the editor the film comes first: a panel opens only for what is clicked, or stays when it is pinned. The first screen is in daylight and the editor has its lights low; the lamp switches either (`editor/lights.ts`). All colours of the studio itself are variables in `app/studio/studio.css`, so a new control needs no colours of its own. A screen that is always dark, like the scissors, uses fixed colours.

Keys: space plays; arrows step a frame, or nudge the selected layer (Shift for more); S splits; Delete, Ctrl+D, Ctrl+Z, Ctrl+Shift+Z; Alt+arrows reorder a focused scene; Escape deselects.

## The Opium Wars episode

`opium.ts` is a whole four-minute episode built from the teacher's own telling, opened from Home. It is there to be retold in somebody's own words. Its pictures are museum pieces (`public/studio/china/CREDITS.md`), and the narrator's takes come with it (`opiumVoice.ts`, `china/voice/*.mp3`), so it plays the moment it is opened. A scene whose words change is offered to the narrator again; the takes are only right for the words they were made from (tested). The subject is told with facts and dates, and nobody is drawn as an addict.

## Files

| File | What it does |
| --- | --- |
| `src/studio/schema.ts` | The storyboard format (zod), limits, defaults, parser. The single source of truth. |
| `src/studio/themes.ts` | Colour themes and font pairs. |
| `src/studio/actions.ts` | Every structural edit as a pure function (insert, move, split...). |
| `src/studio/script.ts`, `places.ts`, `prompt.ts`, `templates.ts` | Script to scenes by rules; the offline gazetteer; the chatbot prompts; templates. |
| `src/studio/mend.ts`, `links.ts` | A chatbot's answer to an episode, mistakes and all; picture links to pictures in the library. |
| `src/studio/type.ts`, `metrics.ts` | Display type: real letter widths (made by `scripts/studio-metrics.mjs`), the largest size that fits a box, even lines, and which text is a note to self. |
| `src/studio/story.ts`, `credits.ts` | The five questions; who and what an episode credits. |
| `src/studio/pack.ts`, `museum.ts`, `lift.ts`, `snip.ts` | The ready-made cut-outs; museum search; the scissors (GrabCut from a loose loop); outlines for Pop it. |
| `src/studio/text.ts`, `sound.ts` | Captions, counting numbers, subtitles; which sound effect plays when. |
| `src/studio/moments.ts`, `voice.ts`, `camera.ts` | Everything in a scene that arrives, and moving it to a word, a tap or a second; where the talking is in a recording; camera moves. |
| `src/studio/music.ts`, `tracks.ts` | Which music plays when, and the silence before a big line. Tracks are synthesised by `scripts/studio-music.mjs`. |
| `src/studio/era.ts` | Years and places read from the script; countries that did not exist yet. |
| `src/studio/sheet.ts` | The printable class sheet, made only of the author's own words. |
| `src/studio/VideoComposition.tsx` | Scenes, transitions, captions, voices, music and effects on one timeline. |
| `src/studio/scenes/` | `MapScene`, `FramedClipScene`, `DataCalloutScene`, `DiveScene` (into a TV, computer, cinema or painting), `PhotosScene` (pile, evidence board, film strip), `StoryScenes` (title, quote, timeline, collage), `VersusScene` (eight arrangements), `DocumentScene`, `CreditsScene`, `Layers` (and their animations), `Effects` (static, weather, film dirt), `Travel` (transitions), and the look in `shared.tsx`. |
| `src/studio/cuts.ts` | Cutting a take by its words: where to cut, moving everything after it, long pauses, writing the WAV. |
| `src/studio/ask.ts`, `tidy.ts` | What a typed wish means; putting a messy scene straight. Both by rules. |
| `src/studio/look.ts` | `themeOf(meta)`, the only way to read an episode's colours; a readable look from a picture. |
| `src/studio/doc.ts` | The document camera: the whole page, then each marked line. |
| `src/studio/formats.ts`, `Poster.tsx` | The poster, the slides and the short. |
| `src/studio/versions.ts` | Earlier versions, in their own database (`storystudio-versions`). |
| `src/studio/files.ts`, `editor/offline.ts`, `public/studio-sw.js` | Working offline. `files.ts` lists every file the app owns; a test holds it against the disk. |
| `src/studio/notes.ts` | The Coach: notes on a draft, by fixed rules. |
| `src/studio/geo.ts`, `lod.ts` | Projections and camera; level of detail, so a frame only projects what it shows. |
| `src/studio/dates.ts`, `clock.ts` | A date as one number (1944.43 is 6 June 1944, negative before 1 CE); when each thing on a map arrives, and what the date on screen says. |
| `src/studio/palette.ts`, `place.ts`, `holders.ts` | Ten territory colours that stay apart; the label solver; who holds which land at a moment. |
| `src/studio/cut.ts`, `figures.ts`, `borders.ts`, `atlas.ts` | Provinces divided along a line; numbers on land; a GeoJSON border file turned into territories; your saved territories (localStorage `studio:atlas`). |
| `src/studio/battle.ts`, `mount.ts` | A battle's clock, positions, plans and edits; the part of the frame a map or battlefield fills. |
| `src/studio/terrain.ts`, `ranks.ts` | The model battlefield, worked out and pure: the lie of the land and what covers it; where every soldier, horse, ship and puff of smoke is at a moment. |
| `src/studio/field/`, `scenes/FieldModel.tsx` | The same, drawn in 3D (three.js, loaded only when a battle is shown). `figures.js` builds the people and machines, `world.js` the land, water and light. |
| `src/studio/keep.ts` | IndexedDB that survives a phone putting the page to sleep: a lost connection is opened again and the work retried. |
| `src/studio/media.ts` | The library and projects in IndexedDB (`storystudio`), and the project file format. `rescue` keeps the words of an episode in localStorage when nothing else saves. |
| `src/studio/cutout.ts`, `commons.ts` | Background removal for plain backgrounds; free picture search. |
| `src/studio/host.ts`, `scenes/Me.tsx`, `scenes/HostLayer.tsx`, `editor/You.tsx` | The author as a drawn figure: what it wears and does, the drawing, the figure as a layer on any scene, and the choices. |
| `src/studio/publish/`, `editor/publish/` | Sending a film to YouTube, TikTok, Instagram or the phone's own share sheet, and where viewers left. |
| `src/studio/exportVideo.ts` | Codec check, MP4 render, stills, download. |
| `src/studio/editor/` | `StudioApp` (shell), `store` (state, undo, autosave), `Home`, `Stage`, `Timeline`, `panels` (left), `forms` (right), `Recorder`, `Trim` (choosing the part of a clip), `ExportPanel`, `fields`. |

## Storyboard

Scene types: `play` (see "Stories with characters"), `tabletop`, `econ`, `battle`, `title`, `map`, `framedClip`, `dataCallout`, `quote`, `timeline`, `versus`, `canvas`, `dive`, `photos`, `credits`, `question`, `document`. Any scene can carry `effects` (old film, snow, embers, raining money...). Any scene can carry `layers` (`image`, `text`, `mark`, `icon`), placed in fractions of the frame, so an episode survives a change of shape. Coordinates are `[longitude, latitude]`. `*Stars*` highlight words in titles and quotes. Media is referred to as `media:<id>`. Episodes from the first version still open, and one left in localStorage is moved into the library.

## Moments

Everything that arrives in a scene can carry `at` (seconds into the scene). Without it the scene keeps its own rhythm; the clocks for both are in `clock.ts` (everything on a map), `battle.ts` (a battle's phases) and `sound.ts` (`eventTimes`, `versusTimes`...), read by the drawing, the sound effects and the Coach alike. `moments.ts` lists them: a new thing that arrives must be added there. `at: 120` (`HIDDEN`) means "not yet" while tapping along. Recording a take runs `speechSpans` on the samples; `wordTimes` lays the words over the talking it found, and captions, subtitles and `landOnWords` all use that one clock. Splitting a scene goes through `shiftMoments`.

`shots` move the camera over the scene and its layers, never over captions, grain or the watermark. Clicks on the stage are turned back through the same camera (`spot` in `Stage.tsx`).

`audience: "class"` keeps a scene out of the video for everyone (`forAudience`).

## The narrator (text to speech)

Free, runs on the device, and reads only what the author wrote. The voice is Kokoro-82M (Apache 2.0) through `kokoro-js`: about 90 MB fetched once from Hugging Face (its files come from a second address, `us.aws.cdn.hf.co`; some school networks block both), then kept in the browser's `transformers-cache`. No text is ever sent. "Finest sound" uses the 326 MB version on the graphics card, where the browser offers WebGPU.

| File | Job |
| --- | --- |
| `public/studio-speech.js` | The worker: loads the model, swaps marks for exact sounds, mixes two voices. |
| `src/studio/speak.ts` | How a text is said ("1066", "Louis XIV", "216 BCE"), breaths, joining, one loudness (-18 dB). Pure. |
| `src/studio/say.ts` | Names from history and how they are said; textbook respelling (`toh-koo-GAH-wuh`) to sounds. Pure. |
| `src/studio/readers.ts` | The twelve voices, and which scenes need reading. Pure. |
| `src/studio/editor/reading.ts`, `Narrator.tsx` | Up to three workers at once on a computer (one on a phone), and the window. |
| `scripts/copy-hd-assets.mjs` | Copies the engine and voices to `public/studio-voice/` (not in git) before dev and build. |

- `voiceBy` on a scene holds the words and voice it was read with. It is how a changed script is noticed, and how the app knows a take is not a person's: **a scene without `voiceBy` that has a voice is somebody's own recording and is never read over.** `fitTake` clears it; the narrator sets it afterwards.
- The voice cuts off long texts without saying so (about 510 sounds), so everything goes through `breathsOf` (240 letters at most).
- `wordTimes` weighs a word by how long it takes to say, not to write ("216 BCE" is two seconds). A battle's phases land in order, on their own titles.
- The credits say that a computer voice was used. Keep that.
- Samples in `public/studio/voices` were made with the same voices.

## Worlds

A theme with a `world` (`journal`, `museum`, `casefile`, `warroom`, `newsreel`, `comic`) changes more than colour: the backdrop (`public/studio/worlds`, made by `scripts/studio-worlds.mjs` from credited CC0 textures), how pictures are framed, what labels are made of, the fonts it brings (`withLook`), and the transitions (a page turns, or the camera walks to the next exhibit). `scenes/shared.tsx` holds these parts, so a scene only asks for `Paper`, `Strip` or `ContourBackdrop`.

Read colours with `themeOf(meta)`, never `themes[...]`: it adds the episode's accent and its `own` look. `Theme.bright` is the accent as lettering on the backdrop, where the accent itself would be too dark. A look from a picture (`lookFrom`) moves the picture's colours until every pair passes a contrast limit, and the tests hold it to that.

## Maps with history on them

**Territories** (`areas`) are made of real land: `lands` is a list of today's countries ("France"), parts ("Scotland") or provinces ("Virginia, United States of America"). `lands.ts` turns names into shapes from `public/studio/map/lands.json` (3,444 provinces, loaded only by a map that needs them), joins them and finds their border: inland edges are drawn, coasts are left to the map. An unknown name is skipped and the form says so. `points` is the older way, a ring drawn by hand; it still works, trimmed by the coast (`overSea` turns that off) and drawn as a pen line (`inked`).

- **Picking.** "New territory" or "Pick land" turns the map into a plain working copy (`editor/picking.ts`): tap land to add it or take it away, drag to look round, scroll or pinch to zoom. The real shot is never changed. "Draw round it" takes the land mostly inside a rough ring; "Keep my line" keeps the ring itself. Land can also be added by name.
- **Change.** `steps` add and drop land, each with a `year` and a moment (`at`, or shared out by `stepTimes`). New land floods in like ink from the heart of the old; lost land fades. `yearAt` runs the year on the map from one dated change to the next (`clock: false` hides it). Years before 1 CE are negative.
- **Drawn as** `held`, `occupied` (striped) or `claimed` (an outline).
- **Follow the land** (`camera: "follow"`, `scenes/follow.ts`) frames the territories and moves as they change.
- `water` adds rivers and lakes; new maps have it, older ones do not.

They are the author's claim: whole provinces of today are close to an old border, not exact, and the app says so beside the button. A name is as large as its land allows moves clear of pins, and gets a tag when it does not fit.

Routes in the `army` style are thick arrows, never the colour of the land they cross. `via` holds the stops: a route pauses at each. With `smooth` they are only turns, as on a voyage round a cape: one easy curve, no halts and no dots.

- **One clock.** Pins, routes, front lines and steps can all carry a `year`, with months and days ("6 June 1944"). Everything dated the same day happens together, and land taken by an army waits for its arrow (`march` in `clock.ts`). An army that only passes through takes nothing: gains are always written down as steps.
- **One holder** (`oneHolder`): what one territory wins, the other loses in the same moment. `breakUp` makes successor states out of one territory.
- **Kinds of hold**: `held`, `occupied`, `claimed`, `disputed`, `vassal`, `uncertain`. `oldBorder` keeps the border that was as a broken line for a while.
- **Cuts** (`cuts`): a line drawn across a province splits it into two halves with names of their own ("Texas (west), ..."), for treaty lines and partitions.
- **Front lines** (`fronts`): a line drawn by hand at each date you know. It arrives on its date (`frontMoves`). Between two dates it glides, and that glide is a guess: draw another position where it matters.
- **Relief** (`relief`): mountains as shade, bent to the projection for each frame.
- **Numbers** (`figures`): a pasted table of land and value, as tints in even bands or circles by size, with its source.
- **Labels** are placed once for each stretch of the scene (`labels.ts`, `place.ts`), away from pins, headline, clock and each other, then glide. A tag at the edge is pulled back inside (`keepIn`).
- **Your atlas** keeps a territory with its years, source and cuts for the next episode. **Borders from a file** reads a GeoJSON you downloaded (names and years from its properties) and finds the provinces inside. The file stays in the browser. Check its licence, and correct what it gives you. `source` on a territory goes into the credits.

## Battles

A battle is told **for somebody who knows nothing about battles**. That is the rule every change is measured against:

- It opens with who is fighting and why (`intro`) and a large label on each army (`sides[].name`, `note`); it ends with who won and what it cost (`outcome`, `outcomeNote`, at `endsAt`).
- One plain sentence at a time (`phases[].title`), never a sentence and then a short punchy one ("They attack the walls. Twice they are pushed back."). The author asked for this everywhere in a video: examples, the sample episode and the chatbot briefs are tested for it, and the Coach points it out in a draft (`choppy` in `text.ts`). Only the units doing something in that sentence have names (`named` in `BattleScene`), ground is named only when the sentence mentions it, everybody else steps back, and the camera (`viewAt`) moves in on `focus`.
- A battle is a **scale model** (`look: "model"`): photographed ground, hills, water, walls, sunlight and hundreds of soldiers. See "The model" below. `look: "flat"` is the drawing on paper it used to be, and what a browser without 3D shows.
- A unit of ships can say what it sails in (`vessel`: galley, warship, steamer, junk, carrier); left out, it suits `dress`. Two navies must never look alike when they were not.
- In the drawing, too, people and not symbols: `Troops.tsx` draws soldiers, riders, cannons, tanks, ships and planes standing up, dressed by `dress` (shields, muskets, modern). They march, fight, run with their hands up, and fall. `troops: "blocks"` brings the map maker's blocks back.
- `battles.ts` holds five finished examples, shown on the first screen. Tests hold them to it: short sentences, no military words, time to read each, everybody talked about inside the picture in every shape. Small words are measured in their own face with `smallWidth` (never `widthOf`, which is for headlines).

A `battle` scene is a field of 1600 by 900 seen from above; places on it are fractions and 0 degrees faces up the screen. `units` say who stood where at the start. Each of the `phases` holds the `moves` made in it, so changing one phase never changes another. `fieldAt(scene, t)` answers where everyone is; the scene, the sounds, the Coach and the stage all read it. `phaseTimes` is the clock, and each phase can be tapped to a word like any other moment.

- Drag a unit on the stage: at Start it is placed, in a phase it moves. The yellow grip turns it. Five `plans` (line, flank, ring, siege, landing) are shapes to start from, not claims about a battle.
- `focus` is the turning point: the named units stay, everyone else steps back.
- `sure: false` draws a unit with a broken edge. Leave a number empty when nobody knows it: a side's total only shows when every unit of it has one.
- The ground (river, road, wall, hill, wood, town, marsh, sea) is drawn on the field. An old plan can be laid underneath to trace, then hidden or left showing.
- `coords` starts the scene on the map and comes down to the field; `back` goes up again at the end.
- The field moves down to stay clear of the headline, and a tall or square video closes in on the units (`fieldView`).

### The model

- `modelled(scene)` says whether a battle is one. Then `viewAt` returns a view with a `tilt` (a camera standing south of the field, looking down at 41 to 58 degrees), and `onField`/`offField` go through it, hills included. The 3D camera is set from that same view, so names, arrows, clicks and drags always agree with the picture. Never place anything with a second camera.
- `terrain.ts` and `ranks.ts` are pure and seeded: the same second gives the same picture in the preview, a thumbnail and the export. No clocks or randomness in `field/` either: `draw(canvas, scene, seconds, view, …)`.
- One WebGL canvas serves everything (phones allow only a few) and each picture is copied to an ordinary canvas. The land is kept between frames; only people, smoke and paint on the ground are set each time.
- **Nobody walks on water.** Across a river they wade, at the edge of a sea they stay on the shore (`ashore`), and out at sea they go in boats. The model and the drawing ask the same `afloatAt` and `standAt` in `terrain.ts`. Team colour is never painted on water, where it would look like a floor. The Coach says so when an army ends up at sea or a ship on land.
- `soil` (grass, dry, desert, snow, mud) and `light` (day, dawn, dusk, night, storm) set the scene; a phase can change the light.
- How many soldiers are drawn says how large a unit is on the field, **never how many there were**. Numbers are said in words.
- `crowdOf` draws people larger on tall videos and when there would be too many. In the preview, a device that cannot keep up gets a coarser picture while it plays (`pace`) and a sharp one when it stops. Exports are always full size.
- The newsreel world is black and white with the two sides hand-coloured, so it is still clear who is who.
- Surfaces are Poly Haven CC0, made by `scripts/studio-field.mjs` and credited in `public/studio/field/CREDITS.md`. Everything standing on them is original and built in code.

## Saving

Every change is saved half a second later, and again when the page is put away. `keep.ts` reopens storage the phone has closed; when the disk is full, unnamed old versions are dropped first (`makeRoom`); when nothing works, the words and settings go to a spare copy in localStorage and come back on the first screen. `node scripts/studio-e2e.mjs <url>/studio out storage` breaks storage on purpose to check all of it.

## Documents

A `document` scene shows a page, then goes to each marked line (`spots`, as fractions of the picture) with its words and plain English. `spotTimes` is the clock, `docAt` the camera. A marked line always lands in the upper half, clear of the words.

## Type

Text never leaves the frame. Never set a type size by hand: use `Lines`, `MovingType` or `Strip` with `fit`, or `fitSize`/`fitLine` with the width that is really there. They measure with `metrics.ts`, so **run `node scripts/studio-metrics.mjs` after adding a font**. Notes to self ("Suggested picture: ...", "verify this figure") are never drawn: pass captions and labels through `spoken`. The Coach lists them instead.

## Versus

`layout` picks the arrangement; all eight read the same words and pictures, so switching loses nothing.

| Layout | Good for |
| --- | --- |
| `split` | A head to head. What older episodes had. |
| `pair` | Two people, objects or figures as exhibits. |
| `scale` | A judgement. Tips to `winner`, or to the larger of two figures that count the same thing. |
| `bars` | Two amounts, in true proportion. Refused unless `comparable()` says both count the same thing; it is then drawn as a pair, and the form says why. |
| `tape` | Up to five `rows`, side by side. |
| `myth` | `left` is what people say and is struck out; `right` is what the evidence shows. |
| `reveal` | Then and now: one picture wipes to the other. |
| `accounts` | Two people who saw the same thing, in their own words (`note`), and what we can say (`verdict`). |

`versusTimes` in `sound.ts` is the clock for the drawings and their sounds.

## The dive

`diveTimes` in `sound.ts` is the only clock: the set comes on, the camera goes, it arrives in the static, the static clears, and it may leave again. The scene, its sound effects, the trimmer, the Coach and splitting all read it. The way in never takes more than 60% of a scene. The clip starts, and is first heard, when the static clears (a painting shows its picture all along). The set is drawn from one camera in frame pixels rather than with a CSS scale, so it stays sharp close up.

## Stories with characters

The short films: 30 to 60 seconds, tall, little block people who act out one true and strange story. The author gives a topic, Movy gives a prompt, any chatbot (a free one is enough) sends back a page of plain lines, and Movy makes the whole film from it. Nobody writes JSON, coordinates or camera moves.

What the author does, and nothing more: type a topic and press Start (the prompt is on the clipboard already), paste it into a chatbot, answer its list of five stories with a number, copy the script, press "Paste and make my film" (`Easy` in `editor/Path.tsx`). The voice is fetched and reads by itself (`readScenes(ids, true)`; the page says so beforehand). Every setting has a good default and waits under "More choices". Do not add a step or a visible setting here. Pasting the list instead of the script is answered in plain words (`isStoryList`).

**How crazy it gets.** Three tones in `play/tone.ts` (`toned`): Calm, Fun (the default, what the author asked for after seeing Wild: "an in between") and Wild. Fun is `wild` with `mild`: the same jokes at half strength, longer shots (2.6 s against 2), almost no tilt, `bold` captions that stay still, a gentler tune, lines only when something giant lands, and the goose once in a film (`geese`). The prompt asks for two or three cartoon moments in Fun and one in every second line in Wild.

**Wild.** `wild` on a play scene turns on everything in `play/gags.ts`: every cut snaps in, shocks are jumped at, eyes pop out, anger steams, a name card stops the picture (`tag`, `joke` from the cast list, clock in `clockOf`), marks and lines are drawn over it, and captions are `loud`. The chatbot asks for impossible pictures in plain words: "a giant letter falls on James" (`giant`), "it rains fish" (`rain`), launched, grows, shrinks, spins around, squashed. The wildness is the engine's, so a dull script is still a wild film. Rules that stay: the facts are never bent; where somebody dies or is badly hurt (`solemn`) there are no jokes at all; nothing flashes (the lines change at most 2.5 times a second); a goose in yellow boots (`goose`, `gooseIn`) turns up in every second scene (once in Fun), is never explained, never covers a lone face and stays away after a death. "How crazy it gets" under More choices sets the tone. The usual shape is "In this town".

**Class lessons.** "Class lesson with characters" on the front page (`shape: "lesson"`, 2 to 12 minutes, wide) asks for one idea told as a longer story (`lessonPrompt`): somebody has the problem before the class hears its name, each chapter ends with a question, and the last lines tell the idea again. Four extra lines in the script: `CHAPTER:`, `WORD: term = meaning` (a card), `STEPS: a > b > c` (cause and effect, lit up one by one) and `PAUSE: question | A: | B: | C: | ANSWER: B`. They are `chapter`, `word` and `steps` on a play scene, drawn by `Board` in `PlayScene.tsx`; the camera steps back under a card, and nothing else is written over it (tested). A script that has any of them is read as a lesson: longer shots, a slower narrator, questions for everybody who watches. The example is `fed` in `stories.ts` (what the Federal Reserve is for).

**When a script does not fit.** A chatbot never writes quite what the prompt asks, so `script.ts` has to understand what was meant: one word of a full name is enough when it can only be one person (`partsOf`), somebody with a name who is in no cast list comes in anyway, "a giant tape squashes Richard" is a giant thing, a latch means a door. The place says what is built: a year before a town ("Washington DC, 1972" is modern, `regionFor` and `yearIn` in `words.ts`), and clothes follow the year too (a guard has a police cap after 1900, never a spiked helmet). A door with a latch stays in every shot of its scene and remembers being opened or taped (`doorAt`). A line that could still not be acted is told to the author (`missed`), never dropped in silence. The first real script that went wrong is a test (`watergate` in `studioPlay.test.mjs`): put the next one there as well.

**Told straight.** `heavy` in `gags.ts`: a film about segregation, civil rights and other real injustice has no goose, steam or name-card jokes, whichever tone was picked.

**The question** after an acted scene stands in front of its last picture, held still and dimmed (`QuestionScene`). Acted films have no film grain: on smooth figures it looks like dirt.

**Music of one's own.** `editor/MyMusic.tsx` keeps one sound file for every new film, on this device only (`movy:music` points into the media library). Songs that belong to somebody are never put in this repository.

| File | What it does |
| --- | --- |
| `play/gags.ts` | what goes comically wrong in each shot, the goose, the name card's clock; `calmed` |
| `play/prompt.ts` | The prompt (`storyPrompt`, five shapes in `storyShapes`), the second prompt that shows a chatbot every shot (`reviewPrompt`), the film back as plain lines (`screenplayOf`), and what was made lately so the next one is different (`recent`, on the device only). |
| `play/script.ts` | Reads the answer (`readScreenplay`). It forgives bold type, numbering, chat around it, people nobody introduced and sentences without shots. `paceShots` never holds a shot longer than about three seconds. |
| `play/words.ts` | What words mean: places, building styles, verbs, things, moods, clothes. **To teach Movy a new word, add it here.** |
| `play/stage.ts`, `poses.ts` | Where everybody is and what their body does at any second. The only clock (`cutTimes`) and the only answer to who is where (`castAt`). |
| `play/camera.ts` | How each shot is taken. Two shots in a row are never the same, whoever speaks is in the picture, and faces stay above the captions. |
| `play/figure.js`, `sets.js`, `picture.js` | Drawing only. 20 places in 12 building styles, each with its own chance (`seed`). |
| `scenes/PlayScene.tsx` | The picture with the speech bubble, the big number and the sign of the place over it. |
| `editor/PlayForm.tsx` | Editing: a shot is a line of text, and changing the line acts it out again. |
| `play/stories.ts` | Three stories to open. They are only text, so they also test the reader. |

Rules:
- The scene type is `play`. Its shots are called `cuts`, because `shots` is the camera of every scene.
- The figures are original soft blocks. Never copy the look, the names or the logos of a game.
- Films begin in the middle of things. There is no title card, in these or in any film from a prompt.
- Never for slavery, massacres, genocide or famine: the prompt refuses them and the Coach says so (`play/check.ts`, `grave` in `table/check.ts`).
- Money looks like money of the place: dollar bills only in American and modern places (`paperOf`), and stone money stands on the ground. Pictures on walls never carry made-up writing.
- People look like where the story is set (`regions`), unless their line in CAST says otherwise.
- What is too large for a hand (a car, a horse, stone money) stands on the ground (`huge` in `stage.ts`), and small things are never held in front of a face (`slight`).
- The bar for the reader is a bad chatbot, not a good one. It was checked with a tiny open model (3B), far weaker than any free chatbot, and its habits (rules copied back, "a man in a red hat" as a whole shot) are tests now. When an answer goes wrong, add it as a test and fix the engine.
- If a chatbot writes a verb, place or thing in the prompt's lists, it must be understood: `studioPlay.test.mjs` reads the lists out of the prompt itself.

Run `node --test arcade-server/tests/studioPlay.test.mjs`, then `node --no-warnings scripts/play-e2e.mjs <dev>/studio <outDir> [flow,sheet,phone,film] [answer.txt]`. `sheet` saves a picture of every shot, which is the quickest way to look at a story.

## Things on a table

`tabletop` is real 3D made in the browser: a burger cut into its true shares, piles of coins, a shirt handed from the farmer to the shop, a crowd round four tickets. It came out of ten style tests; the author chose toys, clay, studio, banknote, torn collage and comic. Nothing outside the site is needed to make one.

| File | What it is |
|---|---|
| `table/schema.ts` | The scene: `act` (`show`, `split`, `stacks`, `price`, `pass`, `crowd`, `scale`, `voyage`, `clash`), `thing`, `parts`, prices, buyers and goods |
| `table/things.ts` | 47 things and the little people, as outlines, and the everyday names they answer to |
| `table/acts.ts` | The only clock and the only answer to where everything stands (`stageAt`, `camAt`, `tableTimes`) |
| `table/labels.ts` | Which look a scene has (`lookOfTable`), and where the words go: clear of each other, held still for the whole scene |
| `table/looks.ts` | The six looks: colours and light only, never where a thing stands |
| `table/shapes.js`, `world.js`, `sheets.js` | three.js, loaded when first needed: shapes, light, and the printed looks |
| `table/chart.ts`, `history.ts` | Maps carved for a journey, and two sides that meet |
| `table/own.ts`, `mine.ts`, `editor/Maker.tsx` | Things made from a photo: the shape, the list of them, making one |
| `table/check.ts`, `film.ts`, `examples.ts` | The Coach's notes; the example film; scenes for the screenshots |

- **Shares are true.** A pie is cut by angle and a strip is sawn where its front has that share of the area (`sawAt`), so a tenth of a pay slip is a tenth of what is seen. Piles are as high as their numbers.
- **One picture is sixteen.** `draw` renders the scene sixteen times with the lamp, the sky and the lens moved a hair and adds them up, which gives soft shadows without any baked light. While a film plays it uses fewer, and it settles to all sixteen when it stands still. An export always uses sixteen, at the size of the file (`table.size`).
- **The look is for the film** (`meta.table`; `auto` follows the theme), and a scene can have its own. The clay and collage looks move twelve times a second.
- **To add a thing:** one entry in `things.ts` (outline, everyday names, `pie` or `strips`), then `node --no-warnings scripts/table-shots.mjs <dev>/studio out.png --looks all`.
- Without WebGL the words and numbers still show on the plain colour.

### Voyages and two sides (`voyage`, `clash`)

`table/chart.ts` turns a journey into a carved map with a way across it, `table/history.ts` moves the ship or caravan along it and lines up two sides. Both are pure and use the clock in `acts.ts`.

- **Ships stay on water.** The way is searched on a grid of the real coast (110m, or 50m when the journey is short), with straits opened by name, then smoothed only as far as it stays at sea, so a ship swings wide round a cape. Panama and Suez are shut unless a stop names the canal (`necks`, `canals`). Twelve famous routes are tested in all three shapes.
- **Left to itself** (`ride: "auto"`) a journey goes by sea between two ports unless that is an absurd way round, and otherwise by land; London to Paris is both.
- **A stop nobody can find is left out**, never guessed; the form asks where it is. New places go into `places.ts`.
- **Two sides stand in true proportion** and the picture says how many each figure stands for. With no numbers both are drawn alike.
- **Toys do not tell of suffering.** The prompt and the Coach keep slavery, massacres, genocide and famine off the table.

### Things from a photo (`table/own.ts`)

**The thing > Make one from a photo**: choose or take a photo, draw round the object once, name it. A picture that already has no background needs no outline.

- The outline comes from the scissors (`cutLines` in `snip.ts`), with holes such as the handle of a cup. `backdrop` recognises a plain table or wall behind the object by its slowly changing colour.
- `mould` blows the outline up into one closed body: how high the skin stands is the root of the solution of Poisson's equation inside the outline, which rounds it evenly with no ridges. `round` 0 is a board and 1 a balloon. The photo lies on both sides, evened out in brightness.
- What was photographed from above would balance on a corner, so it gets a small wooden base (`wobbly`).
- It is sawn like every flat thing: shares of its front are true to about one part in a hundred (tested with a hole in it).
- A scene carries its own things in `own` (at most 12), so moving, saving and sending it works as before. The picture lies in the media library. `table/mine.ts` keeps them for other films (`storystudio-things`).
- A lost picture leaves the thing in one plain colour, and a lost thing leaves a parcel.

## Everyday Economics

`/studio/economics` is a second front door to the same studio, for economics and personal finance. How to make a film: `docs/economics-guide.md`. What was built, decided and checked: `docs/economics-progress.md`.

## The host

The author as an original flat graphic (`scenes/Me.tsx`): shapes drawn for this studio, in a golf polo and khakis, never a photograph and never made by an image model. There are four ways to draw it (cut paper, screen print, ink line, bold), and each table look adds its own finish. No picture of the author is in the project. It stands at the table in `tabletop` scenes and reacts to what happens (`acts.ts`), or on any other scene as a `host` layer. Pressing a pose there looks at what is on the picture and stands the figure where it covers the least, smaller if it must be, facing the middle (`standing.ts`). Choices are in **You** and are kept for the next film.

### The tall cut

`upright.ts` turns a wide scene into a tall one for Shorts, TikTok and Reels (`shortOf` uses it; a film of the author's own is never touched). Scenes lay themselves out again, and what was placed by hand is carried along: a ring round something in a picture stays round it (the frame keeps the picture's shape), a line under a word stays with that word, stickers beside a title or a quote stand under it in the same arrangement, what stood on the right of two sides goes to the lower half, crowded labels become two rows, and a wide clip inside a screen is shown whole on a soft copy of itself (`fit: "contain"` on the dive scene, also a choice in its form). `FLOOR` is where captions start in a tall picture; every scene keeps its words above it. `node scripts/studio-fit-check.mjs <dev>/studio cuts` checks the real films (no words under captions, off the picture or under something placed by hand), and `arcade-server/tests/studioUpright.test.mjs` the rules.

## Publishing

One press makes both cuts and sends them. A cut that has not changed is not made twice, and one place failing does not hold up the others.

| Place | How | Needs |
|---|---|---|
| YouTube | From the browser straight to YouTube; the key lasts an hour and is never stored | The author's own Google client ID, pasted in once (the app shows how), or `NEXT_PUBLIC_STUDIO_GOOGLE_CLIENT_ID` |
| TikTok | Through this site, into the author's TikTok inbox as a draft | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, a TikTok developer app, a signed-in teacher |
| Instagram | Through this site, as a Reel | `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, a professional account, a signed-in teacher |
| Phone | The phone's own share sheet, with the file | Nothing |

- The first time, Google says it has not checked the app, which is the author’s own; the app explains what to press.
- Set `STUDIO_SITE_URL` when the site is behind a proxy, so that TikTok and Instagram send the author back to the right address.
- **Where viewers left:** a film sent to YouTube can be asked how long people stayed. The answer lies over the timeline and names the scene that lost the most. It belongs to the film as it was sent (`sent` in the storyboard).
- Only pressing a button here sends a film anywhere. TikTok and Instagram have been tested against stand-ins only, not the real services.

## Beside the pictures

| What | Where |
|---|---|
| Captions | Made from the narration, or the author's own: **Script > Captions**, SRT and VTT in and out, drag them on the timeline. In or out of the picture: **Style**, or the export window |
| Markers | **M**. They have names, and everything on the timeline snaps to them |
| Own sounds | **Sound > Your own sounds**: volume, fades, how long, how much to skip |
| Volumes | **Sound > Volumes and fades**: voice, effects, how the music comes in and goes out |
| Loop | **L**, around what is picked, or the scene |
| Length without moving the rest | the broken link above the timeline (`roll`) |
| Saved pieces | **Keep to use again**, then **Add > Yours**, in any episode; also as a file |
| No sound at all, captions out | the export window |

They live in the scene they start in (`strips.ts`), so they follow it when it is moved, copied or cut.

## Rules for scenes

- Everything is a function of the frame number. No timers, CSS animations, `Date.now` or `Math.random`, or the export will not match the preview. Use `dice(seed)` for scatter.
- Use `useStyle().length` for the scene's length, not `durationInFrames`: a scene stays on, frozen, while the next one arrives.
- The exporter redraws the page on a canvas and supports a subset of CSS. Use one gradient per element. Avoid `repeating-linear-gradient` and `backdrop-filter`. Never set `background` next to `backgroundColor`: an undefined shorthand wipes the colour.
- Clips and sounds use `Video` and `Audio` from `@remotion/media`. Other players do not export.
- Anything loaded late must hold a `useDelayRender()` handle, as `useWorld` does.
- Banknotes and confetti fall behind the words: `SceneContent` hands them to the scene through `BehindWords`, and every backdrop and the map draw it before any text. Scenes without a backdrop get them on top, banknotes at the sides only.
- A new animation, effect or transition is a name in `schema.ts`, its drawing in `Layers`, `Effects` or `Travel`, its label in `editor/forms.tsx` and its sound in `sound.ts`. TypeScript complains until the label and sound exist.
- SVG ids must be unique per instance (`useId`): the timeline shows the same scenes as the preview.
- Chart data must say where it comes from. The demo's chart is illustrative and says so.

## Sources

- Map data: Natural Earth (public domain): countries through `world-atlas`; provinces, rivers and lakes built by `node scripts/studio-lands.mjs <dir>` (needs mapshaper in `<dir>/tool`, see the file). Borders are modern; do not present them as those of the period. The mountains (`public/studio/map/relief.webp`) are Natural Earth's shaded relief (`SR_50M`, public domain), made smaller.
- Fonts: `public/fonts/studio`, each with its licence file.
- Sound effects: made by `scripts/studio-sfx.mjs`. Stickers and `rice-ticket.svg`: original drawings, not archival images. `rice-news.mp4`: an original cartoon made by `scripts/studio-newsreel.mjs`. The static was generated from random numbers. Icons: lucide (ISC).
- Cut-outs in `public/studio/pack`: CC0 works from the Smithsonian, each with its credit in `pack.ts`. World textures: see `public/studio/worlds/CREDITS.md`.
- Museum search looks through an index of Smithsonian Open Access (CC0) records that ships with the app, so the words stay in the browser; pictures then load from `ids.si.edu`.
- A picture link is fetched from the site it points to (Wikimedia links through the Commons API), without cookies or a referrer.
- Free picture search sends the search words, and nothing else, from the browser to Wikimedia Commons. Only public domain, CC0, CC BY and CC BY-SA results are listed, and the credit is stored with the picture. CC BY-SA work asks for the same licence on adaptations.

## Clips from YouTube

Paste a YouTube link anywhere (or Media, "Clip from a YouTube link"), mark where
the clip starts and ends, and it becomes a clip scene whose length is the clip's.
Nothing is downloaded or copied: YouTube's terms do not allow it. The storyboard
keeps the video's id, a name and the start (`tube` on a `framedClip` scene), and
YouTube's own player plays that part (`scenes/TubeLive.tsx`, loaded from
`youtube.com/iframe_api` only when a clip is on screen; the player is on
`youtube-nocookie.com`). It follows the film in the editor, including full screen.

- A downloaded file, a poster, a thumbnail and the publishing screen show a card
  with the name, the times and the link. The export and publish screens say so.
- `TubeLive` is only provided by the editor's player, so the exporter can never
  draw the real one.
- Never cover the player, hide it or play only its sound.
- YouTube sees what is watched and may show an advert first; the dialog says so.
- Owners can forbid playing elsewhere, and schools often block YouTube; both are
  said in words.

Tests: `studioTube.test.mjs`, and the `youtube` part of `scripts/studio-e2e.mjs`
(a stand-in answers for YouTube there, so try a real video by hand after a change).

## Remotion licence and usage ping

- Remotion is free for individuals, non-profits and companies of up to three people. Larger companies need a paid licence: https://www.remotion.dev/license. The owner has to decide which applies.
- Set `NEXT_PUBLIC_REMOTION_LICENSE_KEY` to `free-license` or to a company key. Without it exports work and the browser console shows a reminder.
- Every video export sends one usage ping to `www.remotion.pro` (site address, success, a random id). It holds no storyboard text or media, and Remotion offers no option to turn it off. The page tells people. If the ping is blocked, the export still works.
- Keep all `remotion` and `@remotion/*` packages on the same exact version.

## Bundling

`next.config.ts` points `mediabunny` (the MP4 library inside Remotion) at its single-file build. Without that, production builds run some of its modules twice and any export with sound fails, while the development server works. Always run the browser check against `npm run build && npm run start` before shipping.

## Checks

Tabletop: `node --test arcade-server/tests/studioTable.test.mjs`, `node scripts/studio-fit-check.mjs <dev>/studio table`, `node --no-warnings scripts/table-e2e.mjs <prod>/studio <outDir> [parts]` (brief, paste, edit, reopen, phone, no 3D, offline, and an MP4 in each look held against the editor).

- `node --test arcade-server/tests/studio*.test.mjs`: format, old episodes, script drafting, places, editing, captions, subtitles, cut-outs, theme contrast, fonts and licences, dive timing, photo scenes, the Coach, map detail.
- `node scripts/studio-fit-check.mjs <dev url>/studio [9:16,16:9,1:1]`: awkward words in every scene, font and shape; fails if any leave the frame. Needs the development server. About a minute.
- `node scripts/studio-e2e.mjs <url>/studio [outDir] [script,process,editing,files,tv,sound,author,opium,demo,cutouts,phone,limits,words,commands,offline,lands,mapping,battle,storage,older,tools,formats,timing,score,film,classroom]`: the whole editor by mouse and keyboard, and real exports. Wikimedia is mocked. Needs `ffmpeg` and `ffprobe`.
- `node scripts/studio-shot.mjs <url>/studio <outDir> all [storyboard.json] ['{"theme":"daylight"}']`: a still of every scene from the real exporter, or at given seconds instead of `all`. It stops if the storyboard is refused, so a typing mistake can never show you the sample instead.
