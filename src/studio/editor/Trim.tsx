// Choosing which part of a clip is used: a strip of its frames with the used
// part lit up. Drag it, or watch the clip and press "Start here".
import { useEffect, useRef, useState, type PointerEvent as RPointer } from "react";
import { Scissors } from "lucide-react";
import { itemOf, playable } from "../media";
import { button, note } from "./fields";

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

// Small pictures spread evenly over a clip.
async function strip(src: string, count: number, stop: AbortSignal, put: (i: number, url: string) => void) {
  const v = document.createElement("video");
  v.muted = true;
  v.preload = "auto";
  v.src = src;
  const once = (e: string) => new Promise<void>((yes, no) => {
    v.addEventListener(e, () => yes(), { once: true });
    v.addEventListener("error", () => no(new Error("unreadable")), { once: true });
    stop.addEventListener("abort", () => no(new Error("stopped")), { once: true });
  });
  try {
    await once("loadeddata");
    const c = document.createElement("canvas");
    c.height = 54;
    c.width = Math.round((54 * v.videoWidth) / v.videoHeight) || 72;
    for (let i = 0; i < count; i++) {
      const there = once("seeked");
      v.currentTime = ((i + 0.5) / count) * v.duration;
      await there;
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      put(i, c.toDataURL("image/jpeg", 0.6));
    }
  } catch {
    // The strip is a help, not a need: the slider works without it.
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}

export function Trim({ url, start, uses, onChange }: { url: string; start: number; uses: number; onChange: (start: number) => void }) {
  const src = playable(url);
  const [total, setTotal] = useState(itemOf(url)?.seconds ?? 0);
  const [pictures, setPictures] = useState<Record<number, string>>({});
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  useEffect(() => {
    if (!src) return;
    const stop = new AbortController();
    void strip(src, 8, stop.signal, (i, picture) => !stop.signal.aborted && setPictures((p) => ({ ...p, [i]: picture })));
    return () => stop.abort();
  }, [src]);
  if (!src) return null;
  const last = Math.max(0, total - 0.2);
  const move = (s: number) => {
    const next = Math.round(Math.min(last, Math.max(0, s)) * 10) / 10;
    onChange(next);
    if (video.current) video.current.currentTime = next;
  };
  const at = (e: RPointer) => {
    const b = bar.current!.getBoundingClientRect();
    return ((e.clientX - b.left) / b.width) * total;
  };
  const part = total ? Math.min(1, uses / total) : 1;
  return (
    <div className="space-y-2" data-testid="trim">
      <video ref={video} src={src} controls playsInline preload="metadata" aria-label="The clip" className="max-h-44 w-full rounded-lg bg-black"
        onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setTotal(e.currentTarget.duration); e.currentTarget.currentTime = start; }} />
      {total > 0 && (
        <>
          <div ref={bar} className="relative h-12 cursor-ew-resize touch-none select-none overflow-hidden rounded-lg bg-[var(--strong)]"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const p = at(e), inside = p >= start && p <= start + uses;
              grab.current = inside ? p - start : Math.min(uses, total) / 2;
              if (!inside) move(p - grab.current);
            }}
            onPointerMove={(e) => grab.current !== null && move(at(e) - grab.current)}
            onPointerUp={() => (grab.current = null)} onPointerCancel={() => (grab.current = null)}>
            <div className="pointer-events-none flex h-full">
              {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-full flex-1 bg-cover bg-center" style={{ backgroundImage: pictures[i] ? `url(${pictures[i]})` : undefined }} />)}
            </div>
            <div className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--ink)]/70" style={{ width: `${(start / total) * 100}%` }} />
            <div className="pointer-events-none absolute inset-y-0 right-0 bg-[var(--ink)]/70" style={{ width: `${Math.max(0, 1 - start / total - part) * 100}%` }} />
            <div className="pointer-events-none absolute inset-y-0 rounded-md border-[3px] border-[var(--accent)]" style={{ left: `${(start / total) * 100}%`, width: `${Math.min(part, 1 - start / total) * 100}%` }} />
          </div>
          <input type="range" aria-label="Start of the clip" className="w-full cursor-pointer accent-[var(--act-ink)]" min={0} max={last} step={0.1} value={Math.min(last, start)} onChange={(e) => move(Number(e.target.value))} />
          <div className="flex items-center justify-between gap-2">
            <span className={note}>{clock(start)} to {clock(Math.min(total, start + uses))} of {clock(total)}</span>
            <button type="button" className={button} onClick={() => video.current && move(video.current.currentTime)}><Scissors size={14} /> Start here</button>
          </div>
          {start + uses > total + 0.3 && <p className={note}>The clip ends before the scene does, so it will play again from its first frame.</p>}
        </>
      )}
    </div>
  );
}
