# Salin (`/salin`)

*Salin* means "translate" and also "pour from one container into another". It is a client-only app: a road through the Philippines, driven in a jeepney, from a first evening with a Filipino family to the day a Filipino says you are ready to speak. The look is Throw Lab's (`docs/ui-style/README.md`): `app/salin/salin.css` sits on top of `app/throwlab/throwlab.css` and changes the colours.

## The road
Ten legs (`LEGS` in `lib/salin/road.mjs`), every stop something to do, and a gate at the end of each lesson leg.
- **Legs 1 to 6 are lessons**: 60 days, 480 words, a story a day. The gate is a conversation of eight turns by ear with three hearts. Any gate may be tried early, so somebody who knows Tagalog can test out; they then say which words were new, and the rest come back the next day to be checked.
- **Legs 7 to 10 can't be taught, only done**: 7 sixty recordings of real people, 8 forty thousand words read (`Reader.tsx`), 9 fifty hours with people (time with a chatbot is logged but never moves this leg), 10 five tests that a Filipino signs on the learner's phone.
- **The promise is "ready to speak", never "fluent"** (the author's choice): you can start a conversation, keep it going and get out of trouble. The app does not decide it either; a Filipino signs the five tests. For background, the Foreign Service Institute's class time for Tagalog is given as 900 to 1,100 hours depending on the source, and this road is far shorter.
- Nothing punishes: no streaks to lose, no currency, nothing random. A passed gate puts something new on the jeepney (`prize`).
- The chatbot prompt (`talkPrompt`, `storyPrompt`) is copied by hand and holds only the words the learner knows. Words brought back as `salita = word` lines (`readList`) join the same memory as course words, under ids that start with `my:`.
- **The map**: `map.mjs` decides where everything stands (tested at five widths). `Road.tsx` puts real buttons there, with a flat drawing under them that is enough on its own. `board.js` draws the islands on a tall canvas that scrolls with the page, and draws only when something moves. `jeepney.js` is the jeepney and its prizes.

## Why it is built this way
- **Flashing words fast is not enough.** No study was found that tests it for foreign vocabulary, and speeded word drills made words quicker to recognise without improving reading comprehension (Fukkink, Hulstijn and Simis 2005). So each pour ends in recall, words return after longer gaps, and a built-in test (half poured, half cards) lets the learner find out. `verdict` says nothing before 20 answers a side.
- **Ears are trained with many voices** (high variability phonetic training: medium to large gains over 79 studies, Uchihara, Karas and Thomson 2025).
- **No score for pronunciation.** No free tool can judge a Tagalog accent, so `contour.mjs` draws the learner's loudness and tune over the speaker's and `notice` says only what the two curves show. Never add a percentage.
- **The percentage on the front is a count**: the share of words in the conversation (`CLIP`) that were answered correctly the last time they were asked.

## The parts
- `lib/salin/course.mjs`: 480 words (8 a day), 60 days of lines and stories (days 11 to 60 are written as plain text in `legs/`, read by `legs/read.mjs`), the gates, the conversation, the stress pairs. A test checks that no line uses a word before its day. `lib/salin/verbs.mjs`: the Verb Machine by rule, tested against a hand-written list. `engine.mjs`: memory (`GAPS`), the pour plan, questions, the meter; the day and the dice are always passed in. `contour.mjs`: the shape of a voice. `clips.mjs` and `wild.mjs` are lists of sound files.
- `components/salin/`: `Salin.tsx` (pages by `pushState`, saved as `salin:v1`), `Day.tsx` (Look back, Pour, Blackout, Ear, Mouth, Build, Rush), `Road`, `Gate`, `Talk`, `Reader`, `Ears` (leg 7 and Catch), `Last` (the five tests and the hours), `Ride`, `Clip`, `Machine`, `Words`, `Booth`, `Home` with `stage.js` (three.js objects), `sound.ts` (all playback and the microphone).
- Words never change faster than three times a second, even at "Quick".

## The voices
- Four invented voices made with **VoxCPM2** (OpenBMB, Apache 2.0) by `scripts/salin-voices.py`, outside the app; the files are in `public/salin/voice`. A second program, a Filipino speech recogniser (`sapinsapin/whisper-small-fsc`), listens to every clip and up to three takes are tried. That checks which word was said, **not** whether it sounds natural.
- **The voices ignore stress on single words** (measured). The pairs (BU-kas, bu-KAS) are therefore reshaped by the script: the stressed vowel is made longer, higher and louder. For the other words the written guide (`say`) follows dictionary stress and is more reliable than the clip.
- **No native speaker has checked the course, the stories, the gates or the voices yet.** The app says so. `#booth` lets one record over any of them; the recordings stay in IndexedDB on that device, travel as one `.salin` file, and always play first.
- From day 11 each word and line has one voice instead of two.
- `public/salin/wild`: 60 recordings of real people from **FLEURS** (Google, CC BY 4.0), trimmed and levelled; credited in the app.
- Not used on purpose: the MMS and Piper Filipino voices (non-commercial licences), and the Filipino Speech Corpus (its page says research use).

## Checks
`node --test arcade-server/tests/salin*.test.mjs` and `node scripts/salin-e2e.mjs <url> <outDir> [parts]` (day, memory, tools, booth, road, gate, stops, fit). Not checked: a real phone's speaker, microphone and silent switch, and how the voices sound to a Filipino.

## Adding to it
A new line may only use words taught by that day. After changing words, lines or verbs, run `scripts/salin-voices.py` (it only makes what is missing) and the tests. A new language would be another course file with the same shape and its own voices.
