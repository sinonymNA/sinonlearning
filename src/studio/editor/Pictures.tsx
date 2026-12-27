// Looking the pictures over. A search can bring the wrong one, and only
// somebody who knows the story can see it, so every picture stands here beside
// what is said while it shows, with others to tap instead.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ImageOff, Search, X } from "lucide-react";
import { fetchPicture, picturesFor, type FreePicture } from "../commons";
import { picturesIn, swapPicture, type Shown } from "../links";
import { addMedia, itemOf, playable, refOf, useLibrary } from "../media";
import { waysToAsk } from "../search";
import { button, iconButton, note, primary } from "./fields";
import { useStudio } from "./store";

function Row({ shown, onShow }: { shown: Shown; onShow: () => void }) {
  const { update, say, select } = useStudio();
  const [words, setWords] = useState(shown.words), [asked, setAsked] = useState(shown.words);
  const [found, setFound] = useState<FreePicture[] | null>(null), [wrong, setWrong] = useState(""), [busy, setBusy] = useState("");
  const row = useRef<HTMLLIElement>(null), [near, setNear] = useState(false);
  // Only what is looked at is searched for.
  useEffect(() => {
    const eye = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), { rootMargin: "200px" });
    if (row.current) eye.observe(row.current);
    return () => eye.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    const stop = new AbortController();
    picturesFor({ words: asked, about: waysToAsk({ words: asked }).length > 1 ? shown.caption : undefined }, stop.signal, 18)
      .then((list) => { if (!stop.signal.aborted) { setFound(list); setWrong(""); } })
      .catch((e) => { if (!stop.signal.aborted) { setFound([]); setWrong((e as Error).message); } });
    return () => stop.abort();
  }, [near, asked, shown.caption]);
  async function take(p: FreePicture) {
    setBusy(p.id);
    try {
      const { blob, name } = await fetchPicture(p), m = await addMedia(blob, name, { credit: p.credit, from: p.page });
      update((x) => swapPicture(x, shown.n, { url: refOf(m), name: m.name, type: "image", aspect: m.aspect, credit: p.credit }));
    } catch (e) {
      say((e as Error).message, true);
    }
    setBusy("");
  }
  const src = playable(shown.url), now = itemOf(shown.url);
  return (
    <li ref={row} className="grid gap-3 rounded-[22px] bg-[var(--sunk)] p-3 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-4 sm:p-4">
      <div>
        <button type="button" aria-label="Show this moment in the film" onClick={() => { select(shown.scene); onShow(); }} className="flex h-40 w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl bg-[var(--sunk-2)] sm:h-36">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local object URL
            <img src={src} alt={now?.name ?? "The picture in the film"} className="size-full object-contain" />
          ) : <span className="flex flex-col items-center gap-1.5 text-[13px] font-bold text-[var(--ink-2)]"><ImageOff size={22} /> No picture yet</span>}
        </button>
        {src && <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--ink-2)]">{now?.name}</p>}
      </div>
      <div className="min-w-0">
        {shown.caption && <p className="text-[15px] font-bold leading-snug">{shown.caption}</p>}
        {shown.said && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[var(--ink-2)]">“{shown.said}”</p>}
        <form className="mt-2.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (words.trim() && words.trim() !== asked) { setFound(null); setAsked(words.trim()); } }}>
          <input aria-label="Look for something else" value={words} onChange={(e) => setWords(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 text-base outline-none focus:border-[var(--act)] lg:min-h-9 lg:text-[13px]" />
          <button type="submit" className={button + " !bg-[var(--paper)]"} aria-label="Search"><Search size={15} /></button>
        </form>
        <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={`Other pictures for ${shown.caption || shown.words}`}>
          {!found && [0, 1, 2, 3].map((i) => <span key={i} className="h-24 w-28 shrink-0 rounded-xl bg-[var(--sunk-2)]" />)}
          {found?.map((p) => (
            <button key={p.id} type="button" aria-label={`Use ${p.title}`} title={`${p.title}\n${p.credit}`} disabled={!!busy} onClick={() => void take(p)} className={`relative h-24 w-28 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 bg-[var(--paper)] hover:border-[var(--act)] ${busy === p.id ? "border-[var(--act)]" : "border-transparent"} ${busy && busy !== p.id ? "opacity-50" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- remote thumbnail */}
              <img src={p.thumb} alt={p.title} loading="lazy" className="size-full object-cover" />
              {shown.credit === p.credit && now?.name === p.title.slice(0, 80) && <span className="absolute right-1 top-1 rounded-full bg-[var(--strong)] p-1 text-white"><Check size={12} /></span>}
            </button>
          ))}
          {found && !found.length && <p className={note}>{wrong ? `The pictures could not be reached. ${wrong}` : "Nothing free was found. Try fewer words, or the name of a famous work."}</p>}
        </div>
      </div>
    </li>
  );
}

export function Pictures({ onClose }: { onClose: () => void }) {
  const { sb, notice } = useStudio(), dialog = useRef<HTMLDialogElement>(null);
  useLibrary();
  useEffect(() => { dialog.current?.showModal(); }, []);
  const list = useMemo(() => picturesIn(sb), [sb]), missing = list.filter((p) => !playable(p.url)).length;
  return (
    <dialog ref={dialog} aria-label="Check the pictures" onClose={onClose} onClick={(e) => e.target === e.currentTarget && dialog.current?.close()} className="m-auto h-[min(900px,94dvh)] w-[min(920px,96vw)] overflow-hidden rounded-[28px] bg-[var(--paper)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-black/50">
      <div className="flex h-full flex-col">
        <div className="flex items-start gap-3 px-5 pb-3 pt-5 sm:px-7">
          <div className="flex-1">
            <h2 className="display text-[26px] leading-tight">Do these match the words?</h2>
            <p className="mt-1 text-[14px] text-[var(--ink-2)]">Tap another picture to put it in instead.{missing > 0 && ` ${missing} ${missing > 1 ? "places are" : "place is"} still empty, because nothing found was close enough.`}</p>
          </div>
          <button type="button" className={iconButton} aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </div>
        {notice?.bad && <p role="alert" className="mx-5 mb-2 rounded-xl bg-[var(--bad)] px-4 py-2 text-[13px] font-semibold text-white sm:mx-7">{notice.text}</p>}
        <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-4 sm:px-6">
          {list.map((p) => <Row key={`${p.scene}:${p.n}`} shown={p} onShow={() => dialog.current?.close()} />)}
          {!list.length && <li className={note + " p-4"}>There are no pictures in this film yet.</li>}
        </ul>
        <div className="flex justify-end border-t border-[var(--line)] px-5 py-3 sm:px-7"><button type="button" className={primary} onClick={() => dialog.current?.close()}>Done</button></div>
      </div>
    </dialog>
  );
}
