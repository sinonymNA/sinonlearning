// Script to storyboard: reads a plain narration script and drafts the scenes.
// Fixed rules, no AI service: places become maps, numbers become callouts,
// quotations become quote cards, lists of dates become timelines, and the rest
// becomes clip scenes waiting for a picture.
import { blankScene, newId, type Scene } from "./schema.ts";
import { placesIn, type CountryInfo, type Place } from "./places.ts";

export const WORDS_PER_SECOND = 2.6; // an unhurried narrator
export const readingTime = (text: string) => {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(120, Math.max(3, Math.round((words / WORDS_PER_SECOND + 0.7) * 2) / 2));
};

const trim = (s: string, max: number) => {
  const t = s.trim().replace(/[.;:,]+$/, "");
  if (t.length <= max) return t;
  return t.slice(0, t.lastIndexOf(" ", max)) + "…";
};
const YEAR = /\b(1[0-9]{3}|20[0-9]{2}|[1-9][0-9]{0,3} (?:BCE?|CE|AD))\b/;
const METRIC =
  /(?:[$£€¥]\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:thousand|million|billion|trillion))?|\d[\d,]*(?:\.\d+)?\s?(?:%|percent|per cent|thousand|million|billion|trillion|times|tons?|tonnes|miles|kilometres|kilometers|soldiers|people|ships|years|days|deaths)|\d{1,3}(?:,\d{3})+)/i;
const QUOTE = /[“"]([^”"]{12,240})[”"]\s*(?:[-–—,]+\s*)?(.*)$/;
const DATED = /^\s*(?:[-*•]\s*)?((?:1[0-9]{3}|20[0-9]{2})s?|\d{1,4} (?:BCE?|CE|AD))\s*[:–—-]\s*(.+)$/;
const MOVES = /\b(from|to|across|between|sailed|shipped|marched|route|trade[ds]?|traded|sent|flowed|spread|invaded|travell?ed|crossed|exported|imported)\b/i;

// The frame that holds a set of places.
export function frameFor(places: { coords: [number, number]; zoom: number }[]): { focusCoords: [number, number]; zoom: number } {
  if (places.length === 1) return { focusCoords: places[0].coords, zoom: places[0].zoom };
  const rad = Math.PI / 180;
  const v = places.map(({ coords: [lon, lat] }) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)]);
  const sum = v.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  const n = Math.hypot(...sum) || 1;
  const c = sum.map((x) => x / n);
  const spread = Math.max(...v.map((p) => Math.acos(Math.min(1, Math.max(-1, p[0] * c[0] + p[1] * c[1] + p[2] * c[2])))));
  return {
    focusCoords: [Math.round((Math.atan2(c[1], c[0]) / rad) * 100) / 100, Math.round((Math.asin(c[2]) / rad) * 100) / 100],
    zoom: Math.round(Math.min(14, Math.max(0.95, 0.72 / Math.max(0.05, spread))) * 10) / 10,
  };
}

export function mapFor(places: Place[], text: string, more: object = {}): Scene {
  const spots = places.slice(0, 4);
  const cities = spots.filter((p) => !p.country);
  const year = YEAR.exec(text)?.[1];
  const link = spots.length >= 2 && MOVES.test(text);
  return blankScene("map", {
    projection: "orthographic",
    ...frameFor(spots),
    headline: [spots[0].name, year].filter(Boolean).join(", "),
    pins: cities.map((p) => ({ label: p.name, coords: p.coords })),
    highlights: spots.filter((p) => p.country).map((p) => ({ country: p.country!, label: p.name })),
    routes: link ? [{ from: spots[0].coords, to: spots[1].coords }] : [],
    ...more,
  });
}

// Words that mean there is footage to find, and which screen it belongs on.
const SCREENS = [
  ["tv", /\b(tv|television|televised|broadcast|newscast|commercials?)\b/i],
  ["computer", /\b(internet|website|computers?|online|video games?|dot-com)\b/i],
  ["cinema", /\b(newsreels?|movies?|cinemas?|hollywood|silent film|footage)\b/i],
  ["painting", /\b(painted|paintings?|portrait)\b/i],
] as const;

