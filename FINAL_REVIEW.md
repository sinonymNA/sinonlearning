# Economics & Personal Finance Final Exam Review

A diagnostic and personal review for the district "2026-2027 District Assessment, 1st Semester Final, Economics and Personal Finance" blueprint (7 domains, 38 standards, 78 exam points).

## What students do
1. Go to **`/final-review`** (one shared route, no login). They type a name or ID (and optionally a period). Per-class links `/final-review/<slug>` made from a Margins class still work too.
2. Take the 50-question diagnostic, one question at a time, with flag / "I guessed" markers, a navigator, a submission review and autosave.
3. Immediately get: score, domain and skill results, **three priority lessons**, more recommended lessons, the full 38-lesson library by course unit, a **four-digit code**, Copy Code, a printable plan and optional quick checks.
4. Study: each lesson is three short steps: **The idea** (the idea in plain words, a short story told in 3-5 numbered beats, a picture that shows the same story with a "What to notice" note, and one standalone "Remember" line; all written in `reteach.mjs`), **Watch me do one** (a three-step way to think it through, then a worked example), **Your turn** (two guided questions with hints, then two fresh questions on their own; "I want more questions" shows the rest). Key words, the longer explanation, the common mix-up, the "You can..." list and the mixed check are tucked under "Need more detail?". Optional AI tutor and "Ask my teacher" stay.
5. Return on any device with the code **and the same name** they typed at the start.

## Content (`lib/finalreview/`)
- `taxonomy.mjs`: blueprint as data: domains, 7 course units, 17 review groups, 38 standards, 111 component skills, 38 lessons, prerequisites.
- `bank-*.mjs` + `bank.mjs`: 488 original items (mc / select-all / match / numeric). Roles: `diag` (50; 14/29/7 items at DOK 1/2/3 = 28/58/14%, allocation 8/6/8/5/8/6/9), `follow`, `indep`, `guided`, `mixed`. Every skill has a diagnostic or first-evidence item and at least two independent items; every lesson at least two guided items; every group at least three mixed items. Numeric keys are computed in code and re-derived in tests. `coverageMatrix()` lists standard -> skill -> item counts -> lesson.
- `lessons-*.mjs`: lesson text. Georgia figures are simplified and labelled not to scale; Georgia numbers are made-up practice data.
- `engine.mjs`: grading (partial credit for select-all and match), diagnostic scoring, deterministic plan, skill/lesson statuses.
- `code.mjs`: code allocation and throttle rules. `tutor.mjs`: tutor policy, prompt, reply checks.

### Plan rules (`PLAN` in `engine.mjs`)
Per skill need: missed or skipped 3, partial 2, correct-but-unsure 1.5, not tested 0.8, one confident correct answer 0.2 (limited evidence, never mastery). Lesson score = sum of need x exam weight x repeat multiplier (x1.5 for two or more missed skills in the lesson, x1.3 for two or more misses in the group). Weak prerequisites of missed lessons get a boost and are ordered first. Top three always shown; "recommended" needs need >= 2.0 and at least 1.5 from real gaps (not just untested skills). A correct answer marked unsure triggers an optional quick check. All-correct or blank diagnostics still get a usable plan and an honest note.

### Progress statuses (kept apart from the diagnostic score)
Recommended, In progress, Needs more practice, Demonstrated with support, Demonstrated independently. Independent = two different fresh questions answered correctly, confidently, first try, no hints, latest one correct. Guided success or one independent success = with support. A missed recent independent item = needs more practice. A lesson shows its weakest tracked skill.

## Backend
Postgres tables (created idempotently by `ensureFinalReviewSchema()`): `fr_links` (per class, slug, enabled, AI flag, archive and delete dates), `fr_attempts` (answers JSONB with per-answer timestamps, rev, result, plan, code CHAR(4)), unique partial index `(link_id, code) WHERE code IS NOT NULL AND NOT archived`, `fr_sessions` (hashed tokens), `fr_events` (practice evidence, unique per request key; one scored try per fresh item), `fr_progress`, `fr_help`, `fr_tutor`, `fr_throttle`.

Routes: `POST /api/final-review/<slug>` (actions: start, form, save, early_code, submit, review, diag_item, lesson, hint, practice, mixed, followups, help, resume, sign_out, tutor) and `POST /api/final-review/teacher` (classes, links, create, update, report, reset_code, archive_attempt, label, resolve_help). Teacher actions check `getClassById(...).teacher_id`.

### Return codes and security
- Codes are 4 digits with leading zeros, random, unique per class link among active attempts, reserved atomically; 25 random tries, then a sweep over free codes; full space gives an explicit message (the plan is still delivered). The internal id is a separate UUID.
- Lookup is throttled per source (hashed IP + link; 5 misses = 15 min lock, second lock = 1 hour) and per link (120 misses per window), counted atomically before checking so parallel guessing cannot dodge it. Every failure returns the same generic text.
- A code opens only its own class link. Codes never appear in URLs or server logs. After entry a random session token (httpOnly cookie, stored hashed) is used. An attempt taken while signed in to a Margins class account is linked to it and opens only for that signed-in account, not by code.
- Honest limit: 10,000 codes is weak by itself, so the plan contains no personal data. A lost code on an anonymous attempt may be unrecoverable; teachers can reset a code only for an attempt they can identify (a label or a linked account).
- Access ends at the link's archive date; attempts are deleted after its deletion date (default archive + 30 days; purge runs opportunistically).
- Retries are safe: autosave merges per question by timestamp, submit is idempotent, practice requests carry a key.

