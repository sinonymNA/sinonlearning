# Marginalia (`/marginalia`)

A study for writing essays: a question becomes an essay, essays become a book. The look is the author's own choice (cream paper, walnut, forest green, brass, a serif) and stands in place of the white house look.

## Where things are
- `lib/marginalia/model.ts`: every kind of item (essay, source, idea, book, day, version, profile), words, streaks, greetings, encouragement, milestones, `cleanItem` (anything read back goes through it), `mergeItem` (two devices). Pure.
- `cite.ts`: Chicago notes and bibliography, reading a page's own facts. `editor.ts`: the eight questions, the prompt, the checks that need no AI, `sift`. `export.ts`: Word, EPUB, text; `components/marginalia/pdf.tsx`: the PDF. All pure except the PDF.
- `store.ts`: IndexedDB through `keep`, autosave, words and minutes, versions, files, the account copy. `write`/`edit` are the only ways to change something.
- `lib/marginaliaDb.ts` and `app/api/marginalia/`: `sync` (one row per item, saved only over the copy the device has met), `source` (link, DOI, ISBN), `editor` (AI). `lib/marginaliaFetch.ts` fetches only the public web and connects to the very address it checked.
- `components/marginalia/`: `Page.tsx` is the ProseMirror page. Note numbers are CSS counters, so they are always in order.

## Rules
- **Nothing here writes prose.** There is no Generate button; the AI's answer has places only for a quotation from the essay and a remark, and `sift` drops a remark that offers a sentence. Human Authorship Mode (`profile.human`) turns the AI off completely.
- **Nothing written is ever lost.** When two devices change the same part, the older one is kept as an earlier version.
- **No guilt.** Never mention a missed day, a broken streak or a zero. Each encouragement is said once (`profile.seen`).
- Pasted words don't count as written. Minutes count only while keys are moving.
- PDFs and recordings stay on the device; words travel only when the writer turns the account copy on. An essay goes to the AI only when a button is pressed, by teacher accounts, 40 a day each and 300 for the site.
- Word footnotes are numbered straight through a book: restarting them by chapter shows as 0 outside Word.
- Colours only through the variables in `marginalia.css`; the pictures always carry light words. The desk stays still while somebody writes.
- Never put anybody's essays, names or sources in this public repository.

- **Fix dictation** (`dictation.ts`, `api/marginalia/dictation`): only misheard words, marks and grammar may change. The writer presses it; only the paragraphs that came in since last time are sent (with the question and up to 900 characters before them). `fair` refuses an answer that adds, cuts or touches a note, and the fixed rules (`tidy`) take its place; Human Authorship Mode and signed-out writers get only those rules. Every change is marked, listed and can go back; a version is kept first. 150 a day each, 600 for the site.
- The bar carries the section's progress. On touch screens the desk is a fixed box sized to `visualViewport` and only `.mg-sheet` scrolls, so an iPhone keyboard can't shove the page past its end.

## Checks
- `node --test arcade-server/tests/marginalia.test.mjs`
- `node scripts/marginalia-e2e.mjs <url> <outDir> [write,looks,rooms,editor,dictation,account]` against `MARGINALIA_FETCH_LOCAL=1 DATABASE_URL=... npx next dev` (the local flag is ignored in production).
- The AI editor needs `ANTHROPIC_API_KEY`. It has been checked against a stand-in server, not the real model.
