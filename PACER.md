# Pacer (`/pacer`): a pacing reader for PDFs and EPUBs

A free reader that paces your reading at a speed you choose. **Local by default: reading and text extraction always happen in your browser, and without an account nothing leaves the device.** The extracted text and your place are kept on the device only (IndexedDB for books, localStorage `pacer:v1` for place, speed, settings and session history).

## Why pacing and not just auto-scroll
Plain auto-scroll is the weakest speed-reading method, and "read at 1,000 wpm" claims are oversold: understanding falls as speed rises, especially for hard text. What helps is a **pacer** that stops rereading and drifting, then finding the fastest speed that still keeps comprehension. So Pacer has three modes and a recall loop:
- **Focus** (RSVP): one word, or 2-3, at a time with a fixed red pivot letter (`splitOrp`), plus the current sentence in faint context underneath.
- **Pacer**: the real page with a moving highlight (best evidence). Click any word to jump there.
- **Scroll**: the page glides under a fixed reading line (eased, honours reduced motion).
- **Training**: optional warm-up ramp (+10 wpm per 100 words up to a limit) and **recall check-ins** (every 250/500/1000 words it pauses; "Missed it" takes ~12% off the speed and rewinds, three clean checks put ~6% back). Session summary (real wpm, recall %) and a progress chart on the library page.
- Timing is real time (requestAnimationFrame), 60-1200 wpm; "smart pauses" make long words, numbers, commas and sentence ends linger slightly. Space, arrows (speed, sentence), 1/2/3 (mode), [ ] (chapter), Esc.

## Files
- `lib/pacer/engine.mjs` pure: `tokenize`, `splitOrp`, `delayMs`, `chunkEnd`, sentence navigation, `rampWpm`, `adaptWpm`, `sessionStats`. `text.mjs`: plain text to paragraphs, and `pagesToParas` (PDF lines to paragraphs: drops running headers/footers and page numbers, rejoins hyphens and page-spanning sentences, finds headings). `epub.mjs`: `parseEpub` (spine order, nav/NCX titles, DRM refusal). Tests: `arcade-server/tests/pacer.test.mjs` (run by `npm run arcade:test`).
- `lib/pacer/extract.ts` (pdf.js is imported only when a PDF is opened; chapters from the PDF outline or page blocks; chapters are split at about 4000 words so the page view stays light), `store.ts`, `sample.ts`.
- `components/pacer/`: `Pacer.tsx` (library), `Reader.tsx` (modes, clock, check-ins), `ReaderSettings.tsx`, `pacer.css` (four themes via CSS variables).
- Browser check: `node scripts/pacer-e2e.mjs` builds a REAL PDF (Chromium prints it with a running header and page numbers), an EPUB, a DRM EPUB and an image-only PDF, opens them through the file input, and checks extraction, the modes, real-time pacing, speed keys, check-ins, resume and fit at six sizes.

## Limits (honest)
- Scanned PDFs (pictures of pages) have no text; Pacer says so instead of guessing (no OCR). DRM-protected EPUBs are refused. PDF layout recovery is heuristic: columns, tables and footnotes can interleave, so a two-column paper will read worse than a novel.
- Recall check-ins are self-reported (no question generation); generated questions would need an AI call and are not built.
- Very high speeds in Focus mode flash words quickly; the help text warns about it.

## Account sync (optional)

Sign in with a Margins account (same login on every device) and Pacer saves each book you open to your account so you can pick it up on a phone or iPad.

- Only the **extracted text** (chapters + title) is stored, gzipped, in Postgres (`pacer_books`, `pacer_state`; `lib/pacerDb.ts`). The original PDF/EPUB is never uploaded. Needs `DATABASE_URL`; without it the API reports `sync:false` and Pacer stays local-only.
- Honest privacy note: stored text is readable by the site operator with database access. Only save files you have the right to read. Remove a book from the account with "Delete from my account too"; sign out can also clear the device.
- Quotas: 60 books, 200 MB total, 25 MB per book; 40 uploads/hour. Server re-validates and rebuilds uploaded JSON (`lib/pacer/validate.mjs`).
- Conflicts: reading position/speed newest-timestamp-wins (a stale tab cannot move you back); settings newest-wins; session history is merged. Writes require a same-origin request.
- Routes: `/api/pacer/{library,books/[id],progress,state}`. Client: `lib/pacer/cloud.ts`, merge in `Pacer.tsx` `refreshCloud`.
- Check: `node scripts/pacer-sync-e2e.mjs` against a server with a real database (use `next dev`; production builds force SSL for pg). Phone and iPad contexts, newest-wins, ownership, cross-origin refusal.
- Not done: offline service worker / installable PWA, scanned or DRM books.