## AI tutor (optional)
Teacher turns it on per link; needs `ANTHROPIC_API_KEY`. The app chooses the stage (reflect, hint, worked example, explain) and what may be revealed; the model only writes words. Student text is quoted as untrusted; no names or account data are sent. Replies must pass `checkTutorReply` (no answer leakage, no shame/ability labels/secrecy promises, no contact details, one question). If AI is off, slow or rejected, the student gets the prewritten hint. The whole review works without AI.

## Configuration
- `DATABASE_URL` (required; tables are created on first use).
- `ANTHROPIC_API_KEY` (optional, tutor only). `FINAL_REVIEW_SECRET` (optional; salt for hashing request sources, defaults to a value derived from `DATABASE_URL`).
- Runs on the Node runtime; no extra services. Deployment must keep `x-forwarded-for` accurate for the throttle.

## Verification
`npm run arcade:test` (content, grading, plan, codes, tutor guards), `node scripts/final-review-api.mjs --url http://localhost:3210` (HTTP + Postgres: scoring cases, autosave merge, double submit, code collisions with 40 parallel submits, exhaustion at 9,999 used, throttling incl. parallel, cross-class, reset, idempotent practice, no-AI tutor, teacher ownership), `node scripts/final-review-e2e.mjs` (Chromium: full diagnostic, refresh, submit, plan, lesson practice, return from a fresh phone-sized browser, no horizontal overflow, teacher page).

## Not verified here
Real Claude tutor replies (no key in the build environment), real Chromebook / iPad / phone hardware (Chromium emulation only), screen-reader testing (semantic markup, labels and text alternatives are in place, but no assistive tech was run), load beyond tens of simultaneous students, and an academic review of the questions by a content expert. Review the bank against the district's own items before relying on it as exam prediction.

## Open route and teacher code mode
- `/final-review` is the open route: it uses a built-in link (`slug = econfinal`, no class, created on first use, open for a year, data deleted 30 days after).
- Students need no account. A name or ID is required (2-24 letters/numbers) and a period is optional. Returning needs the code AND the same name (case, spacing and punctuation ignored), because on one shared route a bare four-digit code could be guessed across the whole school (about 6% of codes are in use with 600 students).
- `/final-review/teacher` is teacher mode: type the teacher code **AZALEA** (any capitalization). It is deliberately a plain word, not a secret; set `FINAL_REVIEW_TEACHER_CODE` to override it. It shows every student on the open route with name, period, score, progress and support flags, class needs by skill, code reset, labels, archive, and link settings. Sessions last 12 hours (hashed token, httpOnly cookie). Wrong codes are throttled (5 per source, 40 overall per window). The teacher code cannot read class links, and a Margins teacher account cannot read the open route.
- Trade-offs: anyone who learns the word AZALEA can see every student's name, score and progress on the open route, so treat it as a classroom convenience, not security: change it with the env var if students find out (existing teacher sessions expire within 12 hours). Student names are stored in the database and are shown to the teacher; they are never sent to the AI tutor. Do not let students use full legal names if your policy forbids it.

## Demo class
Teacher mode (`/final-review/teacher`, teacher code) has a **Load a demo class** button. It creates a separate link (`/final-review/econdemo`) with 25 made-up students (3 periods, varied scores, most with some practice, 3 mid-diagnostic, 2 asking for help) so the reports, the skills table and the support flags can be explored. The student side of the demo: open `/final-review/econdemo`, type the name **Demo Student** and the code **0427**. "Reload demo class" resets it; "Remove demo" deletes it. It never touches real students (own link, expires in 30 days). Built by `lib/finalReviewDemo.ts`; covered by `scripts/final-review-api.mjs` and `scripts/final-review-e2e.mjs`.

## Reteaching content (`lib/finalreview/reteach.mjs`)
The opening of every lesson is written for a student who just missed the question, not for a teacher: `big` (plain-language idea), `story` (title + 3-5 short beats), optional `fig` (replaces the lesson figure so the story and picture always match; `null` hides it), `notice` (what to look at in the picture) and `remember` (a sentence that makes sense on its own). Annotated graphs (`annotate: true`) draw dashed guides to both axes, an arrow for the shift, and the shortage or surplus gap; question graphs stay unannotated so they never give the answer away. `arcade-server/tests/finalreview-reteach.test.mjs` checks plain wording, beat length, standalone "remember" lines, and that every graph's prices, quantities and shift direction appear in its story. Pass the Pencil uses the same openings.
