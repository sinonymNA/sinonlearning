// Rebuilds a deck as a PowerPoint file that Google Slides can edit: real text boxes, shapes, tables and speaker notes,
// with each picture cut out of the deck's own PDF. A slide is 1920 x 1080 units, laid out by scripts/materials-layout.mjs.

const inch = (v) => Math.round((v / 144) * 10000) / 10000, pt = (v) => Math.round(v * 50) / 100;
// how tall one line of each font is, as a part of its size: PowerPoint and Google Slides count line spacing in lines of the font
const TALL = { "EB Garamond": 1.305, Montserrat: 1.219 };
const fontOf = (f) => (TALL[f] ? f : /serif|garamond|georgia|times/i.test(f) && !/sans/i.test(f) ? "EB Garamond" : "Montserrat");

/** One flat list of runs for a text box or a table cell. */
function runsFor(paras, { lines = true } = {}) {
  const out = [];
  paras.forEach((p, i) => {
    const face = fontOf(p.runs.find((r) => r.f)?.f ?? "Montserrat"), spacing = lines && p.size ? Math.max(0.7, Math.round((p.lh / p.size / TALL[face]) * 100) / 100) : undefined;
    let first = true, soft = false;
    p.runs.forEach((r) => {
      if (r.br) { soft = true; return; }
      const o = { fontSize: pt(r.s), fontFace: fontOf(r.f), color: r.c, align: p.align ?? "left" };
      if (r.b) o.bold = true; if (r.i) o.italic = true; if (r.u) o.underline = { style: "sng" }; if (r.m) o.highlight = r.m; if (r.a) o.hyperlink = { url: r.a };
      if (spacing) o.lineSpacingMultiple = spacing;
      if (p.gap) o.paraSpaceBefore = pt(p.gap);
      if (soft) { o.softBreakBefore = true; soft = false; }
      if (first && p.bullet) o.bullet = { characterCode: p.bullet === "•" ? "2022" : "2013", indent: pt(p.indent) };
      if (first && p.num !== undefined) o.bullet = { type: "number", numberStartAt: p.num, indent: pt(p.indent) };
      first = false; out.push({ text: r.t, options: o });
    });
    if (i < paras.length - 1 && out.length) out.at(-1).options.breakLine = true;
  });
  return out;
}

/**
 * A little room to the side, so that a line that just fits in the browser doesn't wrap in PowerPoint, but never under the picture or table beside it.
 * @param {any} t @param {any[]} [items] everything on the slide
 */
export function roomFor(t, items = []) {
  const one = t.paras.length === 1 && t.h <= t.paras[0].lh * 1.3, more = one ? Math.max(24, t.w * 0.08) : Math.max(10, t.w * 0.025), how = t.paras[0].align ?? "left";
  let x = how === "right" ? t.x - more : how === "center" ? t.x - more / 2 : t.x, w = t.w + more;
  const end = t.x + t.w, beside = items.filter((o) => (o.k === "img" || o.k === "table") && o.x >= end - 1 && o.y < t.y + t.h - 4 && o.y + o.h > t.y + 4).map((o) => Math.max(end, o.x - 8));
  x = Math.max(0, x); w = Math.min(w, Math.min(1920, ...beside) - x);
  return { x, w };
}

function addTable(slide, t) {
  const taken = t.rows.map(() => new Set());
  const rows = t.rows.map((row, y) => {
    let at = 0;
    return row.cells.map((c) => {
      while (taken[y].has(at)) at++;
      for (let dy = 0; dy < c.rows; dy++) for (let dx = 0; dx < c.span; dx++) taken[y + dy]?.add(at + dx);
      at += c.span;
      const o = { valign: c.mid ? "middle" : "top", margin: c.pad.map(pt), align: c.paras[0]?.align ?? "left" };
      if (c.span > 1) o.colspan = c.span; if (c.rows > 1) o.rowspan = c.rows; if (c.fill) o.fill = { color: c.fill };
      o.border = (c.edges ?? [0, 0, 0, 0]).map((e) => (e ? { type: "solid", pt: pt(e[0]), color: e[1] } : { type: "none" }));
      const text = runsFor(c.paras, { lines: false });
      return { text: text.length ? text : "", options: o };
    });
  });
  // a margin whose first number is under 1 is read as inches by pptxgenjs, so keep whole points
  rows.forEach((r) => r.forEach((c) => { c.options.margin = c.options.margin.map((v) => Math.max(1, v)); }));
  slide.addTable(rows, { x: inch(t.x), y: inch(t.y), colW: t.cols.map(inch), rowH: t.rows.map((r) => inch(r.h)), autoPage: false });
}