## Find your spot

The magnifier button (or `/` / `F`) opens a search box. Type a word or a few consecutive words (the last word can be partial); results show the surrounding sentence, chapter and percent through the book, with the first match after your current position marked. Tap one, or press Enter, to jump there. Engine: `findMatches` in `lib/pacer/engine.mjs` (tested).

## Read aloud and background music

Both live behind the ♪ button (Sound panel) and are stored per device in localStorage (`pacer:audio:v1`), never synced, never sent to the site.

- **Read aloud** uses the browser's built-in speech voices (`lib/pacer/voice.mjs`). `pickVoices` ranks them (Natural / Neural / Enhanced / Premium / Siri first, robotic novelty voices last) and the Sound panel lets you choose and hear one. The voice is the clock: one sentence (or clause, when long) per utterance, and the highlight follows the voice's word-boundary events. Where a voice sends none, a timer estimates progress inside each segment and the end of the segment re-syncs it, with a watchdog if the voice never reports the end. Your wpm becomes a voice rate (`rateFor`, about 170 wpm at 1.0x, capped near 500 wpm). Pause cancels speech and resume restarts from the current word. Recall check-ins, ramping, sentence skip, find and chapter jumps all work with the voice. Honest limit: it is only as natural as the voices on the device. There is no paid cloud TTS, on purpose (cost per child, and sending book text to a third party).
- **Music** takes YouTube video or playlist links (`lib/pacer/youtube.mjs`, only youtube.com / youtu.be / music.youtube.com / youtube-nocookie.com are accepted) and plays them in YouTube's official IFrame player via the privacy-enhanced host `youtube-nocookie.com` (`MusicDock.tsx`). The YouTube script is loaded only after you press play on music. YouTube's rules require the player to stay visible (at least 200 x 200), so it is a small dock you can move between corners; it cannot be hidden or run audio-only. Music can start and pause with reading, with its own volume. Some videos block embedding (the dock says so and skips). On iPhone/iPad the first play may need a tap in the player and iOS stops it when the screen locks.
- Checks: voice/link tests in `pacer.test.mjs`; `node scripts/pacer-sound-e2e.mjs` installs a FAKE speech engine and a FAKE YouTube API (headless Chromium has no voices and the sandbox cannot reach YouTube) and checks the integration at three sizes. Real voices and real YouTube playback have not been verified in this environment.

### HD voice (Piper, in the browser)

An opt-in alternative to the device voices, chosen in the Sound panel. It runs the open-source Piper voice models on the device with WebAssembly (`@mintplex-labs/piper-tts-web` + `onnxruntime-web`, loaded only when the HD voice is turned on). Reading text never leaves the device.

