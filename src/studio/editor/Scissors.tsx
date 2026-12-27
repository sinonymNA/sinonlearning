// The scissors: draw loosely round someone with a finger or the mouse, or tap
// from point to point. The outline tightens onto them, and two brushes put
// back or take away whatever it got wrong.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from "react";
import { Box, Eraser, Paintbrush, RotateCcw, Scissors as Icon, Undo2, X } from "lucide-react";
import { addMedia, playable, refOf } from "../media";
import { withScene } from "../actions";
import { newLayer } from "../schema";
import type { Pt } from "../lift";
import { area, BRUSH, cutAlready, cutLines, lookAt, snip, type Dab } from "../snip";
import { keepMine } from "../table/mine";
import { edgeColor, idFor, standUp, withThing, wobbly, type Own } from "../table/own";
import { button, iconButton, lime } from "./fields";
import { useStudio } from "./store";

// `make`: what is cut out becomes a thing on the table, at one of the scene's
// parts or as what the scene is about. `own`: the address is a file just chosen.
export type Snipping = { url: string; name: string; credit?: string; layer?: string; make?: { part?: number }; own?: boolean };

const LOUPE = 132, NEAR = 0.05;

export function Scissors({ of }: { of: Snipping }) {
  const { sb, setSnipping, scene, setLayer, select, update, say } = useStudio();
  const dialog = useRef<HTMLDialogElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [points, setPoints] = useState<Pt[]>([]);
  const [steps, setSteps] = useState<number[]>([]); // how many points there were before each stroke or tap
  const [closed, setClosed] = useState(false);
  const [dabs, setDabs] = useState<Dab[]>([]);
  const [keep, setKeep] = useState(true); // which brush
  const [snug, setSnug] = useState(true);
  const [border, setBorder] = useState(true);
  const [finger, setFinger] = useState<{ at: Pt; w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<Pt[][] | null>(null); // the edge of a picture that came without a background
  const stroke = useRef<{ from: Pt; moved: boolean } | null>(null);
  const src = of.own ? of.url : playable(of.url), make = of.make;
  const [name, setName] = useState(() => (/^(img|dsc|image|photo|picture|screenshot|pxl|\d)/i.test(of.name) ? "" : of.name.replace(/[_-]+/g, " ").trim().slice(0, 40)));

  const leave = () => { setSnipping(null); if (of.own) setTimeout(() => URL.revokeObjectURL(of.url), 1000); };
  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => {
    let live = true;
    const i = new Image();
    if (/^https?:/.test(src)) i.crossOrigin = "anonymous";
    i.src = src;
    i.decode().then(() => { if (!live) return; setImg(i); if (!make) return; try { const c = cutAlready(i); if (c) { setPoints(c.lines[0]); setReady(c.lines); setClosed(true); } } catch { /* another site's picture */ } }, () => live && say("This picture could not be opened. Save it to your computer and upload it first.", true));
    return () => {
      live = false;
    };
  }, [src, say, make]);
  const look = useMemo(() => {
    try {
      return img && lookAt(img);
    } catch {
      return null; // another site's picture, which the browser will not let a page read
    }
  }, [img]);
  // Finding the outline takes up to a second or two, so the loop as it stands is
  // shown first, and a new stroke waits for the finger to lift.
  const [found, setFound] = useState<{ of: unknown; loops: Pt[][] } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const job = useMemo(() => (closed ? { points, snug, dabs } : null), [closed, points, snug, dabs]);
  useEffect(() => {
    if (!job || !look || drawing) return;
    const t = setTimeout(() => setFound({ of: job, loops: ready && !job.dabs.length ? ready : cutLines(job.points, look, job.snug, job.dabs, !!make) }), 40);
    return () => clearTimeout(t);
  }, [job, look, drawing, ready, make]);
  const loops = closed ? (found?.loops.length ? found.loops : [points]) : null;
  const fitting = closed && found?.of !== job;

  const ratio = img ? (img.naturalWidth || 1) / (img.naturalHeight || 1) : 1;
  const spot = (e: RPointer): Pt => {
    const r = board.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const point = (e: RPointer, at: Pt) => {
    const r = e.currentTarget.getBoundingClientRect();
    setFinger({ at, w: r.width * 2.6, h: r.height * 2.6 });
  };
  const apart = (a: Pt, b: Pt) => Math.hypot((a[0] - b[0]) * Math.min(1, ratio), (a[1] - b[1]) / Math.max(1, ratio));
  function down(e: RPointer<HTMLDivElement>) {
    if (!img || busy || e.button !== 0 || stroke.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = spot(e);
    stroke.current = { from: p, moved: false };
    point(e, p);
    setDrawing(true);
    if (closed) return setDabs([...dabs, { keep, path: [p] }]);
    if (points.length > 2 && apart(p, points[0]) < NEAR) return setClosed(true);
    setSteps([...steps, points.length]);
    setPoints([...points, p]);
  }
  function move(e: RPointer<HTMLDivElement>) {
    const s = stroke.current;
    if (!s) return;
    const p = spot(e);
    point(e, p);
    if (!s.moved && apart(p, s.from) < 0.012) return;
    s.moved = true;
    if (closed) return setDabs((list) => list.map((d, i) => (i === list.length - 1 ? { ...d, path: [...d.path, p] } : d)));
    setPoints((list) => (apart(p, list[list.length - 1]) < 0.004 ? list : [...list, p]));
  }
  function up() {
    const s = stroke.current;
    stroke.current = null;
    setFinger(null);
    setDrawing(false);
    // Coming back round to the start finishes the outline.
    if (s?.moved && !closed && points.length > 12 && area(points) > 0.002 && apart(points[points.length - 1], points[0]) < NEAR * 1.6) setClosed(true);
  }
  function back() {
    if (dabs.length) return setDabs(dabs.slice(0, -1));
    if (ready) { setReady(null); setPoints([]); setSteps([]); return setClosed(false); }
    if (closed) return setClosed(false);
    const n = steps[steps.length - 1] ?? 0;
    setPoints(points.slice(0, n));
    setSteps(steps.slice(0, -1));
  }
  async function cut() {
    if (!img || !look) return say("This site does not let its pictures be cut. Save it to your computer and upload it first.", true);
    const [path = [], ...holes] = found && found.of === job && job ? found.loops : cutLines(points, look, snug, dabs, !!make);
    if (area(path) < 0.0008) return say("Draw all the way round what you want to keep.");
    setBusy(true);
    try {
      if (make) {
        const out = await snip(img, path, false, holes), called = name.trim() || "My thing", m = await addMedia(out.blob, `${called}, for the table.webp`, { credit: of.credit }), small = document.createElement("canvas"), g = small.getContext("2d", { willReadFrequently: true })!, bit = await createImageBitmap(out.blob), k = 240 / Math.max(bit.width, bit.height);
        small.width = Math.max(8, Math.round(bit.width * k)); small.height = Math.max(8, Math.round(bit.height * k)); g.drawImage(bit, 0, 0, small.width, small.height); bit.close();
        const shape = standUp([path, ...holes], ratio), thing: Own = { id: idFor(called, shape.line, refOf(m)), name: called, ...shape, mediaUrl: refOf(m), color: edgeColor(g.getImageData(0, 0, small.width, small.height).data, small.width, small.height), round: 0.6, stand: wobbly(shape.line) };
        void keepMine(thing).catch(() => {});
        update((x) => withScene(x, scene.id, (s) => (s.type === "tabletop" ? withThing(s, thing.id, make.part, thing) : s) as typeof s));
        say(`${called} is on the table.`);
        return leave();
      }
      const out = await snip(img, path, border);
      const m = await addMedia(out.blob, `${of.name.replace(/\.\w+$/, "")} cut-out.webp`, { credit: of.credit });
      const l = scene.layers.find((x) => x.id === of.layer);
      if (l?.kind === "image") {
        // It stays exactly where it was in the picture.
        const whole = !l.originalUrl && l.cropZoom === 1 && !l.flip && Math.abs(l.aspect / ratio - 1) < 0.03;
        const { x, y, w, h } = out.box, turn = (l.rotation * Math.PI) / 180;
        const [dx, dy] = [(x + w / 2 - 0.5) * l.w, ((y + h / 2 - 0.5) * l.w) / l.aspect]; // in frame widths
        setLayer({
          mediaUrl: refOf(m), mediaName: m.name, originalUrl: l.originalUrl ?? l.mediaUrl, aspect: out.aspect, style: "plain", cropX: 0.5, cropY: 0.5, cropZoom: 1,
          ...(whole ? { w: Math.max(0.14, l.w * w), x: l.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: l.y + ((dx * Math.sin(turn) + dy * Math.cos(turn)) * sb.meta.width) / sb.meta.height } : {}),
        }, "", l.id);
      } else {
        // Out of the scene's own picture: the cut-out takes that picture's place, standing large.
        const { width, height } = sb.meta;
        const lifted = newLayer("image", { mediaUrl: refOf(m), mediaName: m.name, originalUrl: of.url, aspect: out.aspect, w: Math.min(0.72, (height * 0.62 * out.aspect) / width), x: 0.5, y: 0.45, style: "plain", start: 0 });
        update((x) => withScene(x, scene.id, (s) => ({ ...s, layers: [...s.layers, lifted], ...(s.type === "framedClip" ? { mediaUrl: "", mediaType: undefined, mediaName: undefined, sourceLabel: of.credit ?? s.sourceLabel } : {}) }) as typeof s));
        select(scene.id, lifted.id, false);
      }
      say("Cut out. Now press Pop it.");
      leave();
    } catch (e) {
      say(`That did not work. ${(e as Error).message}`, true);
      setBusy(false);
    }
  }

  const line = (p: Pt[]) => p.map(([x, y], i) => `${i ? "L" : "M"}${(x * 100).toFixed(2)} ${(y * 100).toFixed(2)}`).join("");
  const shown = loops ?? [points];
  return (
    <dialog ref={dialog} aria-label="Scissors" onClose={leave} className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#12211F] p-0 text-white" style={{ fontFamily: '"Studio Hanken", system-ui, sans-serif' }}>
      <div className="flex h-full flex-col pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
        <header className="flex items-center gap-1 px-3 py-2">
          <button type="button" className={iconButton + " !text-white hover:!bg-white/15"} aria-label="Close the scissors" onClick={leave}><X size={20} /></button>
          <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug sm:text-center" aria-live="polite">
            {fitting && !drawing ? "Finding the edge…" : make && ready && !dabs.length ? "This picture has no background, so the edge is already there. Give it a name." : make && closed ? "Missed a bit? Paint over it. A gap you can see through, like a handle, is taken away with the brush." : closed ? "Missed a bit? Paint over it. Then cut it out." : points.length ? "Keep going, back round to the start." : "Draw round what you want to keep, or tap from point to point."}
          </p>
          <button type="button" className={iconButton + " !text-white hover:!bg-white/15"} aria-label="Step back" title="Step back" disabled={!points.length} onClick={back}><Undo2 size={19} /></button>
          <button type="button" className={iconButton + " !text-white hover:!bg-white/15"} aria-label="Start over" title="Start over" disabled={!points.length} onClick={() => { setPoints([]); setSteps([]); setClosed(false); setDabs([]); setFound(null); setReady(null); setKeep(true); }}><RotateCcw size={18} /></button>
        </header>
        <div className="relative min-h-0 flex-1" style={{ containerType: "size" }}>
          <div className="absolute inset-3 flex items-center justify-center" style={{ containerType: "size" }}>
            <div ref={board} data-testid="scissors" className="relative cursor-crosshair touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              style={{ width: `min(100cqw, 100cqh * ${ratio})`, aspectRatio: ratio }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a local picture */}
              {src && <img src={src} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full" />}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible">
                {loops && <path d={`M0 0H100V100H0Z${loops.map((l) => line(l) + "Z").join("")}`} fillRule="evenodd" fill="#1F1A15" fillOpacity={0.72} />}
                {shown[0].length > 1 && [["#1F1A15", 5], ["#F0BE4E", 2.5]].map(([c, w]) => <path key={c} d={shown.map((l) => line(l) + (loops ? "Z" : "")).join("")} fill="none" stroke={c as string} strokeWidth={w} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />)}
              </svg>
              {drawing && closed && dabs.length > 0 && (
                <svg viewBox={`0 0 ${ratio} 1`} className="pointer-events-none absolute inset-0 size-full">
                  <path d={dabs[dabs.length - 1].path.map(([x, y], i) => `${i ? "L" : "M"}${x * ratio} ${y}`).join("") + "l0 0"} fill="none" stroke={keep ? "#F0BE4E" : "#FF5A4E"} strokeOpacity={0.6} strokeWidth={BRUSH * 2 * Math.max(1, ratio)} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              {points[0] && !closed && <span className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[var(--accent)] bg-[#12211F]" style={{ left: `${points[0][0] * 100}%`, top: `${points[0][1] * 100}%` }} />}
              {!closed && steps.slice(1).map((n) => points[n] && <span key={n} className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)]" style={{ left: `${points[n][0] * 100}%`, top: `${points[n][1] * 100}%` }} />)}
            </div>
          </div>
          {finger && (
            // What is under the finger, enlarged, in whichever top corner is out of the way.
            <div aria-hidden className={`pointer-events-none absolute top-3 overflow-hidden rounded-full border-4 border-white shadow-xl ${finger.at[0] < 0.5 ? "right-3" : "left-3"}`}
              style={{ width: LOUPE, height: LOUPE, backgroundColor: "#1F1A15", backgroundImage: `url("${src}")`, backgroundRepeat: "no-repeat", backgroundSize: `${finger.w}px ${finger.h}px`, backgroundPosition: `${LOUPE / 2 - 4 - finger.at[0] * finger.w}px ${LOUPE / 2 - 4 - finger.at[1] * finger.h}px` }}>
              <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FF5A4E]" />
            </div>
          )}
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-3 py-3">
          {closed && (
            <div role="group" aria-label="Touch up" className="flex overflow-hidden rounded-xl border border-white/35">
              {([[true, "Put back", Paintbrush], [false, "Take away", Eraser]] as const).map(([on, name, I]) => (
                <button key={name} type="button" aria-pressed={keep === on} onClick={() => setKeep(on)} className={`flex min-h-11 cursor-pointer items-center gap-1.5 px-3.5 text-[13px] font-bold ${keep === on ? "bg-white text-[#12302F]" : "text-white hover:bg-white/15"}`}><I size={16} /> {name}</button>
              ))}
            </div>
          )}
          <div className="flex gap-x-5">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[13px] font-semibold"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={snug} onChange={(e) => setSnug(e.target.checked)} /> Snap to the edge</label>
            {!make && <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[13px] font-semibold"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={border} onChange={(e) => setBorder(e.target.checked)} /> White paper edge</label>}
          </div>
          {points.length > 2 && !closed && <button type="button" className={button} onClick={() => setClosed(true)}>Join the ends</button>}
          {make && closed && <input aria-label="What it is called" placeholder="What is it?" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !busy && !fitting) void cut(); }} className="min-h-11 w-44 rounded-xl border border-white/35 bg-transparent px-3 text-[16px] font-semibold text-white placeholder:text-white/60 focus-visible:outline-2 focus-visible:outline-[var(--accent)]" />}
          <button type="button" className={lime + " !min-h-11 !px-6"} disabled={points.length < 3 || busy || fitting} onClick={() => void cut()}>{make ? <Box size={16} /> : <Icon size={16} />} {busy ? "Cutting…" : make ? "Make it a thing" : "Cut it out"}</button>
        </footer>
      </div>
    </dialog>
  );
}