/**
 * `Pptx` is pptxgenjs, `slides` the layout in order, `picture(i, box)` the picture under that box of slide i as a data URL.
 * Gives back the pptxgenjs presentation; write it with .write({ outputType }).
 * @param {any} Pptx @param {any[]} slides @param {(i: number, box: any) => Promise<string>} picture
 * `behind` holds the background pictures by name; each becomes one slide master, so that it is stored once.
 * @param {{ title?: string, behind?: Record<string, string>, onSlide?: (at: number, of: number) => void }} [options]
 */
export async function buildDeck(Pptx, slides, picture, { title = "Slides", behind = {}, onSlide } = {}) {
  const deck = new Pptx();
  deck.defineLayout({ name: "SLIDES", width: 13.3333, height: 7.5 }); deck.layout = "SLIDES"; deck.title = title;
  deck.theme = { headFontFace: "EB Garamond", bodyFontFace: "EB Garamond" };
  const masters = new Map();
  Object.entries(behind).forEach(([name, data], i) => { masters.set(name, `BEHIND_${i + 1}`); deck.defineSlideMaster({ title: `BEHIND_${i + 1}`, background: { data } }); });
  for (let i = 0; i < slides.length; i++) {
    const s = slides[i], master = s.under && masters.get(s.under), slide = deck.addSlide(master ? { masterName: master } : undefined);
    if (!master) slide.background = { color: s.bg };
    for (const it of s.items) {
      if (it.k === "box") {
        const o = { x: inch(it.x), y: inch(it.y), w: inch(it.w), h: inch(it.h) };
        o.fill = it.fill ? { color: it.fill } : { type: "none" };
        o.line = it.line ? { color: it.line, width: pt(it.lw) } : { type: "none" };
        if (it.r) o.rectRadius = Math.min(0.5, it.r / Math.min(it.w, it.h));
        const round = it.r && it.r >= Math.min(it.w, it.h) / 2 - 1 && Math.abs(it.w - it.h) < 2;
        if (round) delete o.rectRadius; else if (o.rectRadius) o.rectRadius = inch(it.r);
        slide.addShape(round ? "ellipse" : it.r ? "roundRect" : "rect", o);
      } else if (it.k === "img") {
        const data = await picture(i, it);
        slide.addImage({ data, x: inch(it.x), y: inch(it.y), w: inch(it.w), h: inch(it.h), ...(it.a && { hyperlink: { url: it.a.replace(/&/g, "&amp;") } }) }); // the library escapes links on words but not on pictures
      } else if (it.k === "text") {
        const { x, w } = roomFor(it, s.items);
        slide.addText(runsFor(it.paras), { x: inch(x), y: inch(it.y), w: inch(w), h: inch(Math.min(it.h + 6, 1080 - it.y)), margin: 0, valign: "top", isTextBox: true, fit: "none" });
      } else if (it.k === "table") addTable(slide, it);
    }
    if (s.notes) slide.addNotes(s.notes.replace(/\*\*/g, ""));
    onSlide?.(i + 1, slides.length);
  }
  return deck;
}

/**
 * Mends what the writer gets wrong. After every bold or coloured word it starts the paragraph's settings again, which takes
 * the bullet off (only the first may stand), and it leaves empty folder entries, which some cloud apps refuse.
 * `JSZip` is jszip, `bytes` the written file; gives back the mended zip, ready for generateAsync.
 * @param {any} JSZip @param {ArrayBuffer | Uint8Array} bytes
 */
export async function mend(JSZip, bytes) {
  const zip = await JSZip.loadAsync(bytes);
  for (const n of Object.keys(zip.files)) if (zip.files[n].dir) delete zip.files[n];
  for (const n of Object.keys(zip.files).filter((x) => /^ppt\/slides\/slide\d+\.xml$/.test(x))) {
    const xml = await zip.file(n).async("string");
    zip.file(n, xml.replace(/<a:p>.*?<\/a:p>/gs, (p) => { let seen = 0; return p.replace(/<a:pPr\b[^>]*?(?:\/>|>.*?<\/a:pPr>)/gs, (set) => (seen++ ? "" : set)); }), { createFolders: false });
  }
  return zip;
}
