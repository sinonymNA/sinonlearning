// The seven units and seventy lessons of Everyday Economics, in the order and with the names of the notes packets. The code is the state standard (SSEC.17a is "17a").
export const UNITS = [
  ["Economic Foundations", ["Scarcity|17a, 17c", "Who Gets What?|17b", "Opportunity Cost|17d, 18a", "Incentives|18b", "Economic Systems|19a", "Goals|19b", "Government’s Job|19c", "Investing in People|20a, 20b", "Do One Thing Well|20c", "The PPC|20d"]],
  ["Careers and Life After High School", ["After High School|21a", "The Real Price|21b", "Free Money First|21b", "Borrowing for School|21b", "The FAFSA|21c", "Which Job?|21d", "Rent or Buy?|21d", "Getting a Car|21d", "Keeping the Job|28a, 28b", "What Will It Pay?|28c"]],
  ["Income, Taxes and Budgeting", ["Ways to Get Paid|22a", "Read Your Pay Stub|22c", "How Tax Brackets Work|22b, 25b", "Fill Out a Form 1040|22b", "Refund or Owe?|22b", "Make a Budget|22d", "Your Checking Account|22e", "Do the Numbers Match?|22e", "Net Worth|22f", "The Taxes We Pay|25a, 25b"]],
  ["Banking, Investing and Credit", ["Money and Banks|23a, 23b", "Ways to Pay|23c", "Money That Grows|24d, 24e", "Stocks, Bonds and Funds|23d", "Build a Portfolio|23d", "Bets and Bubbles|23e", "What a Loan Really Costs|24a, 24b, 24c", "Credit Cards and Credit Scores|26a, 26b, 26d", "Would You Lend to Them?|26b, 26c", "When Debt Wins|26e"]],
  ["Wealth Protection and Consumer Rights", ["Wealth That Outlives You|21e", "Risk and the Right Insurance|27a, 27b", "Reading a Policy|27c", "Why Does It Cost That Much?|27d", "Who’s on Your Side?|29a", "When a Business Rips You Off|29b", "Laws That Have Your Back|29c", "Stop a Thief|30a, 30b", "It Happened. Now What?|30c", "Too Good to Be True|30d"]],
  ["Microeconomics", ["What Would You Pay?|32a", "Would You Bother for a Dollar?|32a", "Where They Meet|32a", "What Moves Supply?|32b", "What Moves Demand?|32c", "How Much Does It Move?|32a, 32c", "When the Government Sets the Price|32d", "Who Owns the Business?|33a", "Lots of Sellers|33b", "A Few, or Only One|33b"]],
  ["Macroeconomics and Trade", ["Follow the Money|31a, 34a", "Prices and Jobs|34a", "Boom and Bust|34b, 34c", "Who Runs the Money?|35a, 35b", "The Gas and the Brake|35c", "The Checkbook|36a, 36b", "Why We Trade|37a", "Walls and Tolls|37b", "Georgia and the World|37c", "What’s a Dollar Worth?|38a, 38b"]],
].map(([name, lessons], i) => ({ n: i + 1, name, lessons: lessons.map((l, k) => { const [title, codes] = l.split("|"); return { id: `${i + 1}.${k + 1}`, title, codes: codes.split(", ") }; }) }));
export const LESSONS = UNITS.flatMap((u) => u.lessons), lessonIds = LESSONS.map((l) => l.id), lessonOf = (id) => LESSONS.find((l) => l.id === id);
// What the state's end-of-course test looks like, as its blueprint gives it: points by depth of knowledge, and two kinds of question.
export const BLUEPRINT = { mc: 31, tei: 7, points: 78, mcPoints: 62, teiPoints: 16, levels: { 1: 22, 2: 46, 3: 10 } };
export const LEVELS = { 1: "Remember", 2: "Use it", 3: "Think it through" };
export const MIXES = { test: { name: "Like the final", share: [0.28, 0.59, 0.13] }, easy: { name: "Easier", share: [0.6, 0.4, 0] }, hard: { name: "Harder", share: [0, 0.55, 0.45] } };
// The other kinds of question, with how each one is answered on paper.
export const TYPES = [
  { k: "select", name: "Multiple select", how: "Check every right answer" }, { k: "drag", name: "Drag and drop", how: "Write letters from a word bank" }, { k: "match", name: "Matching", how: "Write the matching letter" }, { k: "drop", name: "Dropdown menus", how: "Circle the word that fits" },
  { k: "sort", name: "Categorization", how: "Write each letter in its box" }, { k: "hot", name: "Hot spot", how: "Circle a letter on the picture" }, { k: "order", name: "Ordering", how: "Number the steps" }, { k: "parts", name: "Multipart", how: "Part A and Part B on one story" },
];
export const pointsOf = (q) => (q.type === "parts" ? 3 : 2);
