// How it went: who was still watching at every moment, and the scenes that
// lost people.
import { useMemo, useRef, useState } from "react";
import { ExternalLink, TrendingDown } from "lucide-react";
import type { Sent, Storyboard } from "../../schema";
import { lossesOf, worst } from "../../publish/leaving";
import { clock } from "../../publish/post";
import { askWho, onYouTube, useWatched, type Known } from "../../publish/watched";
import { button, lime, note } from "../fields";
import { SceneStill, titleOf } from "../Timeline";

const pct = (v: number) => `${Math.round(v * 100)}%`;
const W = 1000, H = 220;
function Curve({ sb, sent, known }: { sb: Storyboard; sent: Sent; known: Known }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<number | null>(null), whole = sent.cuts.reduce((n, [, d]) => n + d, 0), top = Math.max(1, ...known.stayed.map((s) => s.share));
  const losses = useMemo(() => lossesOf(sent, known.stayed), [sent, known]), bad = worst(losses), nameOf = (id: string) => { const i = sb.scenes.findIndex((s) => s.id === id); return i < 0 ? "a scene that is no longer in the film" : `scene ${i + 1}, ${titleOf(sb.scenes[i])}`; };
  const x = (r: number) => r * W, y = (v: number) => H - (v / top) * (H - 8), starts = sent.cuts.map((_, i) => sent.cuts.slice(0, i).reduce((n, [, d]) => n + d, 0) / whole);
  const line = known.stayed.map((s, i) => `${i ? "L" : "M"}${x(s.at).toFixed(1)} ${y(s.share).toFixed(1)}`).join(""), near = at === null ? null : known.stayed.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a)), sceneThen = near && sent.cuts[Math.max(0, starts.findLastIndex((s) => s <= near.at))];
  const last = known.stayed[known.stayed.length - 1];
  return (
    <>
      <div ref={box} className="relative mt-4 touch-pan-y" onPointerMove={(e) => { const b = box.current!.getBoundingClientRect(); setAt(Math.min(1, Math.max(0, (e.clientX - b.left) / b.width))); }} onPointerLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[200px] w-full" role="img" aria-label={`Half way through, ${pct(known.stayed[Math.floor(known.stayed.length / 2)].share)} of the people who started were still watching. At the end it was ${pct(last.share)}.`}>
          {bad.map((l) => { const i = sent.cuts.findIndex(([id]) => id === l.scene); return <rect key={l.scene} x={x(starts[i])} width={x(sent.cuts[i][1] / whole)} y={0} height={H} fill="var(--accent)" opacity={0.22} />; })}
          {[0.25, 0.5, 0.75, 1].filter((v) => v <= top).map((v) => <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
          {starts.slice(1).map((s) => <line key={s} x1={x(s)} x2={x(s)} y1={H - 10} y2={H} stroke="var(--ink-3)" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
          <path d={`${line}L${x(last.at)} ${H}L${x(known.stayed[0].at)} ${H}Z`} fill="var(--publish)" opacity={0.14} />
          <path d={line} fill="none" stroke="var(--publish)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {near && <line x1={x(near.at)} x2={x(near.at)} y1={0} y2={H} stroke="var(--ink)" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
        </svg>
        {[0.5, 1].map((v) => <span key={v} aria-hidden className="pointer-events-none absolute right-0 rounded bg-[var(--paper)]/80 px-1 text-[11px] tabular-nums text-[var(--ink-2)]" style={{ top: `calc(${(y(v) / H) * 100}% + 2px)` }}>{pct(v)}</span>)}
        {near && <>
          <span aria-hidden className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--publish)] ring-2 ring-[var(--paper)]" style={{ left: `${near.at * 100}%`, top: `${(y(near.share) / H) * 100}%` }} />
          <span className="pointer-events-none absolute top-1 z-10 w-max max-w-[240px] rounded-xl bg-[var(--strong)] px-3 py-2 text-[12px] leading-snug text-white shadow-lg" style={near.at > 0.6 ? { right: `${(1 - near.at) * 100 + 1.5}%` } : { left: `${near.at * 100 + 1.5}%` }}><b className="tabular-nums">{pct(near.share)}</b> still there at {clock(near.at * whole)}{sceneThen && <span className="block opacity-85">{nameOf(sceneThen[0])}</span>}</span>
        </>}
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[var(--ink-2)]"><span>0:00</span><span>{clock(whole / 2)}</span><span>{clock(whole)}</span></div>
      {bad.length > 0 ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">{bad.map((l) => { const s = sb.scenes.find((x) => x.id === l.scene); return (
          <li key={l.scene} className="flex items-start gap-3 rounded-2xl bg-[var(--sunk)] p-3">{s && <span className="shrink-0 overflow-hidden rounded-lg" aria-hidden><SceneStill econ={sb.econ} scene={s} meta={sb.meta} width={sb.meta.width > sb.meta.height ? 84 : 44} /></span>}<span className="min-w-0"><span className="flex items-center gap-1 text-[13px] font-bold"><TrendingDown size={14} className="shrink-0 text-[var(--act-ink)]" />{pct(l.lost)} gone</span><span className={note + " line-clamp-3"}>during {nameOf(l.scene)}</span></span></li>); })}</ul>
      ) : <p className={note + " mt-3"}>People leave evenly all the way through. No single scene drives them off.</p>}
      <details className="mt-3 text-[12px]"><summary className="cursor-pointer font-semibold">As a table</summary><div className="mt-2 max-h-56 overflow-auto"><table className="w-full text-left tabular-nums"><thead><tr><th className="pr-3">Scene</th><th className="pr-3">At its start</th><th className="pr-3">At its end</th><th>Gone</th></tr></thead><tbody>{losses.map((l) => <tr key={l.scene} className="border-t border-[var(--line)]"><td className="py-1 pr-3">{nameOf(l.scene)}</td><td>{pct(l.from)}</td><td>{pct(l.to)}</td><td>{pct(Math.max(0, l.lost))}</td></tr>)}</tbody></table></div></details>
    </>
  );
}

