# Out Loud (`/outloud`)

Writing a book by talking. It reads the author's last lines, asks one question, listens, and asks the next one when the author goes quiet. What was said becomes a rough scene, and the author puts it in the book.

## Rules

- **It never writes for the author.** Questions only. Tidying is fixed rules (`tidy.mjs`: ums, stutters, "scratch that", "new paragraph", names). A chatbot may only ask questions, or put in punctuation; its answer is checked word by word (`compare`) and the author sees what was added or lost before anything is used.
- **Recordings never leave the device.** Speech becomes words in the browser (Whisper base.en through transformers.js, both Apache 2.0). The model (about 80 MB) is fetched once from huggingface.co. No cloud speech, no cloud voice.
- **Nobody's book goes in this repository**, nor names or lines from one. Tests use made-up text.
- A walk must never lose what was said: sound is stored in pieces while talking, and is written down later if the page was closed.
- The walk is used while walking: one question, one ring that only moves with the voice, big buttons, no scrolling. No streaks, no guilt.
- Pages change with `history.pushState` (`nav.tsx`), never `location.hash`.

## Where things are

| File | What |
| --- | --- |
| `lib/outloud/ask.mjs` | the questions, and `planWalk` / `nextAsk` |
| `lib/outloud/ear.mjs` | loudness, pauses, when an answer is over, where to cut a recording, dropping made-up words |
| `lib/outloud/tidy.mjs` | the tidy rules and `compare` |
| `lib/outloud/book.mjs` | the book: cleaning, splitting pasted text, names, merging two copies, Word in and out |
| `lib/outloud/chat.mjs` | the two prompts and the reading of their answers |
| `lib/outloud/store.ts` | state, IndexedDB, account copy |
| `lib/outloud/walk.ts` | the walk (microphone, voice, order of things) |
| `lib/outloud/hear.ts`, `public/outloud-ear.js` | speech to words in a worker, one answer at a time |
| `components/outloud/` | the screens; `objects.js` draws the front door's things for `components/apworld/stage.js` |
| `app/api/outloud/`, `lib/outloudDb.ts` | the optional account copy (Postgres, table `outloud_books`): words only, owner only, versioned; a clash is merged on the device and a chapter changed twice is kept twice |

`public/studio-voice/transformers.js` is copied at build time by `scripts/copy-hd-assets.mjs`.

## Checks

- `node --test arcade-server/tests/outloud.test.mjs`
- `node scripts/outloud-e2e.mjs <url> <outDir> <mic.wav> [modelDir] [door,write,walk,account]`: a whole walk with a recording as the microphone. The `walk` part expects the recording to say "need to buy nearly as much from Britain" (two takes from `public/studio/china/voice`: `bowl.mp3`, 8 seconds of silence, `scale.mp3`, 40 seconds of silence). `account` needs `DATABASE_URL`.

Not yet tried: a real iPhone, a real voice outdoors, wind.
