"use client";
// The public library shelf on the Pacer home page: anyone can read these books; teachers can share a book they have the right to share.
import { useCallback, useEffect, useState } from "react";
import { fetchShelf, shareBook, removePublic, restorePublic, reportPublic, type PubShelf, type PubMeta } from "../../lib/pacer/publicLib";
import type { LibItem } from "../../lib/pacer/store";
import { getBook } from "../../lib/pacer/store";

export default function PublicShelf({ mine, onRead, busy }: { mine: LibItem[]; onRead: (id: string) => void; busy: boolean }) {
  const [shelf, setShelf] = useState<PubShelf | null>(null), [pick, setPick] = useState(""), [license, setLicense] = useState(""), [source, setSource] = useState(""), [attest, setAttest] = useState(false), [msg, setMsg] = useState<string | null>(null), [working, setWorking] = useState(false), [open, setOpen] = useState(false), [confirm, setConfirm] = useState<string | null>(null);
  const load = useCallback(() => { fetchShelf().then(setShelf); }, []);
  useEffect(load, [load]);
  if (!shelf || !shelf.enabled) return null;
  const ids = new Set(shelf.books.map((b) => b.id)), shareable = mine.filter((l) => l.local !== false && !l.pub && !ids.has(l.id));
  const submit = async () => {
    const it = mine.find((l) => l.id === pick); if (!it) return; setWorking(true); setMsg(null);
    const b = await getBook(it.id); if (!b) { setWorking(false); setMsg("That book is not stored on this device. Open the file again first."); return; }
    const r = await shareBook(b, license, source.trim()); setWorking(false);
    if (r.ok) { setMsg(`“${it.title}” is now in the public library.`); setPick(""); setSource(""); setAttest(false); setLicense(""); load(); } else setMsg(r.error);
  };
  const act = async (fn: () => Promise<boolean>, ok: string) => { setConfirm(null); setMsg((await fn()) ? ok : "That did not work. Try again."); load(); };
  const row = (b: PubMeta) => (
    <li key={b.id} className="pc-pubbook">
      <div><b>{b.title}</b>{b.author ? <span> · {b.author}</span> : null}<small>{b.words.toLocaleString()} words · {shelf.licenses[b.license] ?? b.license}{b.reported ? " · REPORTED, hidden from the public" : ""}</small></div>
      <div className="pc-row">
        <button className="pc-btn pri" disabled={busy} onClick={() => onRead(b.id)}>Read</button>
        {shelf.teacher && b.reported && <button className="pc-btn" onClick={() => act(() => restorePublic(b.id), "Put back on the shelf.")}>Restore</button>}
        {shelf.teacher ? (confirm === b.id ? <button className="pc-btn" onClick={() => act(() => removePublic(b.id), "Removed from the public library.")}>Really remove</button> : <button className="pc-btn" onClick={() => setConfirm(b.id)}>Remove</button>)
          : <button className="pc-btn" aria-label={`Report ${b.title}`} onClick={() => act(() => reportPublic(b.id), "Thanks. It is hidden until a teacher reviews it.")}>Report</button>}
      </div>
    </li>);
  return (
    <section className="pc-card pc-pub" aria-label="Public library">
      <h2>Public library</h2>
      <p className="pc-note">Free to read for anyone, no account needed. Only public-domain, openly licensed or permission-granted books are shared here. If something should not be on this shelf, press Report.</p>
      {shelf.books.length === 0 ? <p className="pc-note">No books yet.{shelf.teacher ? " Share the first one below." : ""}</p> : <ul className="pc-pubs">{shelf.books.map(row)}</ul>}
      {msg && <p className="pc-busy" role="status">{msg}</p>}
      {shelf.teacher && (
        <div className="pc-pubadd">
          <button className="pc-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Share a book with everyone"}</button>
          {open && (
            <div className="pc-pubform">
              {shareable.length === 0 ? <p className="pc-note">Open a book from a file first (above). It then appears here to share.</p> : (<>
                <label>Book<select value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Choose a book on this device…</option>{shareable.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
                <label>Why you may share it<select value={license} onChange={(e) => setLicense(e.target.value)}><option value="">Choose…</option>{Object.entries(shelf.licenses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label>Source (a link or a note)<input value={source} maxLength={300} onChange={(e) => setSource(e.target.value)} placeholder="e.g. gutenberg.org/ebooks/1342" /></label>
                <label className="pc-toggle"><input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} /><span>I confirm this book is public domain, openly licensed, or that I have permission to share it with everyone.</span></label>
                <button className="pc-btn pri" disabled={working || !pick || !license || source.trim().length < 4 || !attest} onClick={submit}>{working ? "Sharing…" : "Share to the public library"}</button>
                <p className="pc-note">A recent novel from a shop or a pirate site is not public domain. Those cannot go here.</p>
              </>)}
            </div>)}
        </div>)}
    </section>);
}
