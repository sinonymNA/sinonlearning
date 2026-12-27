import type { PDFDocument, PDFRef } from "pdf-lib";

/* The sheets of a packet as a real PDF, made in the browser and sent nowhere (the key must not leave the teacher's machine).
   The sheets are laid out once more in a hidden frame, at exactly the width of a letter page, with the rules that paper.css has for print. Then this file looks for good places to cut, and writes every line of words, rule and picture down where the browser put it. All browsers therefore give the same pages, iPhones too. */

type Face = { file: string; up: number; asc: number; desc: number; box: number[]; wide: number[]; map: Record<string, number> };
type Box = { top: number; bottom: number };
type Mark = Box & { draw: (y: (v: number) => number, page: number) => string; pic?: string };

/** Layout pixels for a point: big enough that no browser rounds a line of words visibly. */
const S = 4, WIDE = 518.4, TALL = 709.2, LEFT = 46.8, UP = 792 - 39.6;
const f = (v: number) => (Math.abs(v) < 0.0005 ? "0" : v.toFixed(3).replace(/\.?0+$/, ""));

/** Where the pages end. `keep` are stretches that may not be cut, `force` the places where a new page must start. Lines are the last thing given up. */
export function cuts(end: number, tall: number, keep: Box[], force: number[]): Box[] {
  const pages: Box[] = [], own = keep.filter((k) => k.bottom - k.top <= tall).sort((a, b) => a.top - b.top), stops = [...force].sort((a, b) => a - b); let y = own[0] ? Math.min(own[0].top, stops[0] ?? Infinity) : 0;
  while (y < end - 1) {
    const stop = stops.find((s) => s > y + 1) ?? end; let c = Math.min(stop, y + tall);
    if (c < stop) { const near = own.filter((k) => k.bottom > y && k.top < y + tall); for (let moved = true; moved; ) { moved = false; for (const k of near) if (k.top > y + 1 && k.top < c - 0.5 && k.bottom > c + 0.5) { c = k.top; moved = true; } } if (c <= y + 1) c = y + tall; }
    pages.push({ top: y, bottom: c });
    // The white space between two things is not carried over to the next page.
    let next = Infinity, over = false; for (const k of keep) { if (k.top < c - 0.5 && k.bottom > c + 0.5) over = true; else if (k.top >= c - 0.5 && k.top < next) next = k.top; }
    y = over || next === Infinity ? c : Math.min(next, stops.find((s) => s >= c - 0.5) ?? Infinity);
    if (next === Infinity && !over) break;
  }
  return pages;
}

/** The rules of paper.css, with the ones for print switched on, and the ones for the screen and for Safari's own printing left out. */
function rules(): string {
  const out: string[] = [], walk = (list: CSSRuleList) => { for (const r of list) {
    if (r instanceof CSSMediaRule) { if (r.conditionText.trim() === "print") walk(r.cssRules); }
    else if (r instanceof CSSStyleRule) { if (/^\.paper/.test(r.selectorText)) out.push(r.cssText); }
    else if (r instanceof CSSFontFaceRule && /AP S(erif|ans)/.test(r.cssText)) out.push(r.cssText.replace(/url\("?(?!data:)([^")]+)"?\)/g, (_, u: string) => `url("${new URL(u, r.parentStyleSheet?.href ?? document.baseURI).href}")`));
  } };
  for (const s of document.styleSheets) { try { walk(s.cssRules); } catch { /* a sheet from somewhere else */ } }
  return out.join("\n");
}
// Text columns can't be cut by hand, so the questions start in rows of two and `fill` moves them into columns.
const EXTRA = `html,body{margin:0;background:#fff;-webkit-text-size-adjust:none;text-size-adjust:none}.paper.paper{--p:${S}px;width:${WIDE * S}px;overflow:visible}
.paper .p-set .p-qs{columns:auto}.paper .p-set .p-qs>li{display:inline-block;width:calc(50% - 10*var(--p));vertical-align:top}.paper .p-set .p-qs>li:nth-child(odd){margin-right:calc(20*var(--p))}
.paper.p-big .p-set .p-qs>li:nth-child(n){width:100%;margin-right:0}.paper .p-set .p-two{display:grid;grid-template-columns:1fr 1fr;gap:0 calc(20*var(--p));break-inside:avoid}.paper .p-set .p-two .p-qs>li:nth-child(n){display:block;width:auto;margin-right:0}
.paper .p-key .p-reasons{columns:auto}.paper .p-letters>div{columns:auto;display:grid;grid-auto-flow:column;grid-template-rows:repeat(var(--r),auto)}.paper .p-rubric .p-row{columns:auto}
.paper .p-qs>li::before{content:none}.paper .p-qs .num{position:absolute;left:0;font:650 calc(10*var(--p)*var(--k))/1.42 "AP Sans",sans-serif}`;

