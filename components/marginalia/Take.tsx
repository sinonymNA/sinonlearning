"use client";
import { useState } from "react";
import { bookManuscript, essayManuscript, fileName, writeDocx, writeEpub, writeText } from "@/lib/marginalia/export";
import type { Book, Essay } from "@/lib/marginalia/model";
import { all, find, profile, write } from "@/lib/marginalia/store";
import { Box, Field, saveFile } from "./bits";

/** Out of the study: Word, PDF, EPUB or plain text, made on this device. */
export default function Take({ essay, book, onClose }: { essay?: Essay; book?: Book; onClose: () => void }) {
  const p = profile(), [name, setName] = useState(p.pen || p.name), [heads, setHeads] = useState(false), [busy, setBusy] = useState(""), [error, setError] = useState("");
  const make = async (kind: "docx" | "pdf" | "epub" | "txt") => { setBusy(kind); setError(""); try {
    if (name.trim() !== p.pen) write({ ...profile(), pen: name.trim() }); const look = (id: string) => find("source", id), m = book ? bookManuscript(book, new Map(all("essay").map((e) => [e.id, e])), name.trim(), look, heads) : essayManuscript(essay!, name.trim(), look, heads), file = fileName(m.title);
    if (kind === "txt") saveFile(`${file}.txt`, writeText(m), "text/plain;charset=utf-8"); else if (kind === "pdf") { const { pdfOf } = await import("./pdf"); saveFile(`${file}.pdf`, await pdfOf(m), "application/pdf"); } else { const Zip = (await import("jszip")).default, z = new Zip(); if (kind === "docx") writeDocx(z, m); else writeEpub(z, m, (book ?? essay)!.id, new Date().toISOString().replace(/\.\d+Z$/, "Z")); const type = kind === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/epub+zip"; saveFile(`${file}.${kind}`, await z.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }), type); }
  } catch (e) { console.error(e); setError("That file couldn’t be made. Your writing is safe. Try one of the others."); } setBusy(""); };
  return <Box title="Take a copy" onClose={onClose}><Field label="Your name, as it should appear" value={name} set={setName} /><label className="mg-check"><input type="checkbox" checked={heads} onChange={(e) => setHeads(e.target.checked)} /><span>Print the part names (The Curiosity, The Investigation, The Reflection)</span></label>
    <div className="mg-files">{([["docx", "Word", "Double-spaced, with real footnotes. For editors and agents"], ["pdf", "PDF", "Set like a book, ready to print or send"], ["epub", "EPUB", "For Apple Books, Kindle and other readers"], ["txt", "Plain text", "Opens anywhere"]] as const).map(([k, n, w]) => <button type="button" key={k} disabled={!!busy} onClick={() => void make(k)}><strong>{busy === k ? "Making it…" : n}</strong><small>{w}</small></button>)}</div>{error && <p className="mg-warn" role="alert">{error}</p>}</Box>;
}
