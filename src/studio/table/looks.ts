// How the table is dressed. A look is only paint, light and print: the same
// things in the same places, so a film can change its look at any time.
import type { LookId } from "./schema.ts";

export type Look = {
  name: string; about: string;
  kind: "lit" | "comic" | "banknote" | "collage";
  back: [string, string]; floor?: string; // top and bottom of the room; a table of another colour
  ink: string; onInk: string; accent: string; onAccent: string; // words on the room, and the card the story is about
  card: string; cardInk: string;
  sun: [number, number, number]; key: number; fill: number; low: number; wide: number; warm: [string, string]; // direction, strengths, how soft the shadow is, colour of the two lights
  rough: number; coat: number; lumps: number; wood: number; mirror: number; lens: number; env: number;
  edge: number; // how far words stay from the edge of the picture, in 1080ths
  steps?: number; // pictures a second, for what was moved by hand
};
export const looks: Record<LookId, Look> = {
  toys: { name: "Toy world", about: "Painted wood, little people, daylight", edge: 44, kind: "lit", back: ["#BFDCD6", "#8FC2BA"], ink: "#17494B", onInk: "#FFFFFF", accent: "#FFC933", onAccent: "#2E2208", card: "#FFFFFF", cardInk: "#173A3C", sun: [-0.62, 1, 0.55], key: 0.78, fill: 0.86, low: 0.1, wide: 0.1, warm: ["#FFF1DC", "#E4F1FF"], rough: 0.42, coat: 0.5, lumps: 0, wood: 0.35, mirror: 0, lens: 0.003, env: 0.5 },
  clay: { name: "Clay", about: "Pressed by thumbs and moved by hand", edge: 44, kind: "lit", back: ["#D9ABA0", "#E9C6B6"], floor: "#7FB8AA", ink: "#4B2A24", onInk: "#FFF6E6", accent: "#FFCB45", onAccent: "#3A2408", card: "#FFF6E6", cardInk: "#4B2A24", sun: [-0.8, 1, 0.65], key: 0.8, fill: 0.8, low: 0.12, wide: 0.17, warm: ["#FFE8CF", "#F1E6FF"], rough: 0.78, coat: 0.06, lumps: 1, wood: 0, mirror: 0, lens: 0.007, env: 0.25, steps: 12 },
  studio: { name: "Studio", about: "Dark room, one lamp, shining floor", edge: 44, kind: "lit", back: ["#16365F", "#070C16"], floor: "#3A2B22", ink: "#FFFFFF", onInk: "#0B1220", accent: "#FFC933", onAccent: "#231A05", card: "#131D2E", cardInk: "#FFFFFF", sun: [-0.85, 0.85, 0.25], key: 1.5, fill: 0.62, low: 0.07, wide: 0.13, warm: ["#FFE3BD", "#7FA8FF"], rough: 0.3, coat: 0.55, lumps: 0, wood: 0, mirror: 0.27, lens: 0.007, env: 1.15 },
  banknote: { name: "Banknote", about: "Engraved in green ink, like money", edge: 96, kind: "banknote", back: ["#DFE8D3", "#DFE8D3"], ink: "#17483A", onInk: "#E8EFDD", accent: "#A3271F", onAccent: "#FFF6E6", card: "#E8EFDD", cardInk: "#17483A", sun: [-0.8, 1, 0.5], key: 0.95, fill: 0.62, low: 0.08, wide: 0.1, warm: ["#FFFFFF", "#FFFFFF"], rough: 0.8, coat: 0, lumps: 0, wood: 0, mirror: 0, lens: 0, env: 0 },
  collage: { name: "Torn collage", about: "Cut out of magazines and pasted down", edge: 44, kind: "collage", back: ["#D8C6A2", "#C8322A"], ink: "#1B1815", onInk: "#FBF3DF", accent: "#F6C62E", onAccent: "#1B1815", card: "#FBF3DF", cardInk: "#1B1815", sun: [-0.7, 1, 0.6], key: 0.92, fill: 0.7, low: 0.1, wide: 0.1, warm: ["#FFFFFF", "#FFFFFF"], rough: 0.8, coat: 0, lumps: 0, wood: 0, mirror: 0, lens: 0, env: 0, steps: 12 },
  comic: { name: "Comic book", about: "Fat ink, dots and loud colour", edge: 52, kind: "comic", back: ["#FFD23C", "#FFB01F"], ink: "#111111", onInk: "#FFFFFF", accent: "#D7261E", onAccent: "#FFFFFF", card: "#FFFFFF", cardInk: "#111111", sun: [-0.8, 1, 0.6], key: 1, fill: 0.6, low: 0.06, wide: 0.05, warm: ["#FFFFFF", "#FFFFFF"], rough: 0.8, coat: 0, lumps: 0, wood: 0, mirror: 0, lens: 0, env: 0 },
};
