// Presentation metadata for the Abyss themes (tiny on purpose: the client imports this, not the prompt banks).
/** Presentation metadata for each theme (the client draws the scene from `id`; colours drive the UI chrome). */
export const THEME_META = [
  { id: "movies", round: "SCENE", name: "Movie Night", short: "MOVIES", blurb: "Blockbusters, directors, villains and Oscar winners. Roll through a neon boulevard.", unit: "FRAMES", c1: "#ff5d9e", c2: "#ffd23f", icon: "🎬" },
  { id: "sports", round: "ROUND", name: "Sports Arena", short: "SPORTS", blurb: "Teams, legends and Olympic trivia. Dribble across a packed arena floor.", unit: "YARDS", c1: "#ff9a3c", c2: "#ffe08a", icon: "🏀" },
  { id: "music", round: "TRACK", name: "Music Hall", short: "MUSIC", blurb: "Bands, singers, rappers and composers. Ride the stage lights.", unit: "BEATS", c1: "#a98bff", c2: "#4cc3ff", icon: "🎤" },
  { id: "tv", round: "EPISODE", name: "Screen Time", short: "TV", blurb: "Sitcoms, cartoons, binge-worthy dramas and game shows. Cruise the channel wall.", unit: "EPISODES", c1: "#4cc3ff", c2: "#86efac", icon: "📺" },
  { id: "games", round: "LEVEL", name: "Game On", short: "GAMES", blurb: "Consoles, characters, franchises and Pokemon. Hover through a pixel kingdom.", unit: "LEVELS", c1: "#86efac", c2: "#ff5d9e", icon: "🎮" },
];

// ---- AP World History: Modern ("Time Dive" + one dive per unit). `group: "apwh"` puts them in their own section of the themed-dives sheet.
export const APWH_UNITS = [
  { n: 1, title: "The Global Tapestry", years: "1200-1450" },
  { n: 2, title: "Networks of Exchange", years: "1200-1450" },
  { n: 3, title: "Land-Based Empires", years: "1450-1750" },
  { n: 4, title: "Transoceanic Interconnections", years: "1450-1750" },
  { n: 5, title: "Revolutions", years: "1750-1900" },
  { n: 6, title: "Consequences of Industrialization", years: "1750-1900" },
  { n: 7, title: "Global Conflict", years: "1900-now" },
  { n: 8, title: "Cold War and Decolonization", years: "1900-now" },
  { n: 9, title: "Globalization", years: "1900-now" },
];
THEME_META.push(
  { id: "apwh", group: "apwh", round: "DIVE", name: "Time Dive", short: "TIME DIVE", blurb: "AP World History: Modern. Nine eras, one prompt each, from today back to 1200.", unit: "METRES", c1: "#e8b65c", c2: "#4fc3c3", icon: "⌛" },
  ...APWH_UNITS.map((u) => ({ id: `apwh${u.n}`, group: "apwh", round: "PROMPT", name: `Unit ${u.n}: ${u.title}`, short: `UNIT ${u.n}`, blurb: `${u.years}. Seven prompts from this unit.`, unit: "METRES", c1: "#e8b65c", c2: "#4fc3c3", icon: String(u.n) })),
);

// ---- Economics & Personal Finance ("Econ Dive" = one prompt from each topic, plus one dive per topic). `group: "econ"` gives them their own section of the sheet.
export const ECON_TOPICS = [
  { n: 1, title: "Foundations & Decisions" },
  { n: 2, title: "Microeconomics & Markets" },
  { n: 3, title: "Earnings, Taxes & Budgeting" },
  { n: 4, title: "Saving, Investing & Wealth" },
  { n: 5, title: "Credit, Borrowing & Housing" },
  { n: 6, title: "Insurance, Consumer Protection & Fraud" },
  { n: 7, title: "Macroeconomics & Trade" },
];
THEME_META.push(
  { id: "econ", group: "econ", round: "TOPIC", name: "Economics & Personal Finance", short: "ECON & FINANCE", blurb: "Dive deeper by finding the rarest correct answer in economics and money.", unit: "METRES", c1: "#f2c14e", c2: "#3fbf8f", icon: "\u{1F4B0}" },
  ...ECON_TOPICS.map((t) => ({ id: `econ${t.n}`, group: "econ", round: "PROMPT", name: t.title, short: `TOPIC ${t.n}`, blurb: `Seven prompts from this part of the course.`, unit: "METRES", c1: "#f2c14e", c2: "#3fbf8f", icon: String(t.n) })),
);
