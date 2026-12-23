// Where and when a story happens, read from its own words. Pure: used to turn
// the opening globe, to be honest about modern borders on an old map, and to
// notice a picture from the wrong century.
import type { Scene, Storyboard } from "./schema.ts";

const COUNTED = /^\s*(?:,\d|%|(?:people|men|women|soldiers|workers|tons?|miles|km|feet|metres|meters|years|dollars|pounds|ships|bales|cases|acres|copies|words|times|days|houses|banks|coins)\b)/i;
// "1832", "the 1830s", "the late 1700s", "the 18th century". A price or a head count is not a year.
export function yearsIn(text: string): number[] {
  const years = [...text.matchAll(/(?<![\d$£€¥,.])(1\d{3}|20[0-2]\d)(s?)(?!\d)/g)].filter((m) => !COUNTED.test(text.slice(m.index + m[0].length))).map((m) => {
    if (!m[2]) return Number(m[1]);
    const part = /\b(early|mid|late)[ -](?:the )?$/i.exec(text.slice(0, m.index))?.[1].toLowerCase(), long = part && m[1].endsWith("00") ? 100 : 10; // with "late", the 1700s are the century
    return Number(m[1]) + long * (part === "early" ? 0.15 : part === "late" ? 0.85 : 0.5);
  }).map(Math.floor);
  const centuries = [...text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)[ -]centur/gi)].map((m) => Number(m[1]) * 100 - 50).filter((y) => y >= 50 && y <= 2050);
  return [...years, ...centuries];
}
const middle = (list: number[]) => (list.length ? [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)] : undefined);

function textOf(s: Scene): string {
  const own = s.type === "title" ? [s.kicker, s.title, s.subtitle] : s.type === "map" ? [s.headline, s.subtitle] : s.type === "dataCallout" ? [s.headline, s.metric, s.sublabel] : s.type === "tabletop" ? [s.headline, ...s.parts.flatMap((p) => [p.label, p.note])]
    : s.type === "timeline" ? s.events.map((e) => e.date) : s.type === "versus" ? [s.headline, s.left.value, s.left.label, s.right.value, s.right.label] : s.type === "framedClip" || s.type === "dive" || s.type === "document" ? [s.caption] : s.type === "quote" ? [s.role] : s.type === "battle" ? [s.headline, s.opens, ...s.phases.map((p) => p.time)] : [];
  return [s.narrationText, ...own, ...s.layers.map((l) => (l.kind === "text" ? l.text : ""))].filter(Boolean).join(" \n ");
}
export const sceneYears = (s: Scene) => yearsIn(textOf(s));
export type Story = { place?: [number, number]; year?: number };
// A scene that names no year is taken to be in the time of the scene before it.
export function storyAt(sb: Storyboard, i: number): Story {
  const own = (k: number) => middle(sceneYears(sb.scenes[k]));
  let year: number | undefined;
  for (let k = i; k >= 0 && year === undefined; k--) year = own(k);
  for (let k = i + 1; k < sb.scenes.length && year === undefined; k++) year = own(k);
  return { place: placeOf(sb), year };
}
// The first map with something on it, or simply the first map.
export function placeOf(sb: Storyboard): [number, number] | undefined {
  const maps = sb.scenes.filter((s) => s.type === "map");
  const m = maps.find((s) => s.pins.length || s.highlights.length) ?? maps[0];
  return m && ((m.pins[0]?.coords ?? m.focusCoords) as [number, number]);
}
// Borders have moved a great deal since.
export const oldMap = (year: number | undefined) => year !== undefined && year < 1945;

// When a country came to be, as one state or on its own feet: only cases with
// one date that textbooks agree on. Names as on the map.
const founded: Record<string, number> = {
  "United States of America": 1776, Haiti: 1804, Paraguay: 1811, Argentina: 1816, Chile: 1818, Colombia: 1819, Mexico: 1821, Peru: 1821, Brazil: 1822, Bolivia: 1825, Uruguay: 1828, Greece: 1830, Ecuador: 1830, Venezuela: 1830, Belgium: 1830, Liberia: 1847,
  Italy: 1861, Canada: 1867, Germany: 1871, Australia: 1901, Cuba: 1902, Panama: 1903, "South Africa": 1910, Finland: 1917, Poland: 1918, Iceland: 1944, Ireland: 1922, Turkey: 1923, "Saudi Arabia": 1932,
  Jordan: 1946, Philippines: 1946, India: 1947, Pakistan: 1947, Israel: 1948, "North Korea": 1948, "South Korea": 1948, "Sri Lanka": 1948, Indonesia: 1945, Libya: 1951, Ghana: 1957, Malaysia: 1963, Nigeria: 1960, Senegal: 1960, Mali: 1960, Kenya: 1963, Algeria: 1962, Uganda: 1962, Jamaica: 1962, Zambia: 1964, Bangladesh: 1971, Angola: 1975, Mozambique: 1975, Zimbabwe: 1980, Namibia: 1990,
  Ukraine: 1991, Belarus: 1991, Kazakhstan: 1991, Uzbekistan: 1991, Croatia: 1991, Slovenia: 1991, Czechia: 1993, Slovakia: 1993, Eritrea: 1993,
};
// What is wrong with colouring in today's country for a story this old, if
// anything certain can be said.
export function outOfTime(country: string, year: number | undefined): string | null {
  if (year === undefined) return null;
  const from = founded[country], name = country === "United States of America" ? "the United States" : country;
  // Poland was a kingdom long before it was wiped off the map in 1795.
  if (from && year < from && !(country === "Poland" && year < 1795)) return `This fills in ${name} for a story in ${year}, but as the country on today's map it dates from ${from}.`;
  if (country === "United States of America" && year < 1845) return `This fills in ${name} as it is today. In ${year} it did not yet hold Texas, the Southwest or California.`;
  return null;
}
