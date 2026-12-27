export type Term = { word: string; meaning: string; why: string };
export type Question = { stem: string; choices: string[]; right: number; why: string };
export type Table = { title: string; head: string[]; rows: string[][] };
export type Topic = {
  id: string; ask: string; open: string; short: string; pic: { caption: string; look: string }; tell: { head: string; text: string }[];
  art: { kind: "map" | "chart"; title: string; spec?: string; from?: string };
  times: { when: string; what: string }[]; terms: Term[]; sort: Table; facts: string[]; watch: string;
  mc: Question[]; sa: { lead: string; parts: { ask: string; answer: string }[] };
};
export type Guide = { unit: number; big: string; years: { when: string; what: string }[]; tables: Table[]; wrong: { no: string; yes: string }[]; ask: string[]; topics: Topic[] };
export function parseGuide(text: string, unit: number): Guide;
export const GUIDES: Guide[];
export function guideOf(unit: number): Guide | null;
export function topicOf(id: string): (Topic & { unit: number; name: string; unitName: string }) | null;
export function guideFaults(guides?: Guide[]): string[];
