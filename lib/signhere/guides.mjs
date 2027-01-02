/** The student sheet that goes with each game: one sheet, front and back. It holds no answers; those are in the locked teacher copy. */
const TAX = { id: "taxes", title: "Tax Day", at: "signhere/taxes", opener: "Your friend gets a $1,200 tax refund and says, “Free money!” Is a big refund good news? Say why.", cast: "My worker", people: ["Jada", "Marcus", "Elena"],
  record: ["Box I checked on the W-4, if any", "Wages, line 1a", "Federal tax withheld, line 25a", "Taxable income, line 15", "Tax, line 16", "Refund or amount owed, federal", "Refund or amount owed, Georgia", "Who sent in the return, and what it cost", "Final number on my receipt"],
  words: [["Withheld", "Tax your employer took out of your paychecks and sent in for you."], ["Standard deduction", "An amount of income nobody taxes. You subtract it before the tax is worked out."], ["Taxable income", "What is left after the deductions. The tax is worked out on this number."], ["Dependent", "Somebody another person supports. Only one return can claim each person."]],
  board: "Three people in class who had the same worker as you", cols: ["Name", "W-4 box", "Who sent it", "Final number"], why: "You all had the same worker with the same pay. What made your final numbers different?",
  ask: ["Which paper in the mail was easiest to miss, and what would missing it have cost?", "A company advertises “File for FREE.” How does it make money?"],
  exit: ["Write one thing you’ll check on your own W-4 when you start a job.", "Explain to a friend why owing nothing and getting no refund can be a good year."] };
const CAR = { id: "car", title: "Used Car", at: "signhere/car", opener: "A dealer asks, “What monthly payment are you looking for?” Why would the dealer ask that before talking about the price?", cast: "My buyer", people: ["Maya", "Andre", "Sofia"],
  record: ["The car, and the price on its window", "“As is” or warranty?", "Price I agreed to", "Down payment", "Interest rate, and who found the loan", "Number of months", "Extras I kept", "Mistakes I caught on the contract", "Final number on my results page"],
  words: [["APR", "What the loan costs for a year, as a percent. Use it to compare two loans."], ["Finance charge", "All the interest from the first month to the last, in dollars."], ["As is", "If the car breaks after you buy it, you pay for the repair."], ["Co-signer", "Somebody who promises to pay the whole loan if the borrower doesn’t."]],
  board: "Three people in class who had the same buyer as you", cols: ["Name", "Car and price", "Rate and months", "Final number"], why: "You had the same savings and the same credit score. What made your final numbers different?",
  ask: ["Which extra was hardest to say no to, and what was it really worth?", "How can a lower monthly payment cost more in the end?"],
  exit: ["Write two questions you’ll ask before you talk about a monthly payment.", "What should you compare before you sign a contract, and why?"] };
export const GUIDES = [CAR, TAX];
export const guide = (id) => GUIDES.find((g) => g.id === id);
/** The deals on paper: everything is already agreed, and the contract has three lines that don't match. */
export const CAR_DEALS = {
  maya: { car: "arlo", price: 1380000, down: 200000, months: 60, union: true, rateTalk: "match", extras: [], promise: null, seed: 4 },
  andre: { car: "ridge", price: 1250000, down: 150000, months: 60, union: false, rateTalk: "push", extras: ["service"], promise: "paper", seed: 7 },
  sofia: { car: "pico", price: 1700000, down: 200000, months: 72, union: true, cosign: true, rateTalk: "match", extras: ["gap"], promise: null, seed: 5 } };
