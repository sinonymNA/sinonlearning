# Open courses (`/courses`)

Free courses for anybody who finds the site. The first one is **Money: A World History**, twelve weeks. Only Week 7, Bubbles, is open; the others are named as coming and are never linked. There is no sign-up, no credit and no certificate, and the page says so.

## How a week works
Watch (a lecture in three short parts), Read (a short reading with four real documents), Do (a game, then a letter), Check (five questions that explain every choice). Progress stays on the visitor's device (`lib/courses/mine.mjs`, key `courses:v1`); `tidy` must survive anything that was stored.

## Where things are
- `lib/courses/catalog.mjs`: the weeks, the films, the questions under each film. When a film is on YouTube, put its id in `youtube` and the page plays it from there.
- `lib/courses/bubbles/`: `lecture.mjs` (the three storyboards for Movy, the only source for the films, the captions, the slides and the words on the page), `read.mjs`, `game.mjs` (pure, whole pennies), `quiz.mjs`.
- `components/courses/`: `sea.js` draws the waves (one WebGL picture behind the page; the crest of a wave sits on the top edge of every element with `data-sea`, which also names its colours; it gets coarser on slow machines, stands still with reduced motion and falls back to flat colours), `objects.js` makes the bubble, apple, ship, coins and share, `useSea.ts` puts both together with `components/apworld/stage.js`. An object is only made when the page has a box for it (`data-o`).
- Class names: the pages wear `.tl` from `throwlab.css`, so a new class here must not be a name used there (`.field` squeezed every section once; ours is `.zone`).
- `public/courses/bubbles/`: the films (720p; the full-size ones go to YouTube), captions, pictures, slides and notes.

## Making the films
Paste a storyboard from `lecture.mjs` into Movy (Code), read it with the narrator, export. Render from `next build` + `next start`, never from the dev server: a file edit reloads the page and the film is lost. Things land on the word that names them (`landOnWords`). A person can record over any scene later; the narrator never replaces a person. Captions come from `writeCaptions` on the storyboard after it was read, and the slides are the last moment of each scene.

## Facts and where they come from
Prices are rounded, and sources differ by a few pounds and weeks.
- Tulips (125 to 1,500 guilders a pound, top about 5,000, 37 people over 300, no bankruptcies found): Anne Goldgar, <https://www.smithsonianmag.com/history/there-never-was-a-real-tulip-fever-180964915/>, <https://www.historytoday.com/miscellanies/tulipmania-overblown-crisis>
- The South Sea in 1720: <https://libertystreeteconomics.newyorkfed.org/2013/11/crisis-chronicles-the-south-sea-bubble-of-1720repackaging-debt-and-the-current-reach-for-yield/>, <https://www.encyclopedia.com/history/modern-europe/british-and-irish-history/south-sea-bubble>
- The company's slave trade: <https://castinstone.exeter.ac.uk/database/s/en/item/1923>, <https://www.southampton.ac.uk/economics/research/discussion_papers/year/2009/0924_the_south_sea_company_s_slaving_activities.page>
- Newton (made about £20,000, lost at least £10,000; £20,000 is his niece's figure; the "madness of the people" line was first written down after his death): <https://physicstoday.aip.org/features/isaac-newton-and-the-perils-of-the-financial-south-sea>, <https://www-users.cse.umn.edu/~odlyzko/doc/mania13c.pdf>
- 1929: <https://www.federalreservehistory.org/essays/stock-market-crash-of-1929>. The Nasdaq: <https://www.npr.org/sections/thetwo-way/2015/04/23/397113284/15-years-after-the-dot-com-bust-nasdaq-closes-at-new-record>
- The laboratory markets: Smith, Suchanek and Williams, 1988, <https://econometricsociety.org/publications/econometrica/1988/09/01/bubbles-crashes-and-endogenous-expectations-experimental-spot>
- Shiller and Fama: <https://www.npr.org/sections/money/2013/11/15/245251539/whats-a-bubble>
- Pictures: The Met, public domain (337769, 396205, 744862, 436558, 337411, 420685); Wall Street 1929, Library of Congress LC-USZ62-123429, no known restrictions.

## Checks
`node --test arcade-server/tests/courses.test.mjs` and `node scripts/courses-e2e.mjs <url> <outDir>`.
