// The lanes under the scenes: markers, captions, the shape of the voice, and
// the author's own sounds. Everything here can be dragged in time.
import { useEffect, useRef, useState, type PointerEvent as RPointer } from "react";
import { Flag, Trash2 } from "lucide-react";
import { itemOf } from "../media";
import { change, captionRows, laid, lengthOf, move, ownCaptions, peaks, without, type Clip } from "../strips";
import { withScene } from "../actions";
import type { Storyboard } from "../schema";
import { hear } from "./listen";
import { useStudio } from "./store";

const PER = 24; // peaks a second
const waves = new Map<string, Promise<number[]>>();
// The shape of a recording. Listened to once, then kept while the page is open.
export function useWave(url: string | undefined): number[] {
  const [wave, setWave] = useState<{ url?: string; list: number[] }>({ list: [] }), blob = itemOf(url)?.blob;
  useEffect(() => {
    if (!url || !blob) return;
    let live = true;
    if (!waves.has(url)) waves.set(url, hear(blob).then((h) => (h ? peaks(h.samples, Math.max(1, Math.round((h.samples.length / h.rate) * PER))) : [])));
    void waves.get(url)!.then((list) => live && setWave({ url, list }));
    return () => { live = false; };
  }, [url, blob]);
  return wave.url === url ? wave.list : [];
}
// Its louder half fills the height; a quiet recording is still visible.
export function Wave({ url, from = 0, seconds, color = "#9A3B26" }: { url: string; from?: number; seconds: number; color?: string }) {
  const all = useWave(url), list = all.slice(Math.round(from * PER), Math.round((from + seconds) * PER)), top = Math.max(0.05, ...list);
  if (!list.length) return null;
  const n = Math.max(1, Math.round(seconds * PER));
  return <svg aria-hidden viewBox={`0 0 ${n} 20`} preserveAspectRatio="none" className="absolute inset-0 size-full"><path d={list.map((v, i) => { const h = Math.max(0.6, (v / top) * 9); return `M${i + 0.5} ${10 - h}V${10 + h}`; }).join("")} stroke={color} strokeWidth={0.7} /></svg>;
}