- **Size, honestly:** every English Piper voice is about 63 MB, and "low" quality is the same size as "medium", so only medium voices are offered. Piper is lighter on processing than neural models like Kokoro (about 90 MB and heavier), not on download. The download only starts when the person taps Download.
- **Where files come from:** only the voice file comes from huggingface.co. The onnx runtime and phonemizer (about 40 MB of WebAssembly) are served by this site from `/pacer-hd`, copied out of node_modules by `scripts/copy-hd-assets.mjs` (runs as `predev`/`prebuild`; output is gitignored). Pacer does its own download and cache write (`hdVoice.ts`: awaited, size-checked, written from a worker with a sync access handle so it also works on Safari, which cannot use `createWritable`), because the library's own `download()` does not wait for its cache write and fails silently on such browsers. The library then finds the cached files and does not fetch again.
- **How it works:** `lib/pacer/neural.mjs` (same interface as `voice.mjs`): one sentence per clip, the next sentence synthesized while the current plays, words placed across a clip by length (no word events exist for a clip) and re-synced at each clip end, speed via `playbackRate` (`hdRate`, about 165 wpm at 1.0x, up to about 360 wpm). One audio element is unlocked inside the Play tap (`prime`) so iOS lets it play later. `components/pacer/hdVoice.ts` is the loader; `next.config.ts` aliases `fs`/`path`/`crypto` to an empty module for the browser because Piper's emscripten glue mentions them.
- **Fallbacks:** if the HD voice is not downloaded, still loading, or fails, Pacer uses the device voice.
- **Licences:** Piper itself is MIT; each voice has its own model card/licence on Hugging Face, which has not been checked from this environment. Check the card for any voice you keep in `HD_VOICES` before relying on it.
- **Verified vs not:** unit tests (`neural.mjs`) and `pacer-sound-e2e.mjs` with a FAKE synthesizer that returns real silent WAV clips (dev-only `__pacerHdFake` hook, disabled in production builds). The real model download, real synthesis speed, real sound quality, and iPad behaviour have NOT been verified: this environment cannot reach huggingface.co. The cache writer is verified in Chromium only (byte-for-byte round trip); Safari support for worker sync access handles is documented but not tested here.

## Rain

A synthesized rain sound (`lib/pacer/rain.mjs` pure noise maths, `components/pacer/Rain.ts` the Web Audio graph): two layers of filtered pink noise plus random little drops, three strengths (Light, Steady, Heavy), its own volume. Nothing to download, works offline. It plays while you read and fades when you pause (switch "Play only while I read" off to keep it running). It is started inside the Play tap so iOS allows it, and the audio context is suspended after a fade-out so it does not use the CPU. Checked by unit tests and `pacer-sound-e2e.mjs` (an AudioContext is created, runs while reading, suspends on pause); how it actually sounds has not been listened to by the author.

### Why the HD voice is Piper and not Kokoro

Kokoro (a more audiobook-like model) was tried and removed: on the target device it was far too slow to keep ahead of reading. Piper is lighter on processing, though its voices are flatter. The voice list is led by male voices; Piper's voices are separate ~63 MB downloads, so each is tried one at a time. Heavier "high" Piper voices exist but were left out for the same speed reason. Making a voice deeper without slowing it down would need a pitch-shifting step, which has not been built.

## Pacer Walk (interval walking while your book reads aloud)

`/pacer/walk`, or the "Walk while you read" card in the Pacer library. The Japanese interval method: alternate easy and brisk walking in equal blocks (default 3 + 3 minutes x 5 rounds = 30 minutes; blocks 1 to 5 minutes, 1 to 8 rounds, at most an hour; start easy or brisk). Evidence is described honestly in the screen (Shinshu University, Nemoto et al. 2007: better fitness and blood pressure than steady walking); weight loss claims are kept modest.

