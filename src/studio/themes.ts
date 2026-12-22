// Colour themes and font pairings. Scenes only ever read colours from here, so
// one click restyles a whole episode. Pure data, no React.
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
  alert: string;
  card: string;
  onCard: string;
  cardMuted: string;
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
} as const satisfies Record<string, Theme>;
export type ThemeId = keyof typeof themes;
export const themeIds = Object.keys(themes) as [ThemeId, ...ThemeId[]];

// Display face, its weight and size factor (faces differ a lot in width), text face.
// `em` is the average letter width, for fitting text to a box.
export type FontPair = { name: string; era?: string; display: string; weight: number; scale: number; em: number; upper?: boolean; text: string };
const sans = '"Studio Hanken", system-ui, sans-serif';
export const fontPairs = {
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