type Held = { base: Storyboard; x: number; from: number; to: number; part: "all" | "start" | "end"; go: (base: Storyboard, from: number, to: number) => Storyboard; moved: boolean };
export function Strips({ px, snap, onOpen }: { px: number; snap: (t: number) => number; onOpen?: (tab: "script" | "sound") => void }) {
  const s = useStudio(), { sb, scene } = s, held = useRef<Held | null>(null), [at, setAt] = useState<number | null>(null), rows = sb.meta.captions === "off" ? [] : captionRows(sb), own = ownCaptions(sb), total = lengthOf(sb);
  const starts = new Map(sb.scenes.map((x, i) => [x.id, sb.scenes.slice(0, i).reduce((n, y) => n + y.durationInSeconds, 0)]));
  const take = (e: RPointer, from: number, to: number, part: Held["part"], go: Held["go"]) => { if (e.button) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); held.current = { base: sb, x: e.clientX, from, to, part, go, moved: false }; };
  const drag = {
    onPointerMove: (e: RPointer) => {
      const h = held.current; if (!h) return;
      const by = (e.clientX - h.x) / px;
      if (!h.moved && Math.abs(e.clientX - h.x) < 3) return;
      h.moved = true;
      const from = h.part === "end" ? h.from : Math.max(0, snap(h.from + by)), to = h.part === "all" ? from + h.to - h.from : h.part === "end" ? Math.max(h.from + 0.1, snap(h.to + by)) : h.to;
      setAt(h.part === "end" ? to : from);
      s.update(() => h.go(h.base, h.part === "start" ? Math.min(from, h.to - 0.1) : from, to), "strip" + h.from);
    },
    onPointerUp: () => { held.current = null; setAt(null); }, onPointerCancel: () => { held.current = null; setAt(null); },
  };
  const step = (go: Held["go"], from: number, to: number) => (e: React.KeyboardEvent) => { const by = e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0; if (!by || !e.altKey) return; e.preventDefault(); e.stopPropagation(); s.update((x) => go(x, Math.max(0, from + by), to + by), "strip" + from); };
  const lane = "relative mt-1 h-7 lg:h-5", edge = "absolute inset-y-0 z-10 w-3 cursor-ew-resize touch-none lg:w-1.5", block = "absolute inset-y-0 cursor-grab touch-none overflow-hidden rounded border text-left text-[10px] font-semibold leading-none focus-visible:outline-2 focus-visible:outline-[var(--act)]";
  const caps = own ? laid(sb, "captions") : [], sounds = laid(sb, "sounds"), voices = sb.scenes.filter((x) => x.voiceUrl);
  return (
    <>
      {rows.length > 0 && (
        <ul aria-label="Captions in time" className={lane}>
          {!own && rows.map((r, i) => <li key={i} aria-hidden title={r.text} className="absolute inset-y-0 overflow-hidden whitespace-nowrap rounded border border-dashed border-[var(--line)] px-1 text-[10px] leading-7 text-[var(--ink-2)] lg:leading-[18px]" style={{ left: r.from * px, width: Math.max(3, (r.to - r.from) * px - 2) }} onClick={() => onOpen?.("script")}>{r.text}</li>)}
          {caps.map(({ scene: sid, from, it }) => {
            const to = from + it.to - it.at, go: Held["go"] = (b, a, z) => { const [next, home, id] = move(b, "captions", sid, it.id, a), start = laid(next, "captions").find((x) => x.scene === home && x.it.id === id)!; return change(next, "captions", home, id, { to: start.it.at + z - a }); };
            return (
              <li key={sid + it.id} className="absolute inset-y-0" style={{ left: from * px, width: Math.max(6, (to - from) * px - 2) }}>
                <button type="button" title={it.text} aria-label={`Caption at ${from.toFixed(1)} seconds: ${it.text}`} className={`${block} inset-x-0 w-full whitespace-nowrap border-[#D9A441] bg-[var(--tint)] px-1 text-[var(--ink)]`} onPointerDown={(e) => take(e, from, to, "all", go)} {...drag} onKeyDown={step(go, from, to)} onDoubleClick={() => onOpen?.("script")}>{it.text}</button>
                <span aria-hidden className={edge + " left-0"} onPointerDown={(e) => take(e, from, to, "start", go)} {...drag} /><span aria-hidden className={edge + " right-0"} onPointerDown={(e) => take(e, from, to, "end", go)} {...drag} />
              </li>
            );
          })}
        </ul>
      )}
      {(voices.length > 0 || sb.meta.voiceoverUrl) && (
        <div role="img" aria-label="The voice, louder where it is taller" className={lane + " lg:!h-6"} data-testid="voice-lane">
          {sb.meta.voiceoverUrl && <span className="absolute inset-y-0 left-0 overflow-hidden rounded bg-[var(--tint)]" style={{ width: total * px }}><Wave url={sb.meta.voiceoverUrl} seconds={total} /></span>}
          {voices.map((x) => <span key={x.id} className="absolute inset-y-0 overflow-hidden rounded bg-[var(--tint)]" style={{ left: starts.get(x.id)! * px, width: x.durationInSeconds * px - 4 }}><Wave url={x.voiceUrl!} seconds={x.durationInSeconds} /></span>)}
        </div>
      )}
      {sounds.length > 0 && (
        <ul aria-label="Your sounds in time" className={lane}>
          {sounds.map(({ scene: sid, from, it }) => {
            const go: Held["go"] = (b, a, z) => { const [next, home, id] = move(b, "sounds", sid, it.id, a); return change(next, "sounds", home, id, { seconds: Math.max(0.1, Math.round((z - a) * 100) / 100) } as Partial<Clip>); };
            return (
              <li key={sid + it.id} className="absolute inset-y-0" style={{ left: from * px, width: Math.max(10, it.seconds * px - 2) }}>
                <button type="button" title={`${it.name}. Double-click for its settings.`} aria-label={`Sound: ${it.name}, at ${from.toFixed(1)} seconds`} className={`${block} inset-x-0 w-full whitespace-nowrap border-[#8FB9A8] bg-[var(--tint)] px-1 text-[#173B2E]`} onPointerDown={(e) => take(e, from, from + it.seconds, "all", go)} {...drag} onKeyDown={step(go, from, from + it.seconds)} onDoubleClick={() => onOpen?.("sound")}><Wave url={it.url} from={it.skip} seconds={it.seconds} color="#6FA891" /><span className="relative">{it.name}</span></button>
                <span aria-hidden className={edge + " right-0"} onPointerDown={(e) => take(e, from, from + it.seconds, "end", go)} {...drag} />
              </li>
            );
          })}
        </ul>
      )}
      {scene.shots.length > 0 && (
        <div role="group" aria-label="Camera moves of this scene" className={lane}>
          <span aria-hidden className="absolute top-1/2 h-px bg-[#7E9BF0]" style={{ left: starts.get(scene.id)! * px, width: scene.durationInSeconds * px - 4 }} />
          {scene.shots.map((k, i) => {
            const from = starts.get(scene.id)! + k.at, go: Held["go"] = (b, a) => withScene(b, scene.id, (x) => ({ ...x, shots: x.shots.map((q, n) => (n === i ? { ...q, at: Math.round(Math.min(x.durationInSeconds, Math.max(0, a - starts.get(scene.id)!)) * 100) / 100 } : q)) }));
            return <button key={i} type="button" aria-label={`Camera move ${i + 1} at ${k.at.toFixed(1)} seconds`} title={`The camera moves here (${k.zoom.toFixed(1)}×). Drag to change when.`} className="absolute top-1/2 z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none rounded-full border-2 border-white bg-[#244BDA] focus-visible:outline-2 focus-visible:outline-[var(--act)]" style={{ left: from * px }} onPointerDown={(e) => take(e, from, from, "all", go)} {...drag} onKeyDown={step(go, from, from)} />;
          })}
        </div>
      )}
      {at !== null && <span aria-hidden className="pointer-events-none absolute inset-y-0 z-20 w-px bg-[#244BDA]" style={{ left: at * px }}><span className="absolute left-1 top-0 rounded bg-[#244BDA] px-1 text-[10px] font-bold tabular-nums text-white">{at.toFixed(2)}</span></span>}
    </>
  );
}