- **Engine** `lib/pacer/walk.mjs` (pure, tested in `walk.test.mjs`): plan/phases, `phaseAt`, the cue track, calories, step-entry sanity checks, data cleaning. Shared fitness maths (MET table, stride from height, weight trend, dates) comes from `lib/stride/engine.mjs`. That module also contains a GPS distance tracker and an accelerometer step counter (tested, from an earlier "track my jog" idea) that nothing uses yet.
- **Cues survive a locked screen:** the whole session's tones are rendered as ONE 8-bit WAV (about 14 MB for 30 minutes) and played through an `<audio>` element, whose clock is the session clock (`lib/pacer/walkSession.ts`). Three rising bright tones = go brisk, two falling soft tones = ease off, ticks for the last three seconds, a chime at the end, a 5 second get-ready lead-in. Pause/skip/end are audio seeks. Media Session gives lock-screen play/pause/next and the title (FAST/SLOW) while the page's JavaScript is alive; vibration at each switch where supported.
- **With a book:** one shared session; the reader (`Reader.tsx`) follows it: reading starts when the lead-in ends, pauses and resumes with the walk (the reader's own play button pauses the walk), a compact banner (`walk/WalkBar.tsx`) sits above the text, and a pocket lock (hold two seconds to unlock) stops accidental taps. Starting the walk turns Read aloud on and unlocks the shared narration audio element inside the tap (`lib/pacer/audioShared.ts`) so iPhone/iPad allow the voice to start after the book loads. The HD voice uses that same element.
- **Calories:** height and weight in, the steps Apple Health shows before and after the walk typed in (a website cannot read Health), cadence gives speed, speed gives effort (`walkCalories`: brisk steps assumed 30% faster than easy ones); without steps it assumes typical easy and brisk speeds. Always labelled an estimate. Step entries are sanity checked with plain-language messages.
- **History and weight:** week progress toward four days, per-walk list, weight log with an exponential trend, weekly rate, goal date, and a gentle note when the drop is fast. Data is local (`walk:v1`), with a JSON backup and restore. It is not synced to accounts.
- **Unfinished walks** are saved every 5 seconds (`walk:active`) and can be resumed at the same point in the track after the page is closed or killed.
- **Honest limits:** the device voice (speechSynthesis) generally stops when the screen locks, and the browser may stop the HD voice's page too, so "keep screen on" is the safe default; the cue tones should keep sounding. Two audio sources at once (cue track plus HD voice) is best-effort on iOS. None of this has been tried on a real phone: tests run in headless Chromium with a fake speech engine and the real cue audio element, using a dev-only 4 second block override (`window.__walkTestPlan`).
- Checks: `node scripts/pacer-walk-e2e.mjs` (needs `next dev`; run it after the dev server has finished recompiling, because right after a file edit the first run can stall).

### Sync: books added before sign-in, and visible failures

- Uploading used to happen only at the moment a book was opened while signed in, so books added before signing in (or before the account check finished) stayed on that device forever, and a failed upload showed only a brief note on the library page. Now `syncPending` (in `Pacer.tsx`) uploads every device-only book whenever you are signed in and "Save new books to my account" is on, one at a time, and `syncUp` checks the server's library afterwards to confirm it really holds the book (same id and word count).
- A failure is stored on the book (`LibItem.syncErr`) and shown in the book list with a Retry button, plus a summary line with "Sync now"; failed books are not retried in a loop. "Sync details" asks the server who this device is signed in as and how many books the account holds versus this device.
- Downloads (`GET /api/pacer/books/[id]`) return plain JSON now (the server unzips what it stored) instead of pre-compressed bytes with a `Content-Encoding` header, which some hosts mishandle. Upload error messages name the cause (host size limit 413, signed out 401, rate limit, server error).
- Checked by the "F" scenario in `scripts/pacer-sync-e2e.mjs`: a book added signed-out uploads by itself after sign-in, a blocked upload shows its reason and can be retried, a second device lists both books and opens the real text.
- Limits: the books are read from the device that has them, so a book added on a phone only reaches the account when Pacer is opened on that phone, signed in, after this version is deployed. Production needs `DATABASE_URL`. Hosts with small request limits (about 4.5 MB on Vercel) can refuse the upload of very large books.

### Voice audition (`/pacer/voices`, private, not linked from the site)
A page for choosing the next HD voice by ear, on the actual device. It plays the same slow passage in candidate voices (Piper baseline, Kokoro, Supertonic, Kitten) and measures what decides whether a voice can drive Pacer: load time, time to first sound, total waiting between sentences (synthesis runs one sentence ahead of playback, like Pacer), and speech made per second of work, with a "Keeps up / Too slow" verdict. You rate each voice 1 to 5 for "calm and low" and press **Copy my results**.
- The Kokoro, Supertonic and Kitten libraries are loaded from a CDN at run time (`jsdelivr` for `kokoro-js` and `@huggingface/transformers`, `esm.sh` for `kitten-tts-js`), so nothing changes the site's own bundle; the model files come from huggingface.co. Piper uses the existing loader (`hdVoice.ts`). Nothing you type is sent anywhere.
- Honest status: written from the libraries' published APIs, but **not run against the real models** (this build environment cannot reach huggingface.co or the CDNs). Voice names for Supertonic (M1 to M3, F1) and Kitten (Bruno, Hugo, Leo, Luna) come from third-party pages; a missing voice shows an error on its card. Supertonic first tries the smaller `q8` files and falls back to the default files.
- Once a winner is chosen, it still has to be wired into the real reader (a new engine next to `neural.mjs`'s synthesizer interface). Check the model's licence first (Supertonic is OpenRAIL-M with use restrictions; Kitten's weights licence was unclear; Kokoro is Apache 2.0).

### HD voice is now Supertonic (two voices)
The HD option in the Sound panel now offers two voices, **Supertonic M3 (low male)** and **Supertonic F1 (female)**, replacing the Piper list (the Piper code stays in `hdVoice.ts`, unused, for the cache-writer test and as a fallback path). Chosen from the audition page results.
- **How it loads:** `hdVoice.ts` imports `@huggingface/transformers@4.3.2` from jsDelivr at run time (nothing added to the site bundle) and runs the `onnx-community/Supertonic-TTS-ONNX` text-to-speech pipeline on the device with WebAssembly. It tries the smaller `q8` files first and falls back to the default files. The browser's own cache keeps the model (one download of roughly 100 to 400 MB, shared by both voices); each voice's small style file is cached in the `pacer-supertonic` cache. "Remove voice" clears both caches and the "ready" flag (`pacer:supertonic:ready`).
- **Same interface as before:** `isStored / download / prepare / synthesize / removeVoice`, so `neural.mjs` (sentence at a time, next sentence made while the current plays) and the Reader are unchanged. Old saved Piper choices fall back to M3. If the HD voice cannot load, Pacer uses the device voice as before.
- **Honest status:** written from the library's published API and the audition page, but **not run against the real model** (this environment cannot reach huggingface.co or the CDN). Speed on an iPad, the real download size, whether the `q8` files exist, and how the voices sound are all unverified. `HD_BASE_WPM` (about 165) and `STEPS` (5 quality steps) in `hdVoice.ts` may need tuning once timed on a device. Licence: Supertonic weights are OpenRAIL-M (use restrictions); check them before wider use.

### HD voice smoothness (buffering)
`neural.mjs` now works further ahead so a model that is only a little faster than speech does not stutter at sentence boundaries. It waits for a **head start** before the first clip (the first three sentences ready, or `HD_PREBUFFER_MS` = 15 seconds, whichever comes first, while the panel shows "Getting it ready"), then keeps **four more sentences** being synthesized, one at a time and in order, while the current one plays (`HD_LOOKAHEAD`). All three numbers are options of `createNeuralNarrator` and exported at the top of `neural.mjs`; raise `HD_PREBUFFER` or `HD_LOOKAHEAD` for more cushion (more waiting at the start, more memory), lower `STEPS` in `hdVoice.ts` for faster but rougher speech. Honest limit: this helps with uneven timing, but if the model is slower than the reading speed overall (high wpm on a slow device), the buffer drains eventually; the fix then is a lower wpm. Covered by a unit test with a controllable fake synthesizer; real-device smoothness is unverified.

## Public library

- A shelf on the Pacer home page that anyone can read without an account. Teachers share a book they opened on their device: pick it, choose a reason (public domain, open licence, own work, permission), give a source, tick the attestation. Stored as extracted text in `pacer_public` with licence, source and who added it.
- **Not for recent commercial books.** A novel from a shop or a pirate site cannot be shared here; that is public distribution of copyrighted work.
- Anyone can press Report: the book vanishes from the public shelf at once and teachers see it marked, with Restore / Remove. Any teacher can remove a book.
- Honest limit: teacher accounts can be created freely on this site, so set `PACER_PUBLIC_ADMIN_EMAILS` (comma list) to restrict who may add or remove.
- Public books open into the reader like any file and are flagged `pub` so they are never copied into a private account.
- Checked by `node scripts/pacer-public-e2e.mjs` (needs `DATABASE_URL` and a dev server): permissions, validation, report/restore, anonymous reading, the teacher share flow at phone size.

## PDF cleanup notes

- Page numbers and running author/title lines are removed by position and repetition (top/bottom 10% of the page, repeated on 40% of pages, digits ignored). Drop caps are glued to their word (A/I checked against a word list), no longer cause false headings, and indented dialogue lines are separate paragraphs. Regression tests in `pacer.test.mjs` (from a real 414-page novel).
- Not handled: chapter titles drawn as images (no text to read), front-matter pages (copyright, contents) are still included.