export function Watching({ sb, client }: { sb: Storyboard; client: string }) {
  const sent = [...onYouTube(sb)].reverse(), known = useWatched(), [which, setWhich] = useState(0), one = sent[Math.min(which, sent.length - 1)], [busy, setBusy] = useState(false), [problem, setProblem] = useState("");
  if (!one) return null;
  const k = known[one.id];
  return (
    <section aria-label="Who kept watching" className="rounded-[22px] bg-[var(--paper)] p-4 shadow-[var(--lift)] sm:p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="display flex-1 text-[19px]">Who kept watching</h2>
        {sent.length > 1 && <select aria-label="Which one" value={which} onChange={(e) => setWhich(Number(e.target.value))} className="min-h-9 cursor-pointer rounded-lg bg-[var(--sunk)] px-2 text-[13px] font-semibold">{sent.map((s, i) => <option key={s.id} value={i}>{s.cut === "film" ? "The film" : "The tall cut"}, {new Date(s.when).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</option>)}</select>}
        <a href={one.url} target="_blank" rel="noreferrer" className={button}>Watch it <ExternalLink size={13} /></a>
        <button type="button" className={k ? button : lime} disabled={busy || !client} onClick={() => { setBusy(true); setProblem(""); void askWho(one.id).catch((e: Error) => setProblem(e.message)).finally(() => setBusy(false)); }}>{busy ? "Asking YouTube…" : k ? "Ask again" : "See who stayed"}</button>
      </div>
      {k && <p className={note + " mt-1"}><b className="tabular-nums text-[var(--ink)]">{k.views.toLocaleString("en-US")}</b> views{k.average > 0 && <>, <b className="tabular-nums text-[var(--ink)]">{clock(k.average)}</b> watched on average</>}. Asked {new Date(k.when).toLocaleDateString(undefined, { day: "numeric", month: "short" })}.</p>}
      {problem && <p role="alert" className="mt-2 text-[13px] text-[var(--warn)]">{problem}</p>}
      {k ? (k.stayed.length >= 5 ? <Curve sb={sb} sent={one} known={k} /> : <p className={note + " mt-3"}>YouTube has no graph for it yet. It needs a day or two and enough people who watched.</p>) : <p className={note + " mt-2"}>A day or two after it goes out, YouTube knows where people stopped watching. It also shows up over the scenes in the film room, so you can see which one to fix next time.</p>}
    </section>
  );
}
