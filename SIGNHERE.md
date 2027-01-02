# Sign Here

Real-life paperwork as a game. The student plays a made-up person, fills out the real form, and sees what the signature cost. First form: buying a used car (`/signhere/car`).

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
