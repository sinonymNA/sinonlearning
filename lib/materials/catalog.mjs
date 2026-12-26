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
