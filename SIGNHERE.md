# Sign Here

Real-life paperwork as a game. The student plays a made-up person, fills out the real form, and sees what the signature cost. Six games: a used car (`/signhere/car`), Tax Day (`/taxes`), college offers (`/college`), the first credit card (`/card`), the first job (`/job`) and the first apartment (`/apartment`).

## Two rules

1. Nobody enters anything of their own. The people, their jobs and their addresses are made up, phone numbers are 555-01xx, and the Social Security box stays empty on purpose.
2. Every paper says "Classroom simulation". Government forms keep their real words; companies are made up, never a real name, logo or screen.

## Buying a car

Seven steps: who you are, the lot, the application, the desk, the finance office, the contract, what it cost. Saved on the device only (`signhere:car:v1`).

- `lib/signhere/car.mjs`: people, cars, extras, the loan, the dealer's answers, the mistakes on the contract (`slips`, chosen by the seed), the repairs, and `ladder`, which goes from the best deal to the signed one a choice at a time and adds up exactly.
- `components/signhere/Papers.tsx`: the papers. `CarGame.tsx`: the steps. `Door.tsx`: the front door. `Logo.tsx`: the logo, a sticky flag pointing at a signed line; the picture on the materials page (`public/materials/signhere.webp`) is made from it.

Writing: whole, ordinary sentences. The author does not want strings of very short sentences, slogans or clever endings, in the game or on its card.

## Where the forms come from (checked January 1, 2027)

- Buyers Guide, front: 16 CFR 455, Figure 1, word for word. The back, a list of things that can break, is not in the game.
- Loan box: Regulation Z, 12 CFR 1026, Appendix H, form H-1. The sums are tested against the official sample, H-10.
- Notice to Cosigner: 16 CFR 444.3, word for word.
- Three-day rule: 16 CFR 429.3 leaves out cars from a dealer with a permanent place of business.
- Title tax: 7.0% of the state's value (Georgia Department of Revenue). Title and tag fees, $18 and $20, come from an older state document and were not found on a current page.
- Bank rates: close to Experian's averages by score for used cars, early 2026 (8.77% prime, 14.03% near prime). Dealers add a point or two to the bank's rate.

Made up for the game: the doc fee, the prices of the extras, the repair bills, the 20% limit on the payment, the late charge, three mistakes on every contract, and a car losing 15% a year. Most contracts are right; say so in class.

## Phones, tablets and computers

Each step has three parts: `sg-side` (what is said), `sg-desk` (the paper) and `sg-foot` (what you do next). On a wide screen the last one sits under the first; at 1000 pixels and less it comes after the paper, so nobody meets "Hand it in" before the form. Papers fit the room they have (container queries on `sg-desk`), not the screen. When Dale or Rhonda answers and has scrolled out of sight, the line also drops in under the bar (`sg-loud`). Every drawing needs a width and a height of its own, because Safari blows up a drawing without them.

