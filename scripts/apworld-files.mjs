// Makes the study guides as PDF files, one for each unit: node scripts/apworld-files.mjs [--all]
// Only units whose words changed are made again (public/apworld/pdf/made.json says from what each file was made). After a change of the look alone, use --all.
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { createRequire } from "node:module";
import { UNITS } from "../lib/apworld/course.mjs"; import { guideHtml } from "../lib/apworld/paper.mjs"; import { stampOf, unitTopics } from "../lib/apworld/stamp.mjs";
const need = createRequire(import.meta.url), sharp = need("sharp"), { chromium } = need("playwright"), { PDFDocument } = need("pdf-lib"), ROOT = path.resolve(import.meta.dirname, ".."), dir = path.join(ROOT, "public/apworld/pdf"), list = path.join(dir, "made.json"), exe = "/opt/pw-browsers/chromium";
fs.mkdirSync(dir, { recursive: true }); const made = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, "utf8")) : {}, todo = UNITS.map((u) => u.n).filter((n) => process.argv.includes("--all") || made[n] !== stampOf(n) || !fs.existsSync(path.join(dir, `unit-${n}.pdf`)));
if (!todo.length) { console.log("Every file is up to date"); process.exit(0); }
const work = fs.mkdtempSync(path.join(os.tmpdir(), "apworld-pdf-")), b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {}), css = fs.readFileSync(path.join(ROOT, "app/apworld/paper.css"), "utf8").replaceAll('url("/', `url("file://${ROOT}/public/`);
const one = async (n) => {
  const topics = unitTopics(n), f = path.join(work, `${n}.html`); let html = guideHtml(topics, true);
  // A browser stores a WebP picture in a PDF without packing it, so the pictures go in as JPEG.
  for (const src of new Set(html.match(/\/apworld\/pic\/[\w.-]+\.webp/g))) { const jpg = path.join(work, `${path.basename(src, ".webp")}.jpg`); await sharp(path.join(ROOT, "public", src)).flatten({ background: "#fff" }).jpeg({ quality: 82, mozjpeg: true }).toFile(jpg); html = html.replaceAll(src, `file://${jpg}`); }
  fs.writeFileSync(f, `<!doctype html><html lang="en"><meta charset="utf-8"><title>AP World Unit ${n} study guide</title><style>${css}</style><body style="margin:0"><div class="paper">${html.replaceAll('src="/', `src="file://${ROOT}/public/`)}</div></body></html>`);
  const g = await b.newPage(); await g.goto(`file://${f}`); await g.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  const pdf = await g.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true }), pages = (await PDFDocument.load(pdf)).getPageCount(); await g.close();
  if (pages !== topics.length * 2 + 1) throw new Error(`Unit ${n} came out as ${pages} pages, not ${topics.length * 2 + 1}. Run scripts/apworld-fit.mjs`);
  fs.writeFileSync(path.join(dir, `unit-${n}.pdf`), pdf); made[n] = stampOf(n); console.log(`Unit ${n}: ${pages} pages, ${(pdf.length / 1e6).toFixed(1)} MB`);
};
const left = [...todo]; await Promise.all([1, 2, 3].map(async () => { while (left.length) await one(left.shift()); })); await b.close();
fs.writeFileSync(list, `${JSON.stringify(made)}\n`);
