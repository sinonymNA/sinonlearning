// Reads a deck's source pages (1920 x 1080 <section>s) and writes down where every piece of text, shape, table and picture stands,
// so that /materials can rebuild the deck as a PowerPoint file that Google Slides can edit (lib/materials/pptx.mjs).
//   node scripts/materials-layout.mjs <out.json> <deck.html> [more.html]
// Give it the very pages the PDF was printed from, after any enlarging of the words (materials-deck.mjs checks this and refuses).
// The pictures themselves are not kept here: the browser cuts them out of the deck's PDF. The output still holds answer slides,
// so it belongs in a folder outside the repository; scripts/materials-pack.mjs splits it into an open part and a locked part.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [out, ...sources] = process.argv.slice(2);
if (!sources.length) { console.error("node scripts/materials-layout.mjs <out.json> <deck.html> [more.html]"); process.exit(1); }

/** Runs inside the page: one slide, in the slide's own pixels. */
const read = () => {
  const px = (v) => parseFloat(v) || 0, round = (v) => Math.round(v * 10) / 10;
  const colour = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).map(Number); if (a < 0.06) return null; const mix = (v) => Math.round(v * a + 255 * (1 - a)); return [r, g, b].map((v) => mix(v).toString(16).padStart(2, "0")).join("").toUpperCase(); };
  // a block of words enlarged with CSS "zoom" has its boxes measured as seen but its sizes given as written
  const sized = (el, v) => round(px(v) * (el.currentCSSZoom ?? 1));
  return [...document.querySelectorAll("section")].map((section) => {
    const S = section.getBoundingClientRect(), rel = (r) => ({ x: round(r.left - S.left), y: round(r.top - S.top), w: round(r.width), h: round(r.height) });
    let under;
    const items = [], shown = (el, cs) => cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0" && el.tagName !== "ASIDE";
    const PICTURE = /^(img|svg|canvas|video)$/i;
    const boxed = (cs) => !!colour(cs.backgroundColor) || ["Top", "Right", "Bottom", "Left"].some((s) => px(cs[`border${s}Width`]) > 0 && colour(cs[`border${s}Color`]));
    const inline = (el) => { const cs = getComputedStyle(el); return el.tagName === "BR" || (cs.display === "inline" && !PICTURE.test(el.tagName) && [...el.children].every(inline)); };
    const words = (el) => el.textContent.trim().length > 0;
    const textual = (el) => !PICTURE.test(el.tagName) && el.tagName !== "TABLE" && words(el) && [...el.children].every((c) => !shown(c, getComputedStyle(c)) || inline(c));

    // the runs of one paragraph: text with its own weight, colour and size
    const runsOf = (nodes) => {
      const runs = [];
      const visit = (node) => {
        if (node.nodeType === 3) {
          const el = node.parentElement, cs = getComputedStyle(el); let t = node.textContent.replace(/[ \t\r\n]+/g, " ");
          if (cs.textTransform === "uppercase") t = t.toUpperCase();
          if (!t) return;
          const r = { t, s: sized(el, cs.fontSize), c: colour(cs.color) ?? "000000", f: cs.fontFamily.split(",")[0].replace(/["']/g, "").trim() };
          if (+cs.fontWeight >= 600) r.b = 1; if (cs.fontStyle === "italic") r.i = 1; if (cs.textDecorationLine.includes("underline")) r.u = 1;
          const a = el.closest("a[href^='http']"); if (a) r.a = a.href;
          if (el !== node.parentElement.closest("section") && cs.display === "inline" && colour(cs.backgroundColor)) r.m = colour(cs.backgroundColor);
          runs.push(r);
        } else if (node.tagName === "BR") runs.push({ br: 1 });
        else if (shown(node, getComputedStyle(node))) node.childNodes.forEach(visit);
      };
      nodes.forEach(visit);
      for (let i = 0; i < runs.length; i++) if (runs[i].t && (i === 0 || runs[i - 1].br || runs[i - 1].t?.endsWith(" "))) runs[i].t = runs[i].t.replace(/^ /, "");
      for (let i = runs.length - 1; i >= 0; i--) { if (!runs[i].t) continue; if (i === runs.length - 1 || runs[i + 1].br) runs[i].t = runs[i].t.replace(/ $/, ""); }
      return runs.filter((r) => r.br || r.t);
    };
    const paragraph = (el, cs = getComputedStyle(el)) => {
      const size = sized(el, cs.fontSize), p = { runs: runsOf([...el.childNodes]), size, lh: cs.lineHeight === "normal" ? round(size * 1.25) : sized(el, cs.lineHeight) };
      if (cs.textAlign === "center") p.align = "center"; else if (cs.textAlign === "right" || cs.textAlign === "end") p.align = "right";
      if (cs.display === "list-item" && cs.listStyleType !== "none") {
        const list = el.parentElement, type = cs.listStyleType;
        p.indent = sized(list, getComputedStyle(list).paddingLeft) || size;
        if (type.includes("decimal")) p.num = (list.start || 1) + [...list.children].indexOf(el); else p.bullet = /[-–]/.test(type) ? "–" : "•";
      }
      return p;
    };
    const inner = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); const at = (name) => sized(el, cs[name]); return rel({ left: r.left + at("paddingLeft") + at("borderLeftWidth"), top: r.top + at("paddingTop") + at("borderTopWidth"), width: r.width - at("paddingLeft") - at("paddingRight") - at("borderLeftWidth") - at("borderRightWidth"), height: r.height - at("paddingTop") - at("paddingBottom") - at("borderTopWidth") - at("borderBottomWidth") }); };
    // where the words really stand: a flex box may hold them in the middle or at the foot
    const used = (el) => { const range = document.createRange(); range.selectNodeContents(el); const all = [...range.getClientRects()].filter((r) => r.width && r.height); if (!all.length) return null; return rel({ left: Math.min(...all.map((r) => r.left)), top: Math.min(...all.map((r) => r.top)), width: Math.max(...all.map((r) => r.right)) - Math.min(...all.map((r) => r.left)), height: Math.max(...all.map((r) => r.bottom)) - Math.min(...all.map((r) => r.top)) }); };
    const text = (els) => {
      const paras = [], boxes = els.map(inner); let last = null;
      els.forEach((el, i) => { const p = paragraph(el); if (!p.runs.length) return; if (last !== null) p.gap = Math.max(0, round(boxes[i].y - last)); last = boxes[i].y + boxes[i].h; paras.push(p); });
      if (!paras.length) return;
      const list = els.some((el) => getComputedStyle(el).display === "list-item"), x = Math.min(...boxes.map((b, i) => b.x - (list ? paras[i]?.indent ?? 0 : 0))), y = boxes[0].y, w = Math.max(...boxes.map((b) => b.x + b.w)) - x, h = boxes.at(-1).y + boxes.at(-1).h - y;
      const item = { k: "text", x: round(x), y, w: round(w), h: round(h), paras };
      if (els.length === 1 && /flex|grid/.test(getComputedStyle(els[0]).display)) { const u = used(els[0]); if (u) { item.y = u.y; item.h = u.h; if (u.x + u.w / 2 - (x + w / 2) < 4 && Math.abs(u.x + u.w / 2 - (x + w / 2)) < 4) paras.forEach((p) => { p.align = "center"; }); } }
      items.push(item);
    };
    const box = (el, cs) => {
      const r = rel(el.getBoundingClientRect()); if (r.w < 1 || r.h < 1) return;
      const fill = colour(cs.backgroundColor), sides = ["Top", "Right", "Bottom", "Left"].map((s) => ({ w: sized(el, cs[`border${s}Width`]), c: colour(cs[`border${s}Color`]) }));
      const all = sides.every((s) => s.w > 0 && s.c && s.w === sides[0].w && s.c === sides[0].c), radius = cs.borderTopLeftRadius.endsWith("%") ? Math.min(r.w, r.h) * px(cs.borderTopLeftRadius) / 100 : sized(el, cs.borderTopLeftRadius);
      if (fill || all) items.push({ k: "box", ...r, ...(fill && { fill }), ...(all && { line: sides[0].c, lw: sides[0].w }), ...(radius && { r: round(Math.min(radius, r.w / 2, r.h / 2)) }) });
      if (!all) sides.forEach((s, i) => { if (!s.w || !s.c) return; const at = [{ x: r.x, y: r.y, w: r.w, h: s.w }, { x: r.x + r.w - s.w, y: r.y, w: s.w, h: r.h }, { x: r.x, y: r.y + r.h - s.w, w: r.w, h: s.w }, { x: r.x, y: r.y, w: s.w, h: r.h }][i]; items.push({ k: "box", ...at, fill: s.c }); });
    };
    const picture = (el) => {
      let r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (el.tagName === "IMG" && cs.objectFit === "contain" && el.naturalWidth) { const z = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight), w = el.naturalWidth * z, h = el.naturalHeight * z; r = { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h }; }
      const at = rel(r), x = Math.max(0, at.x), y = Math.max(0, at.y), w = Math.min(1920, at.x + at.w) - x, h = Math.min(1080, at.y + at.h) - y;
      if (w > 4 && h > 4) items.push({ k: "img", x: round(x), y: round(y), w: round(w), h: round(h), ...(el.closest("a[href^='http']") && { a: el.closest("a").href }) });
    };
    const table = (el) => {
      const rows = [...el.rows], grid = [], cols = []; // where every column starts, from all the cells
      for (const tr of rows) for (const td of tr.cells) { const r = td.getBoundingClientRect(); for (const v of [r.left - S.left, r.right - S.left]) if (!cols.some((c) => Math.abs(c - v) < 3)) cols.push(v); }
      cols.sort((a, b) => a - b);
      const col = (v) => cols.findIndex((c) => Math.abs(c - v) < 3);
      for (const tr of rows) grid.push({ h: round(tr.getBoundingClientRect().height), cells: [...tr.cells].map((td) => {
        const cs = getComputedStyle(td), r = td.getBoundingClientRect(), blocks = textual(td) || !words(td) ? [td] : [...td.querySelectorAll("*")].filter((c) => textual(c) && !inline(c));
        const paras = blocks.map((b) => paragraph(b)).filter((p) => p.runs.length), fill = colour(cs.backgroundColor) ?? colour(getComputedStyle(tr).backgroundColor);
        const cell = { paras, pad: ["Top", "Right", "Bottom", "Left"].map((s) => sized(td, cs[`padding${s}`])), span: col(r.right - S.left) - col(r.left - S.left), rows: td.rowSpan };
        const edges = ["Top", "Right", "Bottom", "Left"].map((s) => (px(cs[`border${s}Width`]) && colour(cs[`border${s}Color`]) ? [sized(td, cs[`border${s}Width`]), colour(cs[`border${s}Color`])] : 0));
        if (edges.some(Boolean)) cell.edges = edges; if (fill) cell.fill = fill; if (cs.verticalAlign === "middle") cell.mid = 1;
        return cell;
      }) });
      items.push({ k: "table", ...rel(el.getBoundingClientRect()), cols: cols.slice(1).map((c, i) => round(c - cols[i])), rows: grid });
      el.querySelectorAll("img,svg").forEach(picture);
    };
    const walk = (el) => {
      const cs = getComputedStyle(el); if (!shown(el, cs)) return;
      if (el.classList.contains("bg")) { if (el.tagName === "IMG") under = el.src; return; } // the picture behind everything
      if (PICTURE.test(el.tagName)) return picture(el);
      if (el.tagName === "TABLE") return table(el);
      if (el !== section && boxed(cs)) box(el, cs);
      if (textual(el)) return text([el]);
      const kids = [...el.children].filter((c) => shown(c, getComputedStyle(c)));
      // a list, or a column of plain paragraphs, becomes one box that can be typed into as one
      let group = [];
      const flush = () => { if (group.length) text(group); group = []; };
      for (const node of el.childNodes) {
        if (node.nodeType === 3 && node.textContent.trim()) { flush(); const range = document.createRange(); range.selectNodeContents(node); const r = rel(range.getBoundingClientRect()); items.push({ k: "text", ...r, paras: [{ runs: runsOf([node]), size: sized(el, cs.fontSize), lh: cs.lineHeight === "normal" ? round(sized(el, cs.fontSize) * 1.25) : sized(el, cs.lineHeight) }] }); continue; }
        if (node.nodeType !== 1 || !kids.includes(node)) continue;
        const c = getComputedStyle(node), plain = textual(node) && !boxed(c) && !/flex|grid/.test(c.display) && c.position !== "absolute";
        const prev = group.at(-1)?.getBoundingClientRect(), now = node.getBoundingClientRect();
        if (plain && (!prev || (now.top >= prev.bottom - 2 && Math.abs(now.left - prev.left) < 60))) group.push(node);
        else { flush(); if (plain) group.push(node); else walk(node); }
      }
      flush();
    };
    walk(section);
    // what stands wholly on a small picture (a number on a cartoon) is already in the picture cut from the PDF
    const pictures = items.filter((i) => i.k === "img"), on = (a, b) => a.x >= b.x - 2 && a.y >= b.y - 2 && a.x + a.w <= b.x + b.w + 2 && a.y + a.h <= b.y + b.h + 2;
    const kept = items.filter((i) => i.k === "img" || i.k === "table" || !(i.w < 130 && i.h < 130 && pictures.some((p) => on(i, p))));
    return { id: section.id, bg: colour(getComputedStyle(section).backgroundColor) ?? "FFFFFF", ...(under && { under }), items: kept };
  });
};

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), slides = {};
for (const file of sources) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`file://${path.resolve(file)}`); await page.evaluate(() => document.fonts.ready);
  for (const s of await page.evaluate(read)) { if (!s.id || slides[s.id]) throw new Error(`${file}: a slide with no id, or an id used twice: ${s.id}`); slides[s.id] = s; }
  await page.close();
}
await browser.close();
fs.writeFileSync(out, JSON.stringify(slides));
console.log(`${path.basename(out)}: ${Object.keys(slides).length} slides, ${Math.round(fs.statSync(out).size / 1024)} KB`);