const rgb = (c: string) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; return m.length > 3 && m[3] === 0 ? null : m.slice(0, 3).map((v) => f(v / 255)).join(" "); };
const bytesOf = (c: HTMLCanvasElement) => new Promise<ArrayBuffer>((ok, no) => c.toBlob((b) => (b ? ok(b.arrayBuffer()) : no(new Error("no picture"))), "image/jpeg", 0.88));
async function draw(src: string, w: number, h: number) {
  const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); const b = await bytesOf(c); c.width = c.height = 0; return b;
}

/** How many of the questions fit in two columns of this height, and how many of those stand on the left. `high` are their heights in order. */
export function columns(high: number[], room: number): { n: number; left: number } {
  let best = { n: 0, left: 0 };
  for (let n = 1; n <= high.length; n++) { let low = Infinity, left = n; const all = high.slice(0, n).reduce((a, b) => a + b, 0); for (let k = Math.ceil(n / 2) - 1, a = high.slice(0, Math.max(0, k)).reduce((x, y) => x + y, 0); k <= n; k++) { if (k > 0) { const h = Math.max(a, all - a); if (h <= low) { low = h; left = k; } } a += high[k] ?? 0; } if (low > room) break; best = { n, left }; }
  return best;
}
/** Puts the questions of each source into two columns, down the left one first, and goes on over the page where the paper ends, as a printer does. */
function fill(paper: HTMLElement) {
  const tall = TALL * S, d = paper.ownerDocument, tight = paper.classList.contains("tight");
  for (const part of paper.querySelectorAll(".p-mcq")) {
    const sets = [...part.querySelectorAll<HTMLElement>(":scope>.p-set")]; if (!sets.length) continue; const from = part.getBoundingClientRect().top;
    const seen = sets.map((e, i) => { const list = e.querySelector<HTMLElement>(":scope>.p-qs")!, a = e.getBoundingClientRect(), b = list.getBoundingClientRect(), next = sets[i + 1]?.getBoundingClientRect().top ?? a.bottom, lis = [...list.children] as HTMLElement[]; return { e, list, lis, top: a.top - from, head: b.top - a.top, tail: next - b.bottom, high: lis.map((l) => l.getBoundingClientRect().height + (e.classList.contains("p-flow") ? (tight ? 9 : 13) : tight ? 6 : 9) * S) }; });
    let y = seen[0].top;
    for (const s of seen) {
      let left = s.high, k = 0, cut = false; const whole = columns(s.high, tall - y - s.head), least = tight || s.e.classList.contains("p-flow") ? Math.min(2, s.high.length) : s.high.length;
      if (y > 0 && whole.n < least) { s.e.style.breakBefore = "page"; y = 0; } y += s.head;
      while (left.length) {
        let c = columns(left, tall - y); if (!c.n) { if (y > s.head || k) c = { n: 1, left: 1 }; else c = columns(left, Infinity); }
        const two = d.createElement("div"); two.className = "p-two"; if (cut) two.style.breakBefore = "page"; for (const [a, b] of [[0, c.left], [c.left, c.n]]) { const o = d.createElement("ol"); o.className = "p-qs"; o.append(...s.lis.slice(k + a, k + b)); two.append(o); } s.list.before(two);
        const sum = (v: number[]) => v.reduce((a, b) => a + b, 0); y += Math.max(sum(left.slice(0, c.left)), sum(left.slice(c.left, c.n))); k += c.n; left = left.slice(c.n); if (left.length) { cut = true; y = 0; }
      }
      s.list.remove(); y += s.tail;
    }
  }
}

