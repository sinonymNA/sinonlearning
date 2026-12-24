export type Topic = { id: string; ask: string; tell: string[]; terms: { word: string; meaning: string; why: string }[]; facts: string[]; watch: string; quick: { ask: string; answer: string } | null };
export type Guide = { unit: number; big: string; years: { when: string; what: string }[]; tables: { title: string; head: string[]; rows: string[][] }[]; wrong: { no: string; yes: string }[]; ask: string[]; topics: Topic[] };
export function parseGuide(text: string, unit: number): Guide;
export const GUIDES: Guide[];
export function guideOf(unit: number): Guide | null;
export function topicOf(id: string): (Topic & { unit: number; name: string; unitName: string }) | null;
export function guideFaults(): string[];