function sceneFor(text: string, countries: CountryInfo[], recent: Scene["type"][]): Scene {
  const common = { narrationText: text, durationInSeconds: readingTime(text) };
  const quote = QUOTE.exec(text);
  if (quote && quote[1].length > text.length * 0.4) {
    const speaker = quote[2].replace(/^(said|wrote|declared|by)\s+/i, "").replace(/[.]+$/, "");
    return blankScene("quote", { ...common, quote: quote[1], speaker: trim(speaker, 40) });
  }
  const screen = SCREENS.find(([, words]) => words.test(text))?.[0];
  if (screen && !recent.slice(-4).includes("dive"))
    return blankScene("dive", { ...common, screen, label: "", durationInSeconds: Math.max(8, common.durationInSeconds) });
  const places = placesIn(text, countries);
  // The same kind of scene three times running is dull; prefer a change.
  const tired = (t: Scene["type"]) => recent.length >= 2 && recent.slice(-2).every((r) => r === t);
  const metric = METRIC.exec(text)?.[0];
  if (metric && (!places.length || recent.at(-1) === "map") && !tired("dataCallout"))
    return blankScene("dataCallout", { ...common, headline: trim(text.split(/[.!?]/)[0], 60), metric: metric.trim().replace(/\s?per ?cent/i, "%") });
  if (places.length && !tired("map")) return mapFor(places, text, common);
  if (metric && !tired("dataCallout")) return blankScene("dataCallout", { ...common, headline: trim(text.split(/[.!?]/)[0], 60), metric: metric.trim() });
  return blankScene("framedClip", { ...common, frameStyle: (["evidenceCard", "torn", "fullBleed"] as const)[recent.length % 3] });
}

// One scene per paragraph. A long paragraph is split at sentence ends.
export function scriptToScenes(script: string, countries: CountryInfo[]): { title: string; scenes: Scene[] } {
  const lines = script.replace(/\r/g, "").split("\n");
  const scenes: Scene[] = [];
  let title = "";
  let para: string[] = [];
  let dated: { date: string; label: string }[] = [];
  const recent = () => scenes.map((s) => s.type);
  const flushDates = () => {
    if (dated.length >= 2) {
      const narrationText = dated.map((e) => `${e.date}: ${e.label}`).join(" ");
      scenes.push(blankScene("timeline", { headline: undefined, narrationText, durationInSeconds: Math.max(dated.length * 2, readingTime(narrationText)), events: dated.slice(0, 12).map((e) => ({ date: e.date, label: trim(e.label, 60) })) }));
    } else if (dated.length) para.push(`${dated[0].date}: ${dated[0].label}`);
    dated = [];
  };
  const flush = () => {
    const text = para.join(" ").replace(/\s+/g, " ").trim();
    para = [];
    if (!text) return;
    const sentences = text.match(/[^.!?]+(?:[.!?]+["”’)]*|$)\s*/g) ?? [text];
    let chunk = "";
    const out: string[] = [];
    for (const s of sentences) {
      if (chunk && (chunk + s).trim().split(/\s+/).length > 34) {
        out.push(chunk.trim());
        chunk = "";
      }
      chunk += s;
    }
    if (chunk.trim()) out.push(chunk.trim());
    for (const t of out) scenes.push(sceneFor(t, countries, recent()));
  };
  for (const line of lines) {
    const heading = /^\s*#+\s+(.+)$/.exec(line);
    const date = DATED.exec(line);
    if (heading) {
      flush();
      flushDates();
      title ||= heading[1].trim();
      scenes.push(blankScene("title", { title: heading[1].trim(), kicker: undefined, durationInSeconds: 3.5 }));
    } else if (date) {
      flush();
      dated.push({ date: date[1], label: date[2].trim() });
    } else if (!line.trim()) {
      flushDates();
      flush();
    } else {
      flushDates();
      para.push(line.trim());
    }
  }
  flushDates();
  flush();
  if (scenes.length && scenes[0].type !== "title") {
    title = trim(/^.*?[.!?](?=\s|$)/.exec(scenes[0].narrationText)?.[0] ?? scenes[0].narrationText, 84); // a question keeps its question mark
    // The opening line is spoken over the title card itself.
    const first = scenes[0];
    if (first.type === "framedClip") scenes[0] = blankScene("title", { title, kicker: undefined, narrationText: first.narrationText, durationInSeconds: first.durationInSeconds });
    else scenes.unshift(blankScene("title", { title, kicker: undefined, durationInSeconds: 3 }));
  }
  return { title: title || "Untitled episode", scenes: scenes.map((s) => ({ ...s, id: newId(s.type) })) };
}