async function lay(html: string, look: string) {
  const frame = document.createElement("iframe"); frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1; frame.style.cssText = `position:fixed;left:-20000px;top:0;width:${WIDE * S}px;height:1000px;border:0;visibility:hidden`;
  document.body.append(frame); const d = frame.contentDocument!; d.open(); d.write(`<!doctype html><html lang="en"><head><base href="${location.origin}/"><style>${rules()}\n${EXTRA}</style></head><body><div class="${look}">${html}</div></body></html>`); d.close();
  const view = frame.contentWindow!, paper = d.querySelector<HTMLElement>(".paper")!;
  for (const li of paper.querySelectorAll(".p-qs>li")) { const n = d.createElement("span"); n.className = "num"; n.textContent = `${li.getAttribute("value")}.`; li.prepend(n); }
  await Promise.all([...["400", "500", "600", "700"].map((w) => d.fonts.load(`${w} 20px "AP Serif"`, "aā")), ...["400", "600", "650", "700"].map((w) => d.fonts.load(`${w} 20px "AP Sans"`, "aā")), ...[...paper.querySelectorAll("img")].map((i) => i.decode())]); await d.fonts.ready; if (!paper.classList.contains("p-big")) fill(paper);
  return { frame, view, paper };
}

/** Makes the file. `look` is the class of the paper: "paper", "paper tight" or "paper big". */
export async function sheetPdf(html: string, look: string, title: string): Promise<BlobPart> {
  const [lib, faces, laid] = await Promise.all([import("pdf-lib"), fetch("/fonts/apworld/pdf/faces.json").then((r) => { if (!r.ok) throw new Error("fonts"); return r.json() as Promise<Record<string, Face>>; }), lay(html, look)]), { frame, view, paper } = laid;
  try {
    const doc = await lib.PDFDocument.create(), names = Object.keys(faces), used = new Map<string, Map<number, string>>(), pics = new Map<string, () => Promise<ArrayBuffer>>(), marks: Mark[] = [], keep: Box[] = [], force: number[] = [], zero = paper.getBoundingClientRect(), css = new Map<Element, CSSStyleDeclaration>();
    const style = (e: Element) => { let s = css.get(e); if (!s) css.set(e, (s = view.getComputedStyle(e))); return s; }, X = (v: number) => LEFT + (v - zero.left) / S, box = (r: { top: number; bottom: number }) => ({ top: r.top - zero.top, bottom: r.bottom - zero.top });
    const faceOf = (s: CSSStyleDeclaration) => { const kind = /^"?AP Serif|^Georgia/.test(s.fontFamily) ? "serif" : "sans", w = +s.fontWeight || 400; return names.filter((n) => n.startsWith(kind)).sort((a, b) => Math.abs(+a.split("-")[1] - w) - Math.abs(+b.split("-")[1] - w))[0]; };
    /** One word (or label) that begins at x and is `wide` points long, standing on the line `base`. */
    const word = (text: string, s: CSSStyleDeclaration, size: number, x: number, wide: number, base: number, area: Box, halo = "") => {
      const name = faceOf(s), face = faces[name], t = text.normalize("NFC"), ids = [...t].map((c) => face.map[c.codePointAt(0)!]), ink = rgb(s.fill && s.fill !== "none" && halo ? s.fill : s.color) ?? "0 0 0";
      if (ids.some((i) => i === undefined)) { // letters that the sheets' own fonts don't have: a name in another script, a sign in a title
        const id = `w${pics.size}`, h = (area.bottom - area.top) / S, up = (base - area.top) / S; pics.set(id, async () => { const c = document.createElement("canvas"), k = 5; c.width = Math.ceil(wide * k); c.height = Math.ceil(h * k); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = s.color; g.font = `${s.fontWeight} ${size * k}px ${s.fontFamily}`; g.fillText(text, 0, up * k); return bytesOf(c); });
        marks.push({ ...area, pic: id, draw: (y) => `q ${f(wide)} 0 0 ${f(h)} ${f(x)} ${f(y(area.bottom))} cm /${id} Do Q\n` }); return;
      }
      const seen = used.get(name) ?? new Map<number, string>(); used.set(name, seen); [...t].forEach((c, i) => seen.set(ids[i], c));
      const own = (ids.reduce((a, i) => a + face.wide[i], 0) / face.up) * size, gap = ids.length > 1 ? (wide - own) / ids.length : 0, lean = s.fontStyle === "italic" ? "0.21" : "0", hex = ids.map((i) => i.toString(16).padStart(4, "0")).join("");
      marks.push({ ...area, draw: (y) => { const at = `1 0 ${lean} 1 ${f(x)} ${f(y(base))} Tm <${hex}> Tj`; return `BT /${name} ${f(size)} Tf ${f(gap)} Tc ${halo ? `1 Tr 1 J 1 j ${halo} ${at} 0 Tr ` : ""}${ink} rg ${at} ET\n`; } });
    };

    // Boxes, rules and pictures
    for (const e of paper.querySelectorAll<HTMLElement | SVGElement>("*")) {
      if (e.closest("svg") && e.tagName !== "svg") continue;
      const s = style(e), r = e.getBoundingClientRect(), b = box(r); if (!r.width || !r.height) continue;
      if (s.breakBefore === "page") force.push(b.top); if (s.breakInside === "avoid") keep.push(b);
      if (s.breakAfter === "avoid" && e.nextElementSibling) { const n = box(e.nextElementSibling.getBoundingClientRect()); keep.push({ top: b.top, bottom: Math.min(n.bottom, n.top + 34 * S) }); }
      if (e.tagName === "IMG" || e.tagName === "svg") {
        keep.push(b); const id = `p${pics.size}`, w = r.width / S, h = r.height / S;
        if (e.tagName === "IMG") { const i = e as HTMLImageElement, k = Math.min(1, (w * 4.2) / i.naturalWidth); pics.set(id, () => draw(i.src, i.naturalWidth * k, i.naturalHeight * k)); }
        else { const copy = e.cloneNode(true) as SVGElement, v = (e as SVGSVGElement).viewBox.baseVal; copy.querySelectorAll("text").forEach((t) => t.remove()); copy.setAttribute("width", String(v.width)); copy.setAttribute("height", String(v.height)); const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`, k = Math.min(w / v.width, h / v.height), dw = v.width * k, dh = v.height * k; pics.set(id, () => draw(src, dw * 4.2, dh * 4.2)); marks.push({ ...b, pic: id, draw: (y) => `q ${f(dw)} 0 0 ${f(dh)} ${f(X(r.left) + (w - dw) / 2)} ${f(y(b.bottom) + (h - dh) / 2)} cm /${id} Do Q\n` });
          for (const t of e.querySelectorAll("text")) { const m = t.getScreenCTM()!, p = t.getStartPositionOfChar(0), z = style(t), long = t.getComputedTextLength(), a = box(t.getBoundingClientRect()), edge = z.stroke !== "none" ? rgb(z.stroke) : null; word(t.textContent ?? "", z, (parseFloat(z.fontSize) * m.a) / S, X(m.a * p.x + m.e), (long * m.a) / S, m.d * p.y + m.f - zero.top, a, edge ? `${edge} RG ${f((parseFloat(z.strokeWidth) * m.a) / S)} w` : ""); }
          continue; }
        marks.push({ ...b, pic: id, draw: (y) => `q ${f(w)} 0 0 ${f(h)} ${f(X(r.left))} ${f(y(b.bottom))} cm /${id} Do Q\n` }); continue;
      }
      const fill = rgb(s.backgroundColor), x0 = X(r.left), x1 = X(r.right), side = (n: "Top" | "Right" | "Bottom" | "Left") => ({ w: s[`border${n}Style`] === "none" ? 0 : parseFloat(s[`border${n}Width`]) / S, c: rgb(s[`border${n}Color`]) ?? "0 0 0", d: s[`border${n}Style`] });
      if (s.borderTopLeftRadius === "50%") { const t = side("Top"), rad = (x1 - x0 - t.w) / 2, k = rad * 0.5523; marks.push({ ...b, draw: (y) => { const cx = (x0 + x1) / 2, cy = (y(b.top) + y(b.bottom)) / 2, p = (...v: number[]) => v.map(f).join(" "); return `q ${fill ?? "1 1 1"} rg ${t.c} RG ${f(t.w)} w ${p(cx + rad, cy)} m ${p(cx + rad, cy + k, cx + k, cy + rad, cx, cy + rad)} c ${p(cx - k, cy + rad, cx - rad, cy + k, cx - rad, cy)} c ${p(cx - rad, cy - k, cx - k, cy - rad, cx, cy - rad)} c ${p(cx + k, cy - rad, cx + rad, cy - k, cx + rad, cy)} c ${fill ? "b" : "s"} Q\n`; } }); continue; }
      if (fill && e !== paper) marks.push({ ...b, draw: (y) => `${fill} rg ${f(x0)} ${f(y(b.bottom))} ${f(x1 - x0)} ${f(y(b.top) - y(b.bottom))} re f\n` });
      const rule = (t: { w: number; c: string; d: string }, a: Box, line: (y: (v: number) => number) => number[]) => { if (t.w) marks.push({ ...a, draw: (y) => { const [p, q, u, v] = line(y); return `q ${t.c} RG ${f(t.w)} w ${t.d === "dashed" ? `[${f(t.w * 3)} ${f(t.w * 3)}] 0 d ` : t.d === "dotted" ? `[${f(t.w)} ${f(t.w)}] 0 d ` : ""}${f(p)} ${f(q)} m ${f(u)} ${f(v)} l S Q\n`; } }); };
      const T = side("Top"), B = side("Bottom"), L = side("Left"), R = side("Right"), up = b.top + (T.w * S) / 2, low = b.bottom - (B.w * S) / 2;
      rule(T, { top: b.top, bottom: b.top + T.w * S }, (y) => [x0, y(up), x1, y(up)]); rule(B, { top: b.bottom - B.w * S, bottom: b.bottom }, (y) => [x0, y(low), x1, y(low)]);
      rule(L, b, (y) => [x0 + L.w / 2, y(b.top), x0 + L.w / 2, y(b.bottom)]); rule(R, b, (y) => [x1 - R.w / 2, y(b.top), x1 - R.w / 2, y(b.bottom)]);
    }

    // Words
    const walk = view.document.createTreeWalker(paper, NodeFilter.SHOW_TEXT), range = view.document.createRange(), rows = new Map<Element, Box[]>(); let node: Node | null, count = 0;
    while ((node = walk.nextNode())) {
      const at = node.parentElement!, text = node.nodeValue ?? ""; if (!text.trim() || at.closest("svg")) continue;
      if (++count % 400 === 0) await new Promise((ok) => setTimeout(ok)); // the page stays alive while a long book is made
      const s = style(at), size = parseFloat(s.fontSize) / S, face = faces[faceOf(s)], share = face.asc / (face.asc + face.desc), block = at.closest("p,li,td,th,dd,h1,h2,h3,h4") ?? at;
      for (const m of text.matchAll(/\S+/g)) {
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length); let bits: [string, DOMRect][] = [[m[0], range.getBoundingClientRect()]];
        if (range.getClientRects().length > 1) { bits = []; let i = m.index; for (const c of m[0]) { range.setStart(node, i); range.setEnd(node, (i += c.length)); const r = range.getBoundingClientRect(), last = bits.at(-1); if (last && Math.abs(last[1].top - r.top) < 2) { last[0] += c; last[1] = new DOMRect(last[1].left, r.top, r.right - last[1].left, r.height); } else bits.push([c, r]); } }
        for (const [w, r] of bits) { const b = box(r); word(w, s, size, X(r.left), r.width / S, b.top + (b.bottom - b.top) * share, b); const l = rows.get(block) ?? [], last = l.at(-1); if (last && b.top < last.bottom - 2) { last.top = Math.min(last.top, b.top); last.bottom = Math.max(last.bottom, b.bottom); } else l.push(b); rows.set(block, l); }
      }
    }
    // A paragraph leaves at least three lines on each side of a cut, as paper.css asks of the printer.
    for (const [e, l] of rows) { keep.push(...l); if (l.length > 1) { keep.push({ top: l[0].top, bottom: l[Math.min(2, l.length - 1)].bottom }, { top: l[Math.max(0, l.length - 3)].top, bottom: l.at(-1)!.bottom }); }
      if (e.tagName === "LI" && style(e).listStyleType === "disc") { const s = style(e), r = e.getBoundingClientRect(), z = parseFloat(s.fontSize) / S, cy = (l[0].top + l[0].bottom) / 2 + 0.08 * z * S, x = X(r.left) - z * 0.62, d = z * 0.34; marks.push({ top: l[0].top, bottom: l[0].bottom, draw: (y) => `q ${rgb(s.color)} RG 1 J ${f(d)} w ${f(x)} ${f(y(cy))} m ${f(x)} ${f(y(cy))} l S Q\n` }); } }

    const end = marks.reduce((a, m) => Math.max(a, m.bottom), 0), pages = cuts(end, TALL * S, keep, force), fonts = new Map<string, PDFRef>(), images = new Map<string, PDFRef>();
    for (const [n, seen] of used) fonts.set(n, await font(lib, doc, n, faces[n], seen));
    for (const [id, get] of pics) images.set(id, (await doc.embedJpg(await get())).ref);
    for (const [n, p] of pages.entries()) {
      const here = marks.filter((m) => m.bottom > p.top + 0.5 && m.top < p.bottom - 0.5 && (m.bottom - m.top > TALL * S || (m.top + m.bottom) / 2 < p.bottom || m.top < p.top) ), sheet = doc.addPage([612, 792]);
      const y = (v: number) => UP - (Math.min(Math.max(v, p.top), p.bottom) - p.top) / S, body = here.map((m) => m.draw(y, n)).join("");
      for (const [k, ref] of fonts) sheet.node.setFontDictionary(lib.PDFName.of(k), ref); for (const m of here) if (m.pic) sheet.node.setXObject(lib.PDFName.of(m.pic), images.get(m.pic)!);
      sheet.node.set(lib.PDFName.of("Contents"), doc.context.register(doc.context.flateStream(body)));
    }
    doc.setTitle(title, { showInWindowTitleBar: true }); doc.setLanguage("en"); doc.setCreator("Sinon Learning"); doc.setProducer("Sinon Learning"); return (await doc.save()) as BlobPart;
  } finally { frame.remove(); }
}

/** One weight of a font inside the file, with a table that turns the drawn letters back into text for searching and copying. */
async function font(lib: typeof import("pdf-lib"), doc: PDFDocument, name: string, face: Face, seen: Map<number, string>) {
  const r = await fetch(`/fonts/apworld/pdf/${face.file}`); if (!r.ok) throw new Error(name); const c = doc.context, k = 1000 / face.up, N = lib.PDFName.of, base = N(`AP-${name}`), file = c.register(c.flateStream(new Uint8Array(await r.arrayBuffer())));
  const about = c.register(c.obj({ Type: "FontDescriptor", FontName: base, Flags: name.startsWith("serif") ? 6 : 4, FontBBox: face.box.map((v) => Math.round(v * k)), ItalicAngle: 0, Ascent: Math.round(face.asc * k), Descent: -Math.round(face.desc * k), CapHeight: 700, StemV: 80, FontFile2: file }));
  const under = c.register(c.obj({ Type: "Font", Subtype: "CIDFontType2", BaseFont: base, CIDToGIDMap: "Identity", CIDSystemInfo: { Registry: lib.PDFString.of("Adobe"), Ordering: lib.PDFString.of("Identity"), Supplement: 0 }, FontDescriptor: about, DW: 0, W: [0, face.wide.map((v) => Math.round(v * k))] }));
  const hex = (v: number) => v.toString(16).padStart(4, "0"), list = [...seen], groups: string[] = []; for (let i = 0; i < list.length; i += 100) { const g = list.slice(i, i + 100); groups.push(`${g.length} beginbfchar\n${g.map(([id, ch]) => `<${hex(id)}> <${[...Array(ch.length).keys()].map((j) => hex(ch.charCodeAt(j))).join("")}>`).join("\n")}\nendbfchar`); }
  const back = c.register(c.flateStream(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${groups.join("\n")}\nendcmap CMapName currentdict /CMap defineresource pop end end`));
  return c.register(c.obj({ Type: "Font", Subtype: "Type0", BaseFont: base, Encoding: "Identity-H", DescendantFonts: [under], ToUnicode: back }));
}
