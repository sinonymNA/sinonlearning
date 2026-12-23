// Colour themes and font pairings. Scenes only ever read colours from here, so
// one click restyles a whole episode. Pure data, no React.
export type World = "journal" | "museum" | "warroom" | "newsreel" | "comic" | "casefile";
export type Theme = {
  name: string;
  bg: string; // cards-free backdrop
  contour: string; // map contour lines on the backdrop
  ocean: string;
  waterline: string; // rings around the coast
  land: string;
  landSide: string; // the land's drop edge
  border: string;
  highlight: string; // highlighted countries
  ink: string; // text on the backdrop
  muted: string;
  accent: string;
  onAccent: string;
  bright?: string; // the accent as lettering on the backdrop, where the accent itself would sink
  alert: string;
  card: string;
  onCard: string;
  cardMuted: string;
  // A theme with a world of its own: a journal you leaf through, a museum you walk through.
  world?: World;
  fonts?: string; // the pair that suits it, set along with it
  about?: string;
  sides?: [string, string]; // the two halves of a versus
  econ?: EconLook; // how money, charts and props are drawn; left out, it is worked out from the rest
};
// Colours for the economics scenes. `series` are the parts of a whole, each
// readable next to its neighbours; good and bad also differ in pattern.
export type EconLook = {
  series: string[]; good: string; bad: string;
  sheet: string; onSheet: string; // receipts, tags and cards
  ground: string; groundEdge: string; wall: string; // the counter or table, and what is behind it
  line?: "ink" | "soft" | "none"; dots?: boolean; // how props are printed
};

