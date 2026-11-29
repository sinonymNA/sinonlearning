// The full question bank and the fixed diagnostic form. Items carry the answer key, so only server code may import this module for grading;
// clients receive items through publicItem(), which removes keys, explanations and distractor feedback.
import { FUND } from "./bank-fund.mjs";
import { MICRO } from "./bank-micro.mjs";
import { MACRO } from "./bank-macro.mjs";
import { TRADE } from "./bank-trade.mjs";
import { EARN } from "./bank-earn.mjs";
import { CREDIT } from "./bank-credit.mjs";
import { PROTECT } from "./bank-protect.mjs";
import { bankIds, validateItem } from "./qbuild.mjs";
import { DOMAINS, STANDARDS, SKILLS, LESSONS, GROUPS } from "./taxonomy.mjs";

export const BANK_VERSION = "2026.1";
export const BANK = bankIds([...FUND, ...MICRO, ...MACRO, ...TRADE, ...EARN, ...CREDIT, ...PROTECT]);
BANK.forEach((q) => validateItem(q));
export const ITEM = new Map(BANK.map((q) => [q.id, q]));
const order = new Map(SKILLS.map((s, i) => [s.id, i]));
const domOrder = new Map(DOMAINS.map((d, i) => [d.id, i]));

/** The fixed 50-item diagnostic, in blueprint domain order, then course order within a domain. */
export const DIAGNOSTIC = BANK.filter((q) => q.role === "diag").sort((a, b) => domOrder.get(a.domain) - domOrder.get(b.domain) || order.get(a.skill) - order.get(b.skill));
export const DIAG_IDS = DIAGNOSTIC.map((q) => q.id);
export const itemsFor = (skillId, roles) => BANK.filter((q) => q.skill === skillId && (!roles || roles.includes(q.role)));
export const lessonItems = (lessonId, role) => BANK.filter((q) => q.lesson === lessonId && q.role === role);
export const groupItems = (groupId, role) => BANK.filter((q) => q.group === groupId && q.role === role);

/** What a student's browser may see: no key, no explanation, no feedback. */
export function publicItem(q) {
  const out = { id: q.id, v: q.v, kind: q.kind, skill: q.skill, domain: q.domain, stem: q.stem, fig: q.fig || null, pts: q.pts };
  if (q.kind === "mc" || q.kind === "ms") out.choices = q.choices;
  if (q.kind === "ms") out.multi = true;
  if (q.kind === "match") { out.cats = q.cats; out.rows = q.rows; }
  if (q.kind === "num") { out.unit = q.unit; out.decimals = q.decimals; }
  return out;
}

/** Standards -> skills -> questions and lessons: every component skill with the evidence available for it. */
export function coverageMatrix() {
  return STANDARDS.map((std) => ({
    standard: std.id, domain: std.domain, lesson: std.lesson, group: std.group, name: std.name,
    skills: std.skills.map((sk) => {
      const qs = BANK.filter((q) => q.skill === sk.id), by = (r) => qs.filter((q) => q.role === r).length;
      return { skill: sk.id, name: sk.name, diagnostic: by("diag"), followup: by("follow"), independent: by("indep"), guided: by("guided"), mixed: by("mixed"), lesson: std.lesson };
    }),
  }));
}
export const SUMMARY = () => ({ items: BANK.length, diagnostic: DIAGNOSTIC.length, skills: SKILLS.length, standards: STANDARDS.length, lessons: LESSONS.length, groups: GROUPS.length });
