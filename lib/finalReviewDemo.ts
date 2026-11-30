/* eslint-disable @typescript-eslint/no-explicit-any */
// A demo class for the Final Exam Review: made-up students with realistic results, so a teacher can look around the reports and the
// student review pages without waiting for a real class. Everything lives on its own link (slug "econdemo"), so it never touches real data.
import { randomUUID } from "crypto";
import { query } from "./db";
import * as db from "./finalReviewDb";
import { BANK, BANK_VERSION, DIAGNOSTIC } from "./finalreview/bank.mjs";
import { buildPlan, scoreDiagnostic } from "./finalreview/engine.mjs";
import { nameKey } from "./finalreview/code.mjs";

export const DEMO_SLUG = "econdemo";
const DEMO_ID = "00000000-0000-4000-8000-0000000000f2";
export const DEMO_STUDENT = { name: "Demo Student", code: "0427" };

const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NAMES = ["Ava M", "Noah T", "Mia R", "Liam K", "Zoe P", "Eli S", "Ivy N", "Owen B", "Luna G", "Max D", "Nia H", "Cole F", "Ruby J", "Kai W", "Tess L", "Gus A", "Faith C", "Jude V", "Maya Q", "Theo Z", "Lena Y", "Ben O", "Cara E", "Dax U"];
const PERIODS = ["3rd", "5th", "7th"];

const respFor = (q: any, right: boolean) => {
  if (q.kind === "mc") return { choice: right ? q.key : q.choices.find((c: any) => c.id !== q.key).id };
  if (q.kind === "ms") return { choices: right ? q.key : [q.choices.find((c: any) => !q.key.includes(c.id)).id] };
  if (q.kind === "match") return { rows: right ? q.key : q.key.map((k: number) => (k === 0 ? 1 : 0)) };
  return { value: String(right ? q.key : q.key + 7) };
};

async function ensureDemoLink() {
  await db.ensureFinalReviewSchema();
  await query(`INSERT INTO fr_links (id, class_id, slug, title, ai_enabled, archive_at, delete_after) VALUES ($1, NULL, $2, 'DEMO: Economics final review (made-up students)', false, now() + interval '30 days', now() + interval '37 days') ON CONFLICT DO NOTHING`, [DEMO_ID, DEMO_SLUG]);
  await query(`UPDATE fr_links SET enabled = true, archive_at = now() + interval '30 days', delete_after = now() + interval '37 days' WHERE id = $1`, [DEMO_ID]);
  return (await db.getLinkById(DEMO_ID))!;
}

export async function loadDemo(): Promise<{ link: db.Link; students: number }> {
  const link = await ensureDemoLink();
  await query(`DELETE FROM fr_attempts WHERE link_id = $1`, [link.id]);
  const rand = rng(20261130), used = new Set<string>([DEMO_STUDENT.code]);
  const newCode = () => { for (;;) { const c = String(Math.floor(rand() * 10000)).padStart(4, "0"); if (!used.has(c)) { used.add(c); return c; } } };
  const day = 864e5, now = Date.now();
  const roster = [{ name: DEMO_STUDENT.name, period: "3rd", ability: 0.55, engaged: true, code: DEMO_STUDENT.code, partial: false, help: false }, ...NAMES.map((name, i) => ({ name, period: PERIODS[i % 3], ability: 0.2 + rand() * 0.75, engaged: rand() < 0.65, code: newCode(), partial: i >= NAMES.length - 3, help: i === 2 || i === 9 }))];
  let made = 0;
  for (const s of roster) {
    const answers: Record<string, any> = {}, upto = s.partial ? 14 + Math.floor(rand() * 15) : DIAGNOSTIC.length;
    DIAGNOSTIC.slice(0, upto).forEach((q: any, i: number) => {
      if (rand() < (1 - s.ability) * 0.1) return;
      const right = rand() < Math.min(0.97, Math.max(0.05, s.ability + (q.dok === 1 ? 0.12 : q.dok === 3 ? -0.18 : 0)));
      answers[q.id] = { resp: respFor(q, right), unsure: rand() < (right ? 0.12 : 0.3), flagged: rand() < 0.06, t: 1000 + i };
    });
    const started = new Date(now - (1 + Math.floor(rand() * 3)) * day - Math.floor(rand() * 6e6));
    if (s.partial) {
      await query(`INSERT INTO fr_attempts (id, link_id, bank_version, status, answers, rev, current_index, started_at, updated_at, last_seen_at, nickname, period, name_key) VALUES ($1,$2,$3,'in_progress',$4::jsonb,3,$5,$6,$6,$6,$7,$8,$9)`, [randomUUID(), link.id, BANK_VERSION, JSON.stringify(answers), upto - 1, started, s.name, s.period, nameKey(s.name)]);
      made++; continue;
    }
    const result = scoreDiagnostic(answers), plan = buildPlan(result), id = randomUUID(), submitted = new Date(started.getTime() + (25 + Math.floor(rand() * 20)) * 60000);
    await query(`INSERT INTO fr_attempts (id, link_id, code, bank_version, status, answers, rev, current_index, result, plan, started_at, submitted_at, updated_at, last_seen_at, nickname, period, name_key) VALUES ($1,$2,$3,$4,'submitted',$5::jsonb,4,49,$6::jsonb,$7::jsonb,$8,$9,$9,$9,$10,$11,$12)`,
      [id, link.id, s.code, BANK_VERSION, JSON.stringify(answers), JSON.stringify(result), JSON.stringify(plan), started, submitted, s.name, s.period, nameKey(s.name)]);
    if (s.engaged) {
      const lessons: string[] = plan.top.slice(0, 1 + Math.floor(rand() * 3));
      for (const l of lessons) {
        await query(`INSERT INTO fr_progress (attempt_id, lesson_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, l]);
        const items = [...BANK.filter((q: any) => q.lesson === l && q.role === "guided").slice(0, 2), ...BANK.filter((q: any) => q.lesson === l && q.role === "indep").slice(0, 2)];
        for (const q of items) {
          if (rand() < 0.15) continue;
          const guided = q.role === "guided", right = rand() < Math.min(0.95, s.ability + (guided ? 0.2 : 0)), tries = guided && !right && rand() < 0.5 ? 2 : 1;
          await query(`INSERT INTO fr_events (attempt_id, client_key, item_id, role, response, correct, ratio, hints, tries, unsure, created_at) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING`, [id, randomUUID(), q.id, q.role, JSON.stringify(respFor(q, right)), right, right ? 1 : 0, guided && rand() < 0.5 ? 1 : 0, tries, !right && rand() < 0.3, new Date(submitted.getTime() + 60000 * (5 + Math.floor(rand() * 400)))]);
        }
      }
    }
    if (s.help) await db.createHelp(id, plan.top[0], null, "I do not get step 2");
    made++;
  }
  return { link, students: made };
}

export async function removeDemo() { await db.ensureFinalReviewSchema(); await query(`DELETE FROM fr_links WHERE id = $1`, [DEMO_ID]); }
export async function listOpenLinks() { await db.ensureFinalReviewSchema(); return (await query<db.Link>(`SELECT * FROM fr_links WHERE class_id IS NULL ORDER BY created_at`)).rows; }