export const themes = {
  atlas: {
    name: "Atlas green",
    bg: "#0B3D2C", contour: "#175A42", ocean: "#0F5039", waterline: "#2C8461", land: "#F4FBF6", landSide: "#083024", border: "#A5CDB8", highlight: "#38C172",
    ink: "#FFFFFF", muted: "#B9DCCB", accent: "#C4F54A", onAccent: "#0B2E21", alert: "#FF5A4E", card: "#FFFFFF", onCard: "#0B2E21", cardMuted: "#4F6F61",
  },
  daylight: {
    name: "White and green",
    bg: "#FFFFFF", contour: "#DDF0E5", ocean: "#E4F4EB", waterline: "#A9D9BF", land: "#1F8F5F", landSide: "#0F5E3C", border: "#6CC29A", highlight: "#0B3D2C",
    ink: "#0B2E21", muted: "#4F6F61", accent: "#0E9F5E", onAccent: "#FFFFFF", alert: "#E5383B", card: "#0B3D2C", onCard: "#FFFFFF", cardMuted: "#B9DCCB",
  },
  midnight: {
    name: "Night forest",
    bg: "#06170F", contour: "#0E2E20", ocean: "#081F15", waterline: "#17573D", land: "#1B6647", landSide: "#030D08", border: "#3A9670", highlight: "#3DF08F",
    ink: "#F2FFF8", muted: "#8FB8A4", accent: "#3DF08F", onAccent: "#04140C", alert: "#FF6B5E", card: "#F2FFF8", onCard: "#06170F", cardMuted: "#4F6F61",
  },
  classic: {
    name: "Navy and gold",
    bg: "#0F172A", contour: "#1D2A44", ocean: "#0F172A", waterline: "#2A3B5A", land: "#E5DEC9", landSide: "#060B17", border: "#A89F86", highlight: "#F59E0B",
    ink: "#F8FAFC", muted: "#A3B1C6", accent: "#F59E0B", onAccent: "#1C1204", alert: "#EF4444", card: "#F8FAFC", onCard: "#0F172A", cardMuted: "#55637A",
  },
  journal: {
    name: "Tattered journal", about: "Worn pages, ink, old maps. Turns like a book.", world: "journal", fonts: "letterpress", sides: ["#F3E6C6", "#3A2414"],
    bg: "#E8D7B2", contour: "#CDB689", ocean: "#DCC89B", waterline: "#8A6A3C", land: "#F7EED6", landSide: "#2E1D10", border: "#A08150", highlight: "#B4503A",
    ink: "#2A1A0E", muted: "#64492B", accent: "#9B2C22", onAccent: "#FFF4DC", alert: "#B3261E", card: "#FBF3DE", onCard: "#2A1A0E", cardMuted: "#64492B",
  },
  museum: {
    name: "Museum walk", about: "A lit gallery. You walk from piece to piece.", world: "museum", fonts: "gallery", sides: ["#1F4452", "#5C2027"],
    bg: "#173540", contour: "#24505F", ocean: "#B9CBC4", waterline: "#5F8583", land: "#F3E7C9", landSide: "#10242C", border: "#A58B57", highlight: "#C0582F",
    ink: "#F8F0DC", muted: "#C6CFC4", accent: "#E2B354", onAccent: "#21170A", alert: "#E4572E", card: "#F8F0DC", onCard: "#1C2A2E", cardMuted: "#55625E",
  },
  casefile: {
    name: "Case file", about: "A cork board, photographs, red string. History as a cold case.", world: "casefile", fonts: "typed", sides: ["#2F3F4A", "#7C1F1B"],
    bg: "#6A4A2C", contour: "#8A6238", ocean: "#C4D0CC", waterline: "#7F9696", land: "#F4EDDA", landSide: "#2A1A0E", border: "#A5987A", highlight: "#B4392C",
    ink: "#FFF7E4", muted: "#EADBBD", accent: "#C62828", onAccent: "#FFFFFF", bright: "#FFD667", alert: "#E53935", card: "#FBF8EF", onCard: "#1E1A16", cardMuted: "#5E564C",
  },
  warroom: {
    name: "War room", about: "Maps under a lamp, red pencil, orders on the table.", world: "warroom", fonts: "rally", sides: ["#3B5546", "#7A2A20"],
    bg: "#3A3826", contour: "#5A573E", ocean: "#A9BDB4", waterline: "#64847C", land: "#E9DDB8", landSide: "#1B1D14", border: "#9A8A5C", highlight: "#4C6B57",
    ink: "#F6EFD8", muted: "#D2CBAE", accent: "#D23B2A", onAccent: "#FFFFFF", bright: "#FF7B5E", alert: "#D23B2A", card: "#EADFBF", onCard: "#23251A", cardMuted: "#5F5C43",
  },
  newsreel: {
    name: "Newsreel", about: "The silent screen of the 1920s. Pictures turn black and white.", world: "newsreel", fonts: "jazz", sides: ["#34312D", "#DCD7CB"],
    bg: "#191816", contour: "#3A3733", ocean: "#45423D", waterline: "#7A756B", land: "#DAD5C9", landSide: "#0B0A0A", border: "#8F8A7E", highlight: "#625D53",
    ink: "#F4F0E6", muted: "#BDB7AA", accent: "#E3BF6A", onAccent: "#17130A", alert: "#C4513F", card: "#EFEBE1", onCard: "#171512", cardMuted: "#5E594F",
  },
  comic: {
    name: "Comic book", about: "Halftone dots, fat black lines, loud colours.", world: "comic", fonts: "comic", sides: ["#E8322B", "#1C62B8"],
    bg: "#17549F", contour: "#0E3E80", ocean: "#8FD3F4", waterline: "#2F86C8", land: "#FFF3B8", landSide: "#111111", border: "#C9A53A", highlight: "#F0433A",
    ink: "#FFFFFF", muted: "#E3F0FF", accent: "#FFD91A", onAccent: "#111111", alert: "#E8322B", card: "#FFFFFF", onCard: "#111111", cardMuted: "#474747",
  },
  everyday: {
    name: "Everyday Economics", about: "Cream paper, ink and cobalt. Made for money, costs and choices.", fonts: "modern", sides: ["#244BDA", "#CA4C2C"],
    bg: "#F6F1E7", contour: "#E9E0CE", ocean: "#DCE6EE", waterline: "#8FA6C4", land: "#F2DDAE", landSide: "#172337", border: "#A08C5C", highlight: "#CA4C2C",
    ink: "#172337", muted: "#55607A", accent: "#244BDA", onAccent: "#FFFFFF", alert: "#B93A1C", card: "#FFFDF7", onCard: "#172337", cardMuted: "#55607A",
    econ: { series: ["#CA4C2C", "#244BDA", "#E7B74A", "#7E9BF0", "#8A4F7D", "#C9A27A", "#2F7F8C", "#D98BA0"], good: "#83C9AC", bad: "#B93A1C", sheet: "#FFFDF7", onSheet: "#172337", ground: "#D9694A", groundEdge: "#A9432A", wall: "#F6F1E7", line: "ink", dots: true },
  },
} as const satisfies Record<string, Theme>;
export type ThemeId = keyof typeof themes;
export const themeIds = Object.keys(themes) as [ThemeId, ...ThemeId[]];

