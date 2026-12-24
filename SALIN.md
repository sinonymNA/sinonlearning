# Salin (`/salin`)

*Salin* means "translate" and also "pour from one container into another". It is a client-only app that teaches enough Tagalog in ten days for one evening with a Filipino family. The look is Throw Lab's (`docs/ui-style/README.md`): `app/salin/salin.css` sits on top of `app/throwlab/throwlab.css` and changes the colours.

## Why it is built this way
- **Flashing words fast is not enough.** No study was found that tests it for foreign vocabulary, and speeded word drills made words quicker to recognise without improving reading comprehension (Fukkink, Hulstijn and Simis 2005). So each pour ends in recall, words return after longer gaps, and a built-in test (half poured, half cards) lets the learner find out. `verdict` says nothing before 20 answers a side.
- **Ears are trained with many voices** (high variability phonetic training: medium to large gains over 79 studies, Uchihara, Karas and Thomson 2025).
- **No score for pronunciation.** No free tool can judge a Tagalog accent, so `contour.mjs` draws the learner's loudness and tune over the speaker's and `notice` says only what the two curves show. Never add a percentage.
- **The percentage on the front is a count**: the share of words in the conversation (`CLIP`) that were answered correctly the last time they were asked.

## The parts
- `lib/salin/course.mjs`: 80 words (8 a day), 10 days of lines and stories, the conversation, the stress pairs. A test checks that no line uses a word before its day. `lib/salin/verbs.mjs`: the Verb Machine by rule, tested against a hand-written list. `engine.mjs`: memory (`GAPS`), the pour plan, questions, the meter; the day and the dice are always passed in. `contour.mjs`: the shape of a voice. `clips.mjs` and `wild.mjs` are lists of sound files.
- `components/salin/`: `Salin.tsx` (pages by `pushState`, saved as `salin:v1`), `Day.tsx` (Look back, Pour, Blackout, Ear, Mouth, Build, Rush), `Clip`, `Machine`, `Wild`, `Words`, `Booth`, `Home` with `stage.js` (three.js objects), `sound.ts` (all playback and the microphone).
- Words never change faster than three times a second, even at "Quick".

## The voices
- Four invented voices made with **VoxCPM2** (OpenBMB, Apache 2.0) by `scripts/salin-voices.py`, outside the app; the files are in `public/salin/voice`. A second program, a Filipino speech recogniser (`sapinsapin/whisper-small-fsc`), listens to every clip and up to three takes are tried. That checks which word was said, **not** whether it sounds natural.
- **The voices ignore stress on single words** (measured). The pairs (BU-kas, bu-KAS) are therefore reshaped by the script: the stressed vowel is made longer, higher and louder. For the other words the written guide (`say`) follows dictionary stress and is more reliable than the clip.
- **No native speaker has checked the course or the voices yet.** The app says so. `#booth` lets one record over any of them; the recordings stay in IndexedDB on that device, travel as one `.salin` file, and always play first.
- `public/salin/wild`: 17 recordings of real people from **FLEURS** (Google, CC BY 4.0), trimmed and levelled; credited in the app.
- Not used on purpose: the MMS and Piper Filipino voices (non-commercial licences), and the Filipino Speech Corpus (its page says research use).

## Checks
`node --test arcade-server/tests/salin.test.mjs` and `node scripts/salin-e2e.mjs <url> <outDir> [parts]` (day, memory, tools, booth, fit). Not checked: a real phone's speaker, microphone and silent switch, and how the voices sound to a Filipino.

## Adding to it
A new line may only use words taught by that day. After changing words, lines or verbs, run `scripts/salin-voices.py` (it only makes what is missing) and the tests. A new language would be another course file with the same shape and its own voices.