// Flags on the ruler. Click one to name it; drag it to move it.
export function Markers({ px, snap }: { px: number; snap: (t: number) => number }) {
  const { sb, update, player } = useStudio(), [open, setOpen] = useState<string | null>(null), held = useRef<{ base: Storyboard; x: number; from: number; moved: boolean } | null>(null);
  return (
    <ul aria-label="Markers">
      {laid(sb, "markers").map(({ scene, from, it }) => {
        const key = scene + it.id, go = (b: Storyboard, t: number) => move(b, "markers", scene, it.id, t)[0];
        return (
          <li key={key} className="absolute top-0 z-20" style={{ left: from * px }}>
            <button type="button" aria-label={`Marker ${it.name || "without a name"} at ${from.toFixed(1)} seconds`} title={it.name || "Marker"} aria-expanded={open === key} className="flex h-7 max-w-28 cursor-pointer touch-none items-center gap-0.5 rounded-r border-l-2 border-[#244BDA] bg-[var(--tint)] pl-0.5 pr-1 text-[10px] font-bold text-[#1B3AB0] focus-visible:outline-2 focus-visible:outline-[var(--act)] lg:h-[18px]"
              onPointerDown={(e) => { e.stopPropagation(); if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = { base: sb, x: e.clientX, from, moved: false }; }}
              onPointerMove={(e) => { const h = held.current; if (!h || (!h.moved && Math.abs(e.clientX - h.x) < 4)) return; h.moved = true; update(() => go(h.base, Math.max(0, snap(h.from + (e.clientX - h.x) / px))), "marker" + it.id); }}
              onPointerUp={() => { if (held.current && !held.current.moved) { setOpen(open === key ? null : key); player.current?.seekTo(Math.round(from * sb.meta.fps)); } held.current = null; }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setOpen(open === key ? null : key); } const by = e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0; if (by && e.altKey) { e.preventDefault(); e.stopPropagation(); update((x) => go(x, from + by), "marker" + it.id); } }}>
              <Flag size={9} className="shrink-0" /><span className="truncate">{it.name}</span>
            </button>
            {open === key && (
              <div className="absolute left-0 top-7 z-30 flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--paper)] p-1.5 shadow-lg" onPointerDown={(e) => e.stopPropagation()}>
                <input autoFocus aria-label="Name of the marker" placeholder="What happens here?" value={it.name} maxLength={60} className="w-40 rounded border border-[var(--line)] px-2 py-1 text-xs focus:border-[var(--act)] focus:outline-none" onChange={(e) => update((x) => change(x, "markers", scene, it.id, { name: e.target.value }), "name" + it.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { e.stopPropagation(); setOpen(null); } }} />
                <button type="button" aria-label="Remove this marker" className="cursor-pointer rounded p-1 text-[var(--ink-2)] hover:bg-[var(--sunk-2)]" onClick={() => { update((x) => without(x, "markers", scene, it.id)); setOpen(null); }}><Trash2 size={14} /></button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