// Display face, its weight and size factor (faces differ a lot in width), text face.
// `em` is the average letter width, for fitting text to a box.
export type FontPair = { name: string; era?: string; display: string; weight: number; scale: number; em: number; upper?: boolean; text: string };
const sans = '"Studio Hanken", system-ui, sans-serif';
export const fontPairs = {
  letterpress: { name: "Letterpress", era: "1600s to 1800s", display: '"Studio Fell", serif', weight: 400, scale: 1.14, em: 0.47, text: '"Studio Elite", monospace' },
  gallery: { name: "Gallery", era: "Museum labels", display: '"Studio DM Serif", serif', weight: 400, scale: 1.06, em: 0.52, text: sans },
  chunky: { name: "Chunky", display: '"Studio Dela", sans-serif', weight: 400, scale: 0.84, em: 0.74, text: sans },
  poster: { name: "Poster", display: '"Studio Anton", sans-serif', weight: 400, scale: 1.12, em: 0.49, upper: true, text: sans },
  bubble: { name: "Bubble", display: '"Studio Fredoka", sans-serif', weight: 700, scale: 1, em: 0.57, text: '"Studio Nunito", sans-serif' },
  modern: { name: "Modern", display: '"Studio Bricolage", sans-serif', weight: 800, scale: 1, em: 0.58, text: sans },
  broadsheet: { name: "Broadsheet", display: '"Studio Abril", serif', weight: 400, scale: 1.02, em: 0.55, text: sans },
  marker: { name: "Marker", display: '"Studio Marker", cursive', weight: 400, scale: 0.94, em: 0.68, text: sans },
  empire: { name: "Empire", era: "Rome, monuments", display: '"Studio Cinzel", serif', weight: 800, scale: 0.98, em: 0.71, text: sans },
  medieval: { name: "Medieval", era: "Knights, plague", display: '"Studio Pirata", serif', weight: 400, scale: 1.3, em: 0.43, text: sans },
  royal: { name: "Royal", era: "Courts, letters", display: '"Studio Playfair", serif', weight: 900, scale: 1.04, em: 0.57, text: sans },
  western: { name: "Western", era: "Gold rush", display: '"Studio Rye", serif', weight: 400, scale: 0.92, em: 0.65, text: sans },
  wanted: { name: "Wanted", era: "1800s posters", display: '"Studio Alfa", serif', weight: 400, scale: 0.92, em: 0.67, text: sans },
  jazz: { name: "Jazz Age", era: "1920s", display: '"Studio Limelight", serif', weight: 400, scale: 1, em: 0.66, text: sans },
  rally: { name: "Rally", era: "1930s posters", display: '"Studio Staatliches", sans-serif', weight: 400, scale: 1.26, em: 0.46, upper: true, text: sans },
  typed: { name: "Typewriter", era: "Case files", display: '"Studio Elite", monospace', weight: 400, scale: 0.98, em: 0.64, text: sans },
  atomic: { name: "Atomic", era: "1950s", display: '"Studio Righteous", sans-serif', weight: 400, scale: 1.04, em: 0.58, text: sans },
  comic: { name: "Comic", era: "Pow!", display: '"Studio Bangers", sans-serif', weight: 400, scale: 1.2, em: 0.45, upper: true, text: sans },
  groovy: { name: "Groovy", era: "1970s", display: '"Studio Shrikhand", serif', weight: 400, scale: 1.04, em: 0.64, text: sans },
  arcade: { name: "Arcade", era: "1980s", display: '"Studio Press", monospace', weight: 400, scale: 0.58, em: 1.02, upper: true, text: sans },
} as const satisfies Record<string, FontPair>;
export type FontPairId = keyof typeof fontPairs;
export const fontPairIds = Object.keys(fontPairs) as [FontPairId, ...FontPairId[]];
export const handFont = '"Studio Hand", cursive';
