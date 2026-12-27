// The units on /materials. Add a unit here, put its files in with scripts/materials-pack.mjs, and it appears everywhere.
export const COURSES = [
  { id: "econ", name: "Economics", plain: "Economics and Personal Finance", part: "Lesson" },
  { id: "apwh", name: "AP World History", plain: "AP World History", part: "Day" },
];
export const UNITS = [
  { id: "econ-1", course: "econ", n: 1, name: "Economic Foundations", ask: "How do people make decisions when they can’t have everything they want?" },
  { id: "econ-2", course: "econ", n: 2, name: "Careers and Life After High School", ask: "What should you do after high school, and how do you know if it’s worth it?" },
  { id: "econ-3", course: "econ", n: 3, name: "Income, Taxes and Budgeting", ask: "Where does your money come from, and where does it go?" },
  { id: "econ-4", course: "econ", n: 4, name: "Banking, Investing and Credit", ask: "How can money work for you, and how can borrowing work against you?" },
  { id: "econ-5", course: "econ", n: 5, name: "Wealth Protection and Consumer Rights", ask: "How do you protect everything you’ve worked to build?" },
  { id: "econ-6", course: "econ", n: 6, name: "Microeconomics", ask: "Why do things cost what they cost?" },
  { id: "econ-7", course: "econ", n: 7, name: "Macroeconomics and Trade", ask: "How does the world’s economy change your everyday life?" },
  { id: "apwh-0", course: "apwh", n: 0, name: "Before 1200", part: "Lesson", days: "Four", packet: "8 pages, two for each day", ask: "How did the world of 1200 get that way?" },
  { id: "apwh-1", course: "apwh", n: 1, name: "The Global Tapestry", part: "Lesson", packet: "16 pages, two for each day", ask: "Why do people obey the people in charge?" },
  { id: "apwh-2", course: "apwh", n: 2, name: "Networks of Exchange", part: "Lesson", packet: "16 pages, two for each day", ask: "When the world gets connected, who wins and who pays?" },
  { id: "apwh-6", course: "apwh", n: 6, name: "Consequences of Industrialization", part: "Lesson", packet: "16 pages, two for each lesson", ask: "How did a few small countries come to rule most of the Earth?" },
  { id: "apwh-7", course: "apwh", n: 7, name: "Global Conflict", part: "Lesson", packet: "18 pages, two for each lesson", ask: "What happens when the empires turn on each other?" },
];
export const unitOf = (id) => UNITS.find((u) => u.id === id);
export const courseOf = (u) => COURSES.find((c) => c.id === u.course);
/** The name a file has on somebody's computer. */
export const nameOf = (u, kind) => `${courseOf(u).name} Unit ${u.n} ${{ slides: "Slides", packet: "Notes", extra: "Review and Extra Practice", teacher: "Teacher Copy", plan: `${u.days ?? "Ten"}-Day Plan`, notes: "Speaker Notes", answers: "Answer Slides" }[kind]}`;
export const sizeOf = (bytes) => (bytes < 950000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

// The sets on /materials: things that go with any unit. `open` files lie in public/materials/x, `teach` files are locked in public/materials/t (x-<file>.enc). `for` puts a row on that unit's page too.
// A row: { title, what, files: [[file, label]] }. `slides` names the PDF that is shown in the page, with its lessons in sets.json.
const word = (f) => [[`${f}.docx`, "Word"], [`${f}.pdf`, "PDF"]], paper = (f) => [[`${f}.pdf`, "Letter"], [`${f}-a4.pdf`, "A4"]];
const REGIONS = [["east-asia", "East Asia", "1200 to 1955, 9 sheets"], ["south-asia", "South Asia", "1200 to 1975, 11 sheets"], ["southeast-asia", "Southeast Asia", "1200 to 1980, 10 sheets"], ["middle-east", "The Middle East", "1200 to 2001, 10 sheets"], ["africa", "Africa", "1200 to 1980, 9 sheets"], ["europe", "Europe", "1200 to 2001, 11 sheets"], ["americas", "The Americas", "1200 to 1914, 9 sheets"], ["russia", "Russia and Central Asia", "1200 to 2001, 10 sheets"]];
// The case files: unit, title, what it's about. The order gives the number (econ-case-01 ...).
// Longer Economics packets: unit, title, topic and standards, file name. Four pages each (the crash has six).
const INVESTIGATIONS = [
  [1, "Who Pays for the Data Center?", "Trade-offs, opportunity cost and who decides, SSEC.17 and 18", "who-pays-for-the-data-center"],
  [1, "Escape the Island", "Scarcity, specializing and trade, SSEC.17 and 37a", "escape-the-island"],
  [1, "The Million-Dollar Lot", "Opportunity cost and the production possibilities curve, SSEC.17", "the-million-dollar-lot"],
  [1, "Rig the Cafeteria", "Marginal thinking and incentives, SSEC.18", "rig-the-cafeteria"],
  [2, "Is This Job Real?", "Finding work and spotting job scams, SSEC.28 and 30", "is-this-job-real"],
  [2, "Decode the Award Letter", "Paying for school after high school, SSEC.21", "decode-the-award-letter"],
  [2, "Apartment Hunt", "Living on your own: rent, budgets and leases, SSEC.21 and 22", "apartment-hunt"],
  [2, "The Used Car Lot", "Big purchases, car loans and doing your homework, SSEC.24 and 29", "the-used-car-lot"],
  [3, "The Broken Pay Stub", "Pay stubs, taxes on pay and rights at work, SSEC.22 and 30", "the-broken-pay-stub"],
  [3, "Tax Season", "Filing a tax return: W-2s, 1099s and refunds, SSEC.22", "tax-season"],
  [3, "Same Paycheck, Different Map", "State taxes and the cost of living, SSEC.22 and 25", "same-paycheck-different-map"],
  [3, "Survive the Month", "Budgets, bills and surprise costs, SSEC.25", "survive-the-month"],
  [4, "Follow the Payday Lenders", "High-cost loans and who gets offered them, SSEC.24", "follow-the-payday-lenders"],
  [4, "Raise the Score", "Credit reports and credit scores, SSEC.26", "raise-the-score"],
  [4, "Time Machine Portfolio", "Investing, risk and staying in, SSEC.23", "time-machine-portfolio"],
  [4, "The Minimum Payment Maze", "Credit cards, interest and paying it off, SSEC.24 and 26", "the-minimum-payment-maze"],
  [5, "Who Pays for the Crash?", "Car insurance and fault, SSEC.27, 6 pages", "who-pays-for-the-crash"],
  [5, "Bill of the Month", "Health insurance and fighting a bill, SSEC.27 and 29", "bill-of-the-month"],
  [5, "The Insurance Company", "How insurance prices are set, SSEC.27", "the-insurance-company"],
  [5, "Disaster Map", "Home, flood and renter's insurance, SSEC.27", "disaster-map"],
  [6, "The World Cup Ticket", "Supply, demand and fair prices, SSEC.32", "the-world-cup-ticket"],
  [6, "Supply Chain Detective", "How things get made and who gets paid, SSEC.33 and 37", "supply-chain-detective"],
  [6, "Run the Donut Truck", "Prices, costs and competition, SSEC.32 and 33", "run-the-donut-truck"],
  [6, "Monopoly Trial", "Monopolies and the laws that stop them, SSEC.33", "monopoly-trial"],
  [7, "You Are the Fed", "The Federal Reserve and interest rates, SSEC.35", "you-are-the-fed"],
  [7, "Where Did My Money Go?", "Inflation and what it does to you, SSEC.34", "where-did-my-money-go"],
  [7, "Fix the Budget", "Federal spending, taxes, deficits and debt, SSEC.36", "fix-the-budget"],
  [7, "Track the Container", "Trade, tariffs and exchange rates, SSEC.37 and 38", "track-the-container"],
];
const CASES = [
  [1, "Who Gets the Gas?", "Scarcity, allocation and opportunity cost, SSEC.17a–d"],
  [1, "The Fine That Backfired", "Marginal thinking and incentives, SSEC.18a–b"],
  [1, "One Country, Two Systems", "Economic systems and their goals, SSEC.19a–c"],
  [1, "How Did South Korea Get Rich?", "Growth, human capital and the PPC, SSEC.20a–d"],
  [2, "Is College Still Worth It?", "Choosing and paying for life after high school, SSEC.21a–d"],
  [2, "The Job That Disappeared", "Skills, careers and change, SSEC.28a–c"],
  [3, "The Boss and the Secretary", "Income, taxes and fairness, SSEC.22a–c, 25a–b"],
  [3, "What Did a Family Spend in 1901?", "Budgets, checking accounts and net worth, SSEC.22d–f"],
  [4, "Two Bank Runs", "Money, banks and why banks fail, SSEC.23a–c"],
  [4, "GameStop vs. Grace", "Investing, speculating and risk, SSEC.23d–e"],
  [4, "The $375 Loan That Never Ended", "Interest, APR and the price of borrowing, SSEC.24a–e"],
  [4, "Need a Man’s Signature?", "Credit reports, scores and who gets approved, SSEC.26a–e"],
  [5, "The House That Built Wealth", "Generational wealth, SSEC.21e"],
  [5, "The Storm Nobody Was Insured For", "Insurance and risk, SSEC.27a–d"],
  [5, "The Accounts Nobody Asked For", "Consumer protection and complaints, SSEC.29a–c"],
  [5, "How to Rob 40 Million People", "Identity theft, SSEC.30a–c"],
  [5, "The Man Who Never Lost", "Investment scams, SSEC.30d"],
  [6, "Who Cracked the Egg Market?", "Supply, demand and equilibrium, SSEC.32a–d"],
  [6, "The Octopus and the Search Box", "Business organizations and market structures, SSEC.33a–b"],
  [7, "How Bad Was It?", "GDP, unemployment and the business cycle, SSEC.31a, 34a–c"],
  [7, "Was the Cure Worse Than the Disease?", "The Federal Reserve and monetary policy, SSEC.35a–c"],
  [7, "The Stimulus Checks", "Fiscal policy, deficits and debt, SSEC.36a–b"],
  [7, "The Chicken Tax", "Comparative advantage and trade barriers, SSEC.37a–b"],
  [7, "The Box That Got Stuck", "Georgia in world trade, SSEC.37c"],
  [7, "The Cheap Trip to Tokyo", "Exchange rates, SSEC.38a–b"],
];
const ECON = ["Economic Foundations", "Careers and Life After High School", "Income, Taxes and Budgeting", "Banking, Investing and Credit", "Wealth Protection and Consumer Rights", "Microeconomics", "Macroeconomics and Trade"];
export const SETS = [
  { id: "econ-guide", course: "econ", name: "Study guides", small: "One sheet for each unit, or the whole course in 10 pages", ask: "Could you fill in every box without your notes?",
    open: [{ title: "All seven units", what: "One sheet for each unit, front and back", files: word("econ-unit-study-guides") }, ...ECON.map((n, i) => ({ title: `Unit ${i + 1}: ${n}`, what: "Lessons 1–5 on the front, 6–10 on the back", files: word(`econ-unit-${i + 1}-study-guide`), for: `econ-${i + 1}`, as: "Study guide, one sheet" })), { title: "Final study guide", what: "The whole course in 10 pages, for all 75 standards (SSEC.17 to 38)", files: word("econ-study-guide") }],
    teach: [{ title: "Teacher copy, all seven units", what: "Every box filled in and every graph drawn", files: word("econ-unit-study-guides-teacher") }, ...ECON.map((n, i) => ({ title: `Teacher copy, Unit ${i + 1}`, what: n, files: word(`econ-unit-${i + 1}-study-guide-teacher`) })), { title: "Teacher copy, final study guide", what: "Every box filled in and every graph drawn", files: word("econ-study-guide-teacher") }], tip: "Print on both sides. In the unit guides the numbers match the lessons in the notes packets, and in the final guide the codes, like 17a, are the standards." },
  { id: "econ-starters", course: "econ", name: "Five-minute starters", small: "70 questions, one for every lesson", ask: "Start every class with an argument.", slides: "econ-starters.pdf", count: 71, part: "Unit",
    open: [{ title: "All 70 starters", what: "One slide for each lesson", files: [["econ-starters.pdf", "PDF"]] }], teach: [{ title: "Teacher notes", what: "What to listen for and how each one leads into the lesson", files: [["econ-starters-teacher.pdf", "PDF"]] }] },
  { id: "econ-simple", course: "econ", name: "Explain it simply", small: "Ten hard ideas on one page each", ask: "Could you explain it to somebody who has never heard of it?",
    open: [{ title: "Ten infographics", what: "The Fed, fiscal and monetary policy, slide or shift, comparative advantage, real and nominal, exchange rates, the margin, tax brackets, compound interest and insurance", files: [["econ-simple.pdf", "Color"], ["econ-simple-white.pdf", "Saves ink"]] }], tip: "Every page has a picture, the words to know and a question. Its answer is upside down at the bottom." },
  { id: "econ-cases", course: "econ", name: "Case files", small: "25 investigations, one sheet each", ask: "What really happened, and who was right?",
    open: [{ title: "All 25 case files", what: "50 pages, ready to print on both sides", files: [["econ-cases.pdf", "PDF"]] }, ...CASES.map(([u, title, what], i) => ({ title: `Case ${i + 1}: ${title}`, what, files: word(`econ-case-${String(i + 1).padStart(2, "0")}`), for: `econ-${u}`, as: `Case file: ${title}` }))],
    teach: [1, 2, 3, 4, 5, 6, 7].map((u) => ({ title: `Teacher copy, Unit ${u}`, what: "Every answer, how to run it and what to watch for", files: word(`econ-cases-teacher-${u}`) })), tip: "Print on both sides, flipped on the long edge. Each one takes about 45 minutes." },
  { id: "econ-investigations", course: "econ", name: "Investigations", small: "Longer packets with maps, puzzles and real news", ask: "Can you crack it with the evidence you have?",
    open: [{ title: "All 28 investigations", what: "114 pages, ready to print on both sides", files: [["econ-investigations.pdf", "PDF"]] }, ...INVESTIGATIONS.map(([u, title, what, f]) => ({ title, what, files: word(`econ-${f}`), for: `econ-${u}`, as: `Investigation: ${title}` }))],
    teach: [{ title: "All 28 teacher copies", what: "Every answer, 20-point guides and how to run each one", files: [["econ-investigations-teacher.pdf", "PDF"]] }, ...INVESTIGATIONS.map(([, title, , f]) => ({ title: `Teacher copy: ${title}`, what: "Every answer, a 20-point guide and how to run it", files: word(`econ-${f}-teacher`) }))], tip: "Print on both sides, flipped on the long edge. Each one takes two class periods." },
  { id: "econ-portraits", course: "econ", name: "Data portraits", small: "Ten posters in the style of W. E. B. Du Bois", ask: "What does the money look like when you draw it?",
    open: [{ title: "Ten data portraits", what: "How to read them, ten posters and a page to draw your own", files: [["econ-portraits.pdf", "Tan paper"], ["econ-portraits-white.pdf", "Saves ink"]] }], tip: "Print them in color. They stay sharp at any size, so a print shop can make them wall size." },
  { id: "apwh-starters", course: "apwh", name: "Five-minute starters", small: "75 questions, one for every topic", ask: "Start every class with an argument.", slides: "apwh-starters.pdf", count: 76, part: "Unit",
    open: [{ title: "All 75 starters", what: "One slide for each topic, Units 0 to 9", files: [["apwh-starters.pdf", "PDF"]] }], teach: [{ title: "Teacher notes", what: "What to listen for and how each one leads into the topic", files: [["apwh-starters-teacher.pdf", "PDF"]] }] },
  { id: "apwh-timeline", course: "apwh", name: "The big timeline", small: "1200 to 2001, about 15 feet long", ask: "What was happening everywhere else at the same time?",
    open: [{ title: "The timeline", what: "18 sheets to tape side by side, and a page that says how", files: paper("timeline") }], tip: "Print it in color, on one side, at “actual size”. Letter is the usual paper in the United States." },
  { id: "apwh-maps", course: "apwh", name: "World maps", small: "Ten moments, in color and blank", ask: "Who ruled what, from 1200 to 2001?",
    open: [{ title: "Color maps", what: "1200, 1300, 1450, 1600, 1700, 1805, 1914, 1942, 1965 and 2001", files: paper("maps-world") }, { title: "Blank maps", what: "The same ten, with a list of places to find and color", files: paper("maps-blank") }], tip: "The borders are rough. Pale land was home to people and states that aren’t named, and it wasn’t empty." },
  { id: "apwh-regions", course: "apwh", name: "Map timelines", small: "Eight regions, one long poster each", ask: "How did one place change over 800 years?",
    open: REGIONS.map(([f, title, what]) => ({ title, what, files: paper(`region-${f}`) })), tip: "Tape the sheets side by side in order. Then follow one color from sheet to sheet." },
  { id: "apwh-portraits", course: "apwh", name: "Data portraits", small: "Ten posters in the style of W. E. B. Du Bois", ask: "What does history look like when you count it?",
    open: [{ title: "Ten data portraits", what: "How to read them, ten posters and a page to draw your own", files: [["apwh-portraits.pdf", "Tan paper"], ["apwh-portraits-white.pdf", "Saves ink"]] }], tip: "Print them in color. They stay sharp at any size, so a print shop can make them wall size." },
  { id: "apwh-snapshots", course: "apwh", name: "Snapshot DBQs and LEQs", small: "Two of each for all nine units", ask: "The skill of a whole essay, on one page front and back.",
    open: [...["The Global Tapestry", "Networks of Exchange", "Land-Based Empires", "Transoceanic Interconnections", "Revolutions", "Consequences of Industrialization", "Global Conflict", "Cold War and Decolonization", "Globalization"].map((n, i) => ({ title: `Unit ${i + 1}: ${n}`, what: "Two DBQs and two LEQs, 8 pages", files: word(`snapshots-${i + 1}`), for: `apwh-${i + 1}`, as: "Snapshot DBQs and LEQs" })), { title: "Five DBQs, mixed units", what: "The first set, 10 pages", files: word("snapshots-five-dbqs") }, { title: "Five LEQs, mixed units", what: "The first set, 10 pages", files: word("snapshots-five-leqs") }, { title: "Blank Snapshot DBQ", what: "Use it with any documents", files: word("snapshot-dbq-blank") }, { title: "Blank Snapshot LEQ", what: "Use it with any prompt", files: word("snapshot-leq-blank") }],
    teach: [{ title: "Teacher copy", what: "Every sheet filled in, for all nine units", files: word("snapshots-teacher") }, { title: "Teacher copy, mixed units", what: "The five DBQs and five LEQs, filled in", files: word("snapshots-five-teacher") }] },
  { id: "apwh-writing", course: "apwh", name: "How to write it", small: "SAQ, DBQ, LEQ and HIP", ask: "ACE it, take a side, and give them four sources with HIP.",
    open: [{ title: "How-to-write guides", what: "SAQ, DBQ and LEQ, step by step", files: word("how-to-write") }, { title: "Quick infographics", what: "Five pages to look at fast, or hang up", files: [["infographics.pdf", "PDF"]] }, { title: "HIP poster, one page", what: "For a notebook or a wall", files: [["hip-poster.pdf", "PDF"]] }, { title: "HIP poster, four sheets", what: "Tape them together", files: [["hip-poster-tape.pdf", "PDF"]] }, { title: "HIP poster, 18 by 24 inches", what: "For a print shop", files: [["hip-poster-18x24.pdf", "PDF"]] }],
    teach: [{ title: "Teacher copy", what: "The guides with answers", files: word("how-to-write-teacher") }] },
  { id: "apwh-activities", course: "apwh", name: "Activity sheets", small: "Stories, maps and puzzles", ask: "Go deeper on one thing for a day.",
    open: [{ title: "Unit 5: five activities", what: "One shirt’s trip around the world, and four more", files: word("activities-5") }, { title: "Unit 7: Stop the War", what: "Could anybody have stopped World War I?", files: word("stop-the-war"), for: "apwh-7", as: "Activity: Stop the War" }],
    teach: [{ title: "Unit 5 teacher copy", what: "Every activity filled in", files: word("activities-5-teacher") }, { title: "Stop the War teacher copy", what: "Filled in, with what to say", files: word("stop-the-war-teacher") }] },
];
export const setOf = (id) => SETS.find((s) => s.id === id);
/** Rows of the sets that belong on a unit's own page. */
export const extrasOf = (unit) => SETS.flatMap((s) => s.open.filter((r) => r.for === unit).map((r) => ({ ...r, title: r.as })));
/** The name a file of a set has on somebody's computer. */
export const saveAs = (set, row, file) => `${set.name === row.title ? "" : `${set.name}, `}${row.title}${/-a4\./.test(file) ? " (A4)" : /-white\./.test(file) ? " (saves ink)" : ""}.${file.split(".").pop()}`.replace(/\?/g, "").replace(/[:\\/]/g, " -").replace("  ", " ");
