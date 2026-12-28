// Puts on the site what "Google Slides" on a unit's page is built from:
//   node scripts/materials-deck.mjs <layoutDir> <infoDir> [ids]
// <layoutDir>/<id>.json comes from scripts/materials-layout.mjs, <infoDir>/<id>.json lists every slide in order with its notes.
// public/materials/<id>-deck.json  the open slides: no answer slides and no speaker notes
// public/materials/t/<id>-deck.json.enc  every slide with its notes, locked with the key that already exists
// public/materials/deck-bg/  the few pictures that lie behind the slides, each kept once
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { unlock } from "../lib/apworld/lock.mjs";
import { UNITS } from "../lib/materials/catalog.mjs";
import { sealWith, openWith } from "../lib/materials/seal.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = path.join(ROOT, "public/materials"), ANSWER = /^ans\d|-ans$/;
// the open copy of an Economics deck has no answer slides, so its pages say who has them (as its PDF does)
const TOLD = /The answers are on the next slide\.|The next slide has the answers\./;
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
// A diagram stays one picture with its labels in it: the picture is cut out of the PDF, so a label left as text would be printed twice
export function settle(slide) {
  const items = slide.items.map((i) => ({ ...i })), pictures = items.filter((i) => i.k === "img"), inside = new Set();
  const share = (t, p) => Math.max(0, Math.min(t.x + t.w, p.x + p.w) - Math.max(t.x, p.x)) * Math.max(0, Math.min(t.y + t.h, p.y + p.h) - Math.max(t.y, p.y)) / (t.w * t.h);
  for (const t of items) {
    if (t.k !== "text") continue;
    const label = t.w <= 320 && t.h <= 100, p = pictures.find((x) => share(t, x) > (label ? 0.04 : 0.7));
    if (!p) continue;
    inside.add(t);
    const x = Math.min(p.x, t.x), y = Math.min(p.y, t.y);
    Object.assign(p, { x, y, w: Math.max(p.x + p.w, t.x + t.w) - x, h: Math.max(p.y + p.h, t.y + t.h) - y });
  }
  return { ...slide, items: items.filter((i) => !inside.has(i)) };
}
/** A slide's background picture goes to the site once, under its own name (a hash of what is in it). */
function laid({ under, ...slide }) {
  if (!under) return slide;
  const from = fileURLToPath(under), name = path.basename(from), to = path.join(OUT, "deck-bg", name);
  if (!fs.existsSync(to)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); }
  return { ...slide, under: name };
}
const openly = (slide) => ({ bg: slide.bg, ...(slide.under && { under: slide.under }), items: JSON.parse(JSON.stringify(slide.items), (k, v) => (k === "t" && typeof v === "string" ? v.replace(TOLD, "Your teacher has the answers.") : v)) });

// how tall a line of each font is in a PDF, as a part of the letter size
const TALL = { "EB Garamond": 1.305, Montserrat: 1.219 };
const plain = (t) => t.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g, "");
const unescape = (t) => t.replace(/&(amp|lt|gt|quot|apos);/g, (_, n) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[n]);

/**
 * Were the layouts read from the very pages the PDF was printed from? Every word of a deck must be on the same page of the
 * PDF, and its letters as tall. (An older copy of a page, or one from before its words were enlarged, fails here.)
 * Needs pdftotext (poppler). Gives back what is wrong, one line each.
 */
