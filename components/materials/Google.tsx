"use client";
// "Google Slides": builds a PowerPoint file of a deck here in the browser. The words come from <id>-deck.json as real text,
// and each picture is cut out of the deck's own PDF, so no second copy of a deck is kept on the site.
import { useState } from "react";
import { buildDeck, mend } from "../../lib/materials/pptx.mjs";
import { hand } from "../apworld/Bits";

export type Deck = { slides: { bg: string; under?: string; items: unknown[]; notes?: string }[]; pdf?: "slides" | "answers" };
const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
type Box = { x: number; y: number; w: number; h: number };

export async function fetched(url: string) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.arrayBuffer(); }

async function asUrl(name: string) {
  const blob = new Blob([await fetched(`/materials/deck-bg/${name}`)], { type: "image/jpeg" });
  return new Promise<string>((done, failed) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = () => failed(r.error); r.readAsDataURL(blob); });
}

async function makeFile(deck: Deck, pdf: ArrayBuffer, name: string, on: (at: number, of: number) => void) {
  const [lib, pptx, { default: JSZip }] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), import("pptxgenjs"), import("jszip")]);
  lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = lib.getDocument({ data: new Uint8Array(pdf) });
  try {
    const doc = await task.promise;
    if (doc.numPages !== deck.slides.length) throw new Error(`${doc.numPages} pages for ${deck.slides.length} slides`);
    // one page and one piece of it at a time, on the same two canvases: a phone has little room for more
    const page = document.createElement("canvas"), cut = document.createElement("canvas");
    let drawn = -1;
    const picture = async (i: number, box: Box) => {
      if (drawn !== i) {
        const p = await doc.getPage(i + 1), view = p.getViewport({ scale: 1920 / p.getViewport({ scale: 1 }).width });
        page.width = 1920; page.height = Math.round(view.height);
        await p.render({ canvas: page, viewport: view, intent: "print" }).promise;
        p.cleanup(); drawn = i;
      }
      cut.width = Math.max(1, Math.round(box.w)); cut.height = Math.max(1, Math.round(box.h));
      const to = cut.getContext("2d")!;
      to.fillStyle = "#fff"; to.fillRect(0, 0, cut.width, cut.height);
      to.drawImage(page, box.x, box.y, box.w, box.h, 0, 0, cut.width, cut.height);
      return cut.toDataURL("image/jpeg", 0.86);
    };
    const behind = Object.fromEntries(await Promise.all([...new Set(deck.slides.flatMap((s) => s.under ?? []))].map(async (n) => [n, await asUrl(n)] as const)));
    const made = await buildDeck(pptx.default, deck.slides, picture, { title: name, behind, onSlide: on });
    const zip = await mend(JSZip, (await made.write({ outputType: "arraybuffer" })) as ArrayBuffer);
    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
    page.width = cut.width = 0;
    return new File([blob], `${name}.pptx`, { type: PPTX });
  } finally { void task.destroy(); }
}

/** One press makes the file and hands it over. A phone's share sheet needs a fresh tap, so then the button asks for one more. */
export default function GoogleSlides({ name, get, small }: { name: string; get: () => Promise<[Deck, ArrayBuffer]>; small?: string }) {
  const [now, setNow] = useState<"" | "wait" | "again" | "no">(""), [at, setAt] = useState(""), [made, setMade] = useState<File | null>(null);
  const press = async () => {
    if (now === "wait") return;
    try {
      let f = made;
      if (!f) { setNow("wait"); setAt(""); const [deck, pdf] = await get(); f = await makeFile(deck, pdf, name, (i, of) => setAt(`${i} of ${of}`)); setMade(f); }
      setNow((await hand(f)) ? "" : "again");
    } catch (e) { console.error(e); setNow("no"); }
  };
  return <button type="button" className="btn" aria-live="polite" onClick={() => void press()}>{now === "wait" ? (at ? `Making ${at}` : "Getting it") : now === "again" ? "Ready: open it" : now === "no" ? "Try again" : <>Get file {small && <small>{small}</small>}</>}</button>;
}