After any change to the layout: `node scripts/signhere-sizes.mjs <url> <outDir>` (every screen at 13 sizes) and `scripts/signhere-safari.py` (Safari's engine; how to run it is at its top).

## The next form

Add a folder under `app/signhere/`, a pure file with the rules in `lib/signhere/`, and a link on the door. Reuse `Sheet`, `Word` and the folder. Take the words of an official form from its official page, never from memory. Every form needs a real choice or something to catch.

## For class: the student sheet, the papers and the teacher copy

Every game has a set on the materials page ("Sign Here for class"): one student sheet, the papers for a class without devices, and a teacher copy with a 50-minute plan, every answer and what to say about the usual mistakes.

- `lib/signhere/guides.mjs`: the words of the student sheets, and the deals in the paper set. No answers.
- `/signhere/paper/<game>` (`PaperSet.tsx`, and `PaperMore.tsx` for the four later games): the sheet and the papers, drawn with the game's own components, so the numbers can't differ.
- `.signhere/<game>.mjs` (ignored by git): the teacher copies, which take their numbers from the rules. The kept copy is `content/signhere.enc`; `node scripts/signhere-sets.mjs --words` puts them back and `--keep` locks them again. **Never commit them in plain text.**
- To make the files: `node scripts/signhere-sets.mjs <url> <folder> [game]`, then `node scripts/materials-sets.mjs <folder> econ-signhere` (the folder also needs `cover/econ-signhere.webp`). Look at every page afterwards, because a paper that grows by a line spills onto a page of its own.

## Tax Day (`/signhere/taxes`)

The second game: a first tax return for 2026, filed early in 2027. Rules in `lib/signhere/tax.mjs` (whole dollars, pure), papers in `TaxPapers.tsx`, screens in `TaxGame.tsx`, saved on the device as `signhere:tax:v1`. Its mark is `TaxLogo.tsx` (an envelope and an April 15 postmark); the cover on the materials page is that drawing, `public/materials/taxday.webp`.

| Who | What they meet |
| --- | --- |
| Jada, 17 | Two jobs, claimed by her parents. She owes nothing, and filing is the only way to get back what the camp withheld. |
| Marcus, 20 | Two jobs at once and a plain W-4, so both jobs withhold too little. The box in step 2(c) fixes it. |
| Elena, 23 | Tips, on the W-2 as box 12 code TP. Forgetting Schedule 1-A costs $733 in federal tax and $87 in Georgia. |

Steps: the W-4, the mail (the second W-2 comes as a dull email), the 1040, sending it (Tallow Tax and its upsells, IRS Free File, a storefront), paying or getting the refund, and a receipt whose lines add up from the best the year could have ended to how it did (`ladder`, tested on every path).

### Real
- The words and line numbers of the 2026 Form 1040, Schedule 1-A, W-2 and W-4 (irs.gov). Lines these people would leave blank are left out, and the game says so.
- Standard deduction $16,100, the dependent rule ($1,350, or earned income plus $450) and the brackets: Rev. Proc. 2025-32.
- Tips deduction up to $25,000. Penalties: 0.5% a month for paying late, 5% a month for filing late (4.5% while both run, five months at most), at least $525 or the whole tax after 60 days.
- Georgia: 4.99%, $15,000 deduction, up to $1,750 of tips (dor.georgia.gov).

### Simplified, and what to check when the 2026 instructions are out
- The 2026 Tax Table was not out when this was made. `tax` builds it the way the IRS does, a way checked against a row of the 2025 table.
- Withholding comes from the same brackets, a week at a time. Real payroll tables can differ a little.
- The Georgia sheet is a short version of Form 500. That a dependent gets the whole Georgia deduction was not confirmed.
- Interest and Georgia's penalties are left out, and the screen says so. Fees and companies are made up.
- Elena's job is taken to be a listed tipped occupation, and all of her tips to qualify.

## The four later games

They share `components/signhere/Frame.tsx` (the save, the steps, the folder, signing, the receipt, the ending). Each has `lib/signhere/<name>.mjs` with the same exports (`PEOPLE`, `join`, `person`, `start`, `well`, `ladder`, `upToDate`), a `...Papers.tsx`, a `...Game.tsx` and a logo of its own. `ladder` always adds up exactly and is tested on many paths.

### College offers (`college.mjs`)
Nia's parents are divorced, so the one who pays more goes on the form. Owen's dad won't share his information. Tomas's family has a house and a 401(k) that don't count. Three letters, one of which calls loans an award.
- Real: the words of the 2027–28 FAFSA (most questions left out), loan limits, and the rates for loans made from July 2026 to June 2027 (6.52%, PLUS 9.07%), and the Tiered Standard plan.
- Not exact: the Student Aid Index is a shortened formula. The Pell amounts are for 2026–27, because the next year's weren't out. Loan fees are left out. Colleges, prices and HOPE amounts are made up. The limits for the third and fourth year are general knowledge and were not checked on an official page.

### First job (`job.mjs`)
A contractor job against an hourly one, a training agreement of $4,500, a salary with 54 hours. Then the I-9, direct deposit, the 401(k) and the health plan.
- Real: the I-9's two sections, its lists and its deadlines (8 CFR 274a.2); the employer may not choose the documents. Taxes come from `tax.mjs`.
- Not checked on the official form: the exact wording of the four status boxes. Health plans, the wrist and the car's cost are made up. Seven percent growth is an example, and the screen says so.
- Never ask a student about their own or their family's status.

### First apartment (`home.mjs`)
Four ads (one is a scam), a lease with five lines worth asking about, a room with five things already broken, a year, and a deposit statement.
- Georgia, in general and from secondary sources: a home has to be fit to live in, and a deposit comes back within 30 days with a written list. Small landlords are exempt from parts of this. Keep the words general; this is not legal advice.

### First credit card (`card.mjs`, whole cents)
A store card with deferred interest, a rewards card with a yearly fee, and a credit union's card. Twelve bills, a box that's already checked, a bill nobody saw, and an offer to skip December.
- Real (Regulation Z, 12 CFR 1026 and Appendix G): the minimum payment warning, the sentence about paying the promotional balance in full, the rule about income under 21, and the 36-month line.
- Not checked: the exact headings of the repayment table. The $30 late fee is a round number. Interest is counted by the month here and by the day in life. A late payment doesn't end the store's deal in the game, though it can in life.

## One life (`/signhere/life`)

Dani Cole from 17 to 25, through all six games in a row: college (17), taxes (18), card (19), job and car (22), apartment (23), and a page at 25 with what she has, what she owes and one month's money. `LifeGame.tsx` holds the bank book between the games and that last page; each game gets a `life` prop (`Life` in `Frame.tsx`) with its own save (`signhere:life:<chapter>`), starts at step 1 and ends with one button. The whole life is `signhere:life:v1`.

`lib/signhere/life.mjs` is pure. `live(saves)` works everything out again from the signed papers, month by month for the 36 months after the first day of work, and **seats Dani at every table** with each module's `join`, so it has to run before a game is shown. Nothing that follows from a signature is stored, which is how "Change one signature" can redo one day and keep the rest. `ladder` compares with the same big choices and no mistakes, and adds up exactly (500 lives tested, made by `scripts/signhere-lives.mjs`).

What carries over: college loans come due six months after she starts work; a card that's still owed at 22 lowers her score and raises the car loan's rate; the job sets what the bank lends and what a landlord accepts; repairs, the wrist, the leak and the deposit come out of the bank; what can't be paid goes on the card.

Made up or made simple, and said on the last page: her pay, rent and prices never change; $915 a month for food, gas, insurance, phone and everything else; credit scores of 720 or 655 and the rates that go with them; 7% growth; her parents lend her what she needs to be able to rent or buy. All the papers are from 2026 to 2028, whatever her age. She is always the same person, so a class can compare.