export function disagrees(slides, pdf) {
  const pages = execFileSync("pdftotext", ["-bbox", pdf, "-"], { encoding: "utf8", maxBuffer: 1 << 28 }).split("<page ").slice(1), wrong = [];
  if (pages.length !== slides.length) return [`${pages.length} pages for ${slides.length} slides`];
  slides.forEach((s, i) => {
    const words = [...pages[i].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)].map((m) => ({ x: (m[1] * 4) / 3, y: (m[2] * 4) / 3, h: ((m[4] - m[2]) * 4) / 3, t: plain(unescape(m[5])) }));
    const page = words.map((w) => w.t).join(""), paras = s.items.flatMap((it) => [...(it.paras ?? []), ...(it.rows ?? []).flatMap((r) => r.cells.flatMap((c) => c.paras))]);
    const said = paras.flatMap((p) => p.runs.map((r) => r.t ?? " ").join("").split(/\s+/).map(plain).filter(Boolean)), gone = said.filter((w) => !page.includes(w));
    if (gone.length > said.length * 0.01) wrong.push(`slide ${i + 1}: not on the page: ${gone.slice(0, 5).join(" ")}`);
    for (const it of s.items) {
      const r = it.k === "text" && it.paras[0].runs.find((x) => x.t?.trim()); if (!r) continue;
      const first = plain(r.t.trim().split(/\s+/)[0]); if (first.length < 2) continue;
      const w = words.filter((x) => x.t.startsWith(first) && x.x >= it.x - 40 && x.x <= it.x + it.w && x.y >= it.y - 30 && x.y <= it.y + it.h).sort((a, b) => a.y - b.y || a.x - b.x)[0];
      const off = w && w.h / r.s / (TALL[r.f] ?? 1.25);
      if (off && (off < 0.9 || off > 1.1)) wrong.push(`slide ${i + 1}: "${r.t.slice(0, 30)}" is ${off.toFixed(2)} times the size in the PDF`);
    }
  });
  return wrong;
}

export async function writeDeck(id, layout, info, secret) {
  const get = (x) => { if (!layout[x.id]) throw new Error(`${id}: no layout for slide ${x.id}`); return settle(laid(layout[x.id])); };
  const shown = info.filter((x) => !ANSWER.test(x.id)), answers = id.startsWith("econ");
  const open = shown.map((x) => openly(get(x))), wrong = disagrees(open, path.join(OUT, `${id}-slides.pdf`));
  if (wrong.length) throw new Error(`${id}: the layouts don't match ${id}-slides.pdf\n${wrong.slice(0, 12).join("\n")}`);
  fs.writeFileSync(path.join(OUT, `${id}-deck.json`), JSON.stringify({ slides: open }));
  // the teacher's deck: Economics keeps every slide (its pictures come from the locked answer slides), the rest the open slides with notes
  const full = { pdf: answers ? "answers" : "slides", slides: (answers ? info : shown).map((x) => ({ ...((s) => ({ bg: s.bg, ...(s.under && { under: s.under }), items: s.items }))(get(x)), notes: x.notes ?? "" })) };
  const plain = new TextEncoder().encode(JSON.stringify(full)), shut = await sealWith(secret, plain);
  if (Buffer.compare(Buffer.from(await openWith(secret, shut)), Buffer.from(plain))) throw new Error(id);
  fs.writeFileSync(path.join(OUT, "t", `${id}-deck.json.enc`), shut);
  return { open: shown.length, all: full.slides.length };
}

/** The key that already locks the teacher files, opened with the teacher words. */
export async function secretFrom() {
  const file = path.join(ROOT, ".apworld/pass"), pass = (process.env.APWORLD_PASS ?? (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "")).trim();
  if (!pass) throw new Error("No passphrase: set APWORLD_PASS or write it in .apworld/pass");
  const key = await unlock(new Uint8Array(fs.readFileSync(path.join(OUT, "key.enc"))), pass);
  if (!key) throw new Error("The passphrase does not open key.enc");
  return new Uint8Array(Buffer.from(key.secret, "base64"));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [layouts, infos, ...only] = process.argv.slice(2);
  if (!infos) { console.error("node scripts/materials-deck.mjs <layoutDir> <infoDir> [ids]"); process.exit(1); }
  const secret = await secretFrom(), at = path.join(ROOT, "lib/materials/index.json"), index = json(at);
  for (const u of UNITS.filter((x) => !only.length || only.includes(x.id))) {
    const n = await writeDeck(u.id, json(path.join(layouts, `${u.id}.json`)), json(path.join(infos, `${u.id}.json`)), secret);
    console.log(`${u.id}: ${n.open} slides, ${n.all} for the teacher`);
    index[u.id].deck = true;
  }
  fs.writeFileSync(at, JSON.stringify(index, null, 1) + "\n");
}
