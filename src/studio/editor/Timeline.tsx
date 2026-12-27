// The episode as a strip of scenes: drag to reorder, pull an edge to change a
// scene's length, and slide the selected scene's layers in time.
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from "react";
import { Thumbnail } from "@remotion/player";
import { ZoomIn, ChevronDown, ChevronUp, Eye, Grid3x3, Keyboard, Link2, Repeat, StepBack, StepForward, Unlink2, Boxes, ChartLine, CircleHelp, Clock, Copy, GraduationCap, FilePlay, FileText, Drama, Flag, Globe2, Image as ImageIcon, Maximize, Mic, Pause, Play, Quote, Scissors, Images, Receipt, Shapes, Signature, Sparkles, SquareScissors, Swords, Trash2, Tv, Type, TrendingDown } from "lucide-react";
import { sceneFrames, totalFrames, type Layer, type Meta, type Scene, type SceneType } from "../schema";
import { Small } from "../scenes/TabletopScene";
import { sceneAt, withLayer, withScene } from "../actions";
import { before as sceneBefore, isEcon, shifted, withObject } from "../econ/edit";
import { arrivesAt } from "../econ/stage";
import { thingName } from "../econ/names";
import { EARLY, narrationTimes } from "../moments";
import { SceneContent } from "../VideoComposition";
import { StyleProvider } from "../scenes/shared";
import { EconContext } from "../scenes/econ/context";
import { unstar } from "../text";
import { poseNames } from "../host";
import { spoken } from "../type";
import { creditOf } from "../credits";
import { storyAt } from "../era";
import type { Econ } from "../econ/schema";
import { laid, roll } from "../strips";
import { iconButton, lime } from "./fields";
import { Markers, Strips } from "./Strips";
import { clock } from "./Recorder";
import { lossesOf, overFilm, worst } from "../publish/leaving";
import { onYouTube, useWatched } from "../publish/watched";
import { useFrame, usePlaying, useStudio } from "./store";

export const kinds: Record<SceneType, { name: string; icon: typeof Globe2; about: string }> = {
  title: { name: "Title", icon: Type, about: "Big moving words" },
  map: { name: "Map", icon: Globe2, about: "Fly in, pins, routes" },
  dive: { name: "Into the TV", icon: Tv, about: "Zoom into a screen, then your clip" },
  photos: { name: "Photos", icon: Images, about: "A stack of your pictures" },
  framedClip: { name: "Clip", icon: FilePlay, about: "Your video or picture" },
  dataCallout: { name: "Number", icon: ChartLine, about: "Big figure and chart" },
  quote: { name: "Quote", icon: Quote, about: "Words and a portrait" },
  timeline: { name: "Timeline", icon: Clock, about: "Dates in a row" },
  battle: { name: "Battle", icon: Flag, about: "Units on a field, phase by phase" },
  versus: { name: "Versus", icon: Swords, about: "Two sides compared" },
  canvas: { name: "Collage", icon: Shapes, about: "Empty stage" },
  document: { name: "Document", icon: FileText, about: "Read a letter line by line" },
  econ: { name: "Economics", icon: Receipt, about: "Money, graphs and props that share your numbers" },
  tabletop: { name: "Tabletop", icon: Boxes, about: "3D things cut up, stacked and passed on" },
  play: { name: "Acted story", icon: Drama, about: "Characters act it out in a 3D place" },
  question: { name: "Question", icon: CircleHelp, about: "Stop and think, for class" },
  credits: { name: "Credits", icon: Signature, about: "Made by you, with sources" },
};
export const titleOf = (s: Scene) =>
  unstar((s.type === "framedClip" || s.type === "dive" || s.type === "document" ? spoken(s.caption) : s.type === "title" ? s.title : s.type === "quote" ? s.quote : s.type === "canvas" ? "" : s.type === "play" ? s.sign : s.type === "question" ? s.question : s.headline) || s.narrationText || kinds[s.type].name);
const layerName = (l: Layer) => (l.kind === "text" ? l.text : l.kind === "image" ? (l.mediaName ?? "Picture") : l.kind === "mark" ? `${l.shape[0].toUpperCase()}${l.shape.slice(1)}` : l.kind === "host" ? `You, ${poseNames[l.pose].toLowerCase()}` : l.icon);

type Where = { lon?: number; lat?: number; year?: number }; // where and when the story is, as plain numbers so that stills are only redrawn when they change
function Still({ scene, meta, econ, lon, lat, year }: { scene: Scene; meta: Meta; econ?: Econ } & Where) {
  return (
    <EconContext.Provider value={econ}><StyleProvider meta={meta} length={sceneFrames(scene, meta.fps)} story={{ year, place: lon === undefined || lat === undefined ? undefined : [lon, lat] }}>
      <SceneContent scene={scene} previous={null} />
    </StyleProvider></EconContext.Provider>
  );
}
// One frame of a scene, late enough that everything has arrived.
const Drawn = memo(function Drawn({ scene, meta, econ, width, lon, lat, year }: { scene: Scene; meta: Meta; econ?: Econ; width: number } & Where) {
  const props = useMemo(() => ({ scene, meta, econ, lon, lat, year }), [scene, meta, econ, lon, lat, year]);
  const n = sceneFrames(scene, meta.fps);
  return (
    <Thumbnail component={Still} inputProps={props} durationInFrames={n} frameToDisplay={Math.min(n - 1, Math.floor(n * 0.8))} fps={meta.fps} compositionWidth={meta.width} compositionHeight={meta.height}
      style={{ width, height: (width * meta.height) / meta.width, pointerEvents: "none" }} />
  );
});
// A battle is a whole landscape to build: only once somebody can see it.
export function SceneStill(p: { scene: Scene; meta: Meta; econ?: Econ; width: number } & Where) {
  const box = useRef<HTMLSpanElement>(null), [seen, setSeen] = useState(p.scene.type !== "battle" && p.scene.type !== "tabletop" && p.scene.type !== "play");
  useEffect(() => {
    if (seen || !box.current) return;
    const eye = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: "80px" });
    eye.observe(box.current);
    return () => eye.disconnect();
  }, [seen]);
  return seen ? <Small.Provider value><Drawn {...p} /></Small.Provider> : <span ref={box} className="block" style={{ width: p.width, height: Math.round((p.width * p.meta.height) / p.meta.width) }} />;
}

// Who was still watching, over the scenes they were watching.
function Leaving({ curve, bad, px, places }: { curve: ReturnType<typeof overFilm>; bad: ReturnType<typeof worst>; px: number; places: { scene: Scene; from: number }[] }) {
  const top = Math.max(1, ...curve.flatMap((c) => c.points.map((p) => p[1]))), wide = Math.max(...curve.flatMap((c) => c.points.map((p) => p[0]))) * px, y = (v: number) => 50 - (v / top) * 46;
  return (
    <div aria-hidden data-testid="leaving" className="pointer-events-none absolute left-0 top-0.5 z-[5] h-[54px]">
      <svg width={wide} height={54} className="block overflow-visible">{curve.map((c) => { const d = c.points.map(([t, v], i) => `${i ? "L" : "M"}${(t * px).toFixed(1)} ${y(v).toFixed(1)}`).join(""); return <g key={c.scene}><path d={d} fill="none" stroke="#0B1416" strokeOpacity={0.55} strokeWidth={5} /><path d={d} fill="none" stroke="#FF7FC0" strokeWidth={2.4} /></g>; })}</svg>
      {bad.map((l) => { const p = places.find((x) => x.scene.id === l.scene); return p && <span key={l.scene} className="absolute top-1 rounded-full bg-[#FF7FC0] px-1.5 text-[10.5px] font-extrabold tabular-nums leading-4 text-[#2A0618]" style={{ left: p.from * px + 6 }}>−{Math.round(l.lost * 100)}%</span>; })}
    </div>
  );
}

function Playhead({ px }: { px: number }) {
  const { player, sb } = useStudio();
  const frame = useFrame(player);
  const ref = useRef<HTMLDivElement>(null);
  const x = (frame / sb.meta.fps) * px;
  useEffect(() => {
    // Keep it in view while playing.
    const strip = ref.current?.closest<HTMLElement>("[data-strip]");
    if (strip && player.current?.isPlaying() && (x < strip.scrollLeft || x > strip.scrollLeft + strip.clientWidth - 40)) strip.scrollLeft = x - 60;
  }, [x, player]);
  return (
    <div ref={ref} className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-[#FF5A4E]" style={{ left: x }}>
      <div className="absolute -left-[5px] top-0 size-3 rounded-full bg-[#FF5A4E]" />
    </div>
  );
}

function Time() {
  const { player, sb } = useStudio();
  const frame = useFrame(player);
  return <span className="text-[13px] font-semibold tabular-nums text-[var(--ink)]">{clock(frame / sb.meta.fps)} <span className="text-[var(--ink-2)]">/ {clock(totalFrames(sb) / sb.meta.fps)}</span></span>;
}

const tenth = (v: number) => Math.round(v * 10) / 10;
type Drag =
  | { kind: "scene"; id: string; x: number; to: number | null }
  | { kind: "length"; id: string; x: number; seconds: number }
  | { kind: "seek" }
  | { kind: "thing"; id: string; part: "all" | "end"; x: number; start: number; end: number }
  | { kind: "key"; id: string; i: number; x: number; at: number }
  | { kind: "layer"; id: string; part: "all" | "start" | "end"; x: number; start: number; end: number };

// On a phone (`narrow`) the bar holds what is picked, within reach of a thumb,
// and with a panel open only the bar stays (`bare`).
export function Timeline({ narrow = false, bare = false, tallest = false, onTaller, onOpen, onKeys }: { narrow?: boolean; bare?: boolean; tallest?: boolean; onTaller?: () => void; onOpen?: (tab: "script" | "sound") => void; onKeys?: () => void }) {
  const s = useStudio();
  const { sb, scene, layer, player } = s;
  const fps = sb.meta.fps;
  const [zoom, setZoom] = useState(1);
  const [room, setRoom] = useState(900);
  const strip = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const playing = usePlaying(player);
  const [ripple, setRipple] = useState(true); // whether a new length moves everything after it
  const { loop } = s;
  // The graph of the last time this film went to YouTube, when it is known. The
  // whole film says more than its short.
  const watched = useWatched(), asked = onYouTube(sb).filter((x) => watched[x.id]?.stayed.length), out = asked.filter((x) => x.cut === "film").pop() ?? asked.pop(), known = out && watched[out.id], [staying, setStaying] = useState(true);
  const curve = useMemo(() => (out && known ? overFilm(sb, out, known.stayed) : []), [sb, out, known]), bad = useMemo(() => (out && known ? worst(lossesOf(out, known.stayed)) : []), [out, known]);
  useEffect(() => {
    const p = player.current;
    if (!p || !loop) return;
    const round = () => { const f = p.getCurrentFrame(); if (p.isPlaying() && (f >= loop[1] - 1 || f < loop[0] - 2)) p.seekTo(loop[0]); };
    p.addEventListener("frameupdate", round);
    return () => p.removeEventListener("frameupdate", round);
  }, [loop, player]);
  const seconds = totalFrames(sb) / fps;
  const px = Math.max(narrow ? 15 : 8, ((room - 60) / seconds) * zoom);
  const later = useDeferredValue(sb); // thumbnails may lag behind typing
  const stories = useMemo(() => later.scenes.map((_, i) => storyAt(later, i)), [later]);
  const tall = sb.meta.height > sb.meta.width;
  const thumb = (54 * sb.meta.width) / sb.meta.height;

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setRoom(e.contentRect.width));
    if (strip.current) watch.observe(strip.current);
    return () => watch.disconnect();
  }, [bare]);

  const places = sb.scenes.reduce<{ scene: Scene; from: number }[]>((list, x) => {
    const last = list[list.length - 1];
    return [...list, { scene: x, from: last ? last.from + last.scene.durationInSeconds : 0 }];
  }, []);
  const earlier = isEcon(scene) ? sceneBefore(sb, scene.id) : null;
  const mine = places.find((x) => x.scene.id === scene.id)!;
  // The picked scene comes into view.
  const [left, right] = [mine.from * px, (mine.from + scene.durationInSeconds) * px];
  useEffect(() => {
    const el = strip.current;
    if (el && (right < el.scrollLeft + 30 || left > el.scrollLeft + el.clientWidth - 60)) el.scrollLeft = left - 30;
  }, [left, right, bare]);
  const timeAt = (e: RPointer) => (e.clientX - lane.current!.getBoundingClientRect().left) / px;
  const seek = (t: number) => player.current?.seekTo(Math.min(totalFrames(sb) - 1, Math.max(0, Math.round(t * fps))));
  const grab = (e: RPointer, d: Drag) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    lane.current!.setPointerCapture(e.pointerId);
    setDrag(d);
  };

  function grabBar(e: RPointer, l: Layer, part: "all" | "start" | "end", end: number) {
    s.select(scene.id, l.id);
    grab(e, { kind: "layer", id: l.id, part, x: e.clientX, start: l.start, end });
  }

  function move(e: RPointer) {
    if (!drag) return;
    if (drag.kind === "seek") return seek(timeAt(e));
    const by = (e.clientX - drag.x) / px;
    if (drag.kind === "length") {
      const aim = drag.seconds + by, own = sb.scenes.find((x) => x.id === drag.id)!, near = e.altKey ? undefined : [...narrationTimes(own).map((w) => w.to), ...own.markers.map((m) => m.at), ...own.captions.map((c) => c.to)].filter((c) => c >= 1 && Math.abs(c - aim) * px < 7).sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim))[0];
      const v = near === undefined ? tenth(Math.min(120, Math.max(1, aim))) : Math.round(near * 100) / 100;
      return s.update((x) => (ripple ? withScene(x, drag.id, (y) => ({ ...y, durationInSeconds: v })) : roll(x, drag.id, v) ?? x), "length" + drag.id);
    }
    if (drag.kind === "layer") {
      const max = scene.durationInSeconds, long = drag.end - drag.start;
      let { start, end } = drag;
      if (drag.part === "all") {
        start = Math.min(max - 0.3, Math.max(0, start + by));
        end = drag.end >= max ? max : start + long;
      } else if (drag.part === "start") start = Math.min(end - 0.3, Math.max(0, start + by));
      else end = Math.min(max, Math.max(start + 0.3, end + by));
      return s.update((x) => withLayer(x, scene.id, drag.id, { start: tenth(start), end: end >= max - 0.05 ? undefined : tenth(end) }), "bar" + drag.id);
    }
    if (drag.kind === "thing") {
      const max = scene.durationInSeconds, to = Math.min(max - 0.2, Math.max(0, drag.start + by)), end = Math.min(max, Math.max(drag.start + 0.3, drag.end + by));
      return s.update((x) => withObject(x, scene.id, drag.id, (o) => (drag.part === "end" ? { ...o, until: end >= max - 0.05 ? undefined : tenth(end) } : shifted(o, o.at ?? drag.start, snapped(to)))), "bar" + drag.id);
    }
    if (drag.kind === "key") return s.update((x) => withObject(x, scene.id, drag.id, (o) => ({ ...o, keys: o.keys.map((k, n) => (n === drag.i ? { ...k, at: snapped(Math.max(0, drag.at + by)) } : k)) })), "key" + drag.id + drag.i);
    if (drag.to === null && Math.abs(e.clientX - drag.x) < 6) return;
    const t = timeAt(e);
    const to = places.filter((p) => t > p.from + p.scene.durationInSeconds / 2).length;
    setDrag({ ...drag, to });
  }
  function up() {
    if (drag?.kind === "scene") {
      if (drag.to === null) s.select(drag.id);
      else s.reorder(drag.id, drag.to);
    }
    setDrag(null);
  }

  // Bars settle on the playhead and on the words of the narration when they are close.
  const cues = isEcon(scene) && drag ? [sceneAt(sb, player.current?.getCurrentFrame() ?? 0).seconds, ...narrationTimes(scene).map((w) => w.from - EARLY), ...scene.markers.map((m) => m.at), ...scene.captions.map((c) => c.at)] : [];
  function snapped(v: number) { const near = cues.filter((c) => Math.abs(c - v) * px < 7).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; return Math.round((near ?? v) * 100) / 100; }
  // The lanes snap to the cuts, the markers, the playhead and each other.
  function stuck(t: number) { const near = [(player.current?.getCurrentFrame() ?? 0) / fps, ...places.map((p) => p.from), ...laid(sb, "markers").map((m) => m.from), ...laid(sb, "captions").map((c) => c.from)].filter((c) => Math.abs(c - t) > 0.0001 && Math.abs(c - t) * px < 6).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0]; return Math.round((near ?? t) * 100) / 100; }
  const mark = drag?.kind === "scene" && drag.to !== null ? (places[drag.to]?.from ?? seconds) * px : null;
  return (
    <section aria-label="Timeline" className="flex h-full min-h-0 flex-col border-t border-[var(--line)] bg-[var(--paper)] lg:border-t-0">
      <div className={`flex items-center px-3 ${narrow ? "gap-0.5 py-1" : "flex-wrap gap-1 py-1.5"}`}>
        <button type="button" aria-label={playing ? "Pause" : "Play"} title="Play or pause (space)" onClick={() => player.current?.toggle()} className="mr-1 inline-flex size-11 shrink-0 lg:size-9 cursor-pointer items-center justify-center rounded-full bg-[var(--strong)] text-white hover:bg-[var(--strong-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)]">
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
        </button>
        <Time />
        {!narrow && <>
          <button type="button" className={iconButton + " ml-1"} aria-label="One frame back" title="One frame back (←)" onClick={() => { player.current?.pause(); player.current?.seekTo(Math.max(0, player.current.getCurrentFrame() - 1)); }}><StepBack size={15} /></button>
          <button type="button" className={iconButton} aria-label="One frame on" title="One frame on (→)" onClick={() => { player.current?.pause(); player.current?.seekTo(Math.min(totalFrames(sb) - 1, player.current.getCurrentFrame() + 1)); }}><StepForward size={15} /></button>
        </>}
        <button type="button" className={iconButton + (loop ? " !bg-[var(--accent)] !text-[var(--on-accent)]" : "")} aria-pressed={!!loop} aria-label={s.things.length || layer ? "Loop around what is picked" : "Loop this scene"} title="Play this moment round and round (L)" onClick={s.toggleLoop}><Repeat size={16} /></button>
        <span className={narrow ? "flex-1" : "mx-2 h-5 w-px bg-[var(--line)]"} />
        {layer?.kind === "image" && (
          <>
            <button type="button" className={lime + " !px-3"} title="Halftone circle, colour and a springy entrance" onClick={s.pop}><Sparkles size={15} /> Pop it</button>
            {layer.mediaType !== "video" && <button type="button" className={iconButton} aria-label="Cut someone out of this picture" title="Scissors: cut someone out" onClick={() => { player.current?.pause(); s.setSnipping({ url: layer.originalUrl ?? layer.mediaUrl, name: layer.mediaName ?? "Picture", credit: creditOf(layer.originalUrl ?? layer.mediaUrl), layer: layer.id }); }}><SquareScissors size={17} /></button>}
          </>
        )}
        {!(narrow && layer) && <button type="button" className={iconButton} aria-label="Split scene at the playhead" title="Split here (S)" onClick={s.split}><Scissors size={16} /></button>}
        <button type="button" className={iconButton} aria-label={layer ? "Duplicate layer" : s.things.length ? "Duplicate what is picked" : "Duplicate scene"} title="Duplicate (Ctrl+D)" onClick={s.duplicate}><Copy size={16} /></button>
        <button type="button" className={iconButton} aria-label={layer ? "Delete layer" : s.things.length ? "Delete what is picked" : "Delete scene"} title="Delete" onClick={s.remove}><Trash2 size={16} /></button>
        {!narrow && <button type="button" className={iconButton} aria-label="Full screen" title="Full screen" onClick={() => player.current?.requestFullscreen()}><Maximize size={16} /></button>}
        {!narrow && <>
          <button type="button" className={iconButton} aria-label="Put a marker here" title="Put a marker here (M)" onClick={s.mark}><Flag size={16} /></button>
          <button type="button" className={iconButton + (ripple ? "" : " !bg-[var(--accent)] !text-[var(--on-accent)]")} aria-pressed={!ripple} aria-label="Keep later scenes where they are" title={ripple ? "A new length moves everything after it. Press to keep later scenes where they are." : "Only this cut moves. Press to let everything after it follow again."} onClick={() => setRipple(!ripple)}>{ripple ? <Unlink2 size={16} /> : <Link2 size={16} />}</button>
          <button type="button" className={iconButton + (s.guides ? " !bg-[var(--accent)] !text-[var(--on-accent)]" : "")} aria-pressed={s.guides} aria-label="Guides" title="Thirds, and the edges that apps cover" onClick={() => s.setGuides(!s.guides)}><Grid3x3 size={16} /></button>
          <button type="button" className={iconButton} aria-label="Only the picture" title="Only the picture (P)" onClick={() => s.setClean(true)}><Eye size={16} /></button>
          {curve.length > 0 && <button type="button" className={iconButton + (staying ? " !bg-[var(--publish)] !text-white" : "")} aria-pressed={staying} aria-label="Who kept watching" title="Who kept watching, from YouTube" onClick={() => setStaying(!staying)}><TrendingDown size={16} /></button>}
          {onKeys && <button type="button" className={iconButton} aria-label="Shortcuts" title="Shortcuts (?)" onClick={onKeys}><Keyboard size={16} /></button>}
          {onTaller && <button type="button" className={iconButton} aria-pressed={tallest} aria-label={tallest ? "Make the timeline shorter" : "Make the timeline taller"} title={tallest ? "Shorter" : "Taller"} onClick={onTaller}>{tallest ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>}
        </>}
        {!narrow && <label title="Timeline zoom" className="ml-auto flex items-center gap-1.5 text-[var(--ink-2)]">
          <ZoomIn size={15} aria-hidden /><span className="sr-only">Timeline zoom</span>
          <input type="range" min={1} max={6} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-24 cursor-pointer accent-[var(--act-ink)]" />
        </label>}
      </div>
      {!bare && <div ref={strip} data-strip className="min-h-0 flex-1 overflow-auto px-3 pb-2">
        <div ref={lane} className="relative select-none" onDragStart={(e) => e.preventDefault()} style={{ width: seconds * px + 40 }} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)}>
          <div className="relative h-7 cursor-pointer touch-none lg:h-5" onPointerDown={(e) => { grab(e, { kind: "seek" }); seek(timeAt(e)); }}>
            {Array.from({ length: Math.floor(seconds / (px > 26 ? 2 : px > 12 ? 5 : 10)) + 1 }, (_, i) => i * (px > 26 ? 2 : px > 12 ? 5 : 10)).map((t) => (
              <span key={t} className="pointer-events-none absolute top-0 border-l border-[var(--line)] pl-1 text-[11px] tabular-nums text-[var(--ink-2)]" style={{ left: t * px }}>{clock(t)}</span>
            ))}
            {loop && <span aria-hidden className="pointer-events-none absolute bottom-0 h-1 rounded bg-[var(--accent)]" style={{ left: (loop[0] / fps) * px, width: ((loop[1] - loop[0]) / fps) * px }} />}
          </div>
          <Markers px={px} snap={stuck} />
          <div className="relative">{staying && curve.length > 0 && <Leaving curve={curve} bad={bad} px={px} places={places} />}
          <ol aria-label="Scenes" className="relative h-[74px]">
            {places.map(({ scene: x, from }, i) => {
              const { icon: Icon } = kinds[x.type];
              const on = x.id === scene.id;
              const lateScene = later.scenes.find((y) => y.id === x.id) ?? x;
              const w = x.durationInSeconds * px - 4, story = stories[i], where = { lon: story?.place?.[0], lat: story?.place?.[1], year: story?.year };
              return (
                <li key={x.id} className="absolute top-0 h-[74px]" style={{ left: from * px, width: w, opacity: drag?.kind === "scene" && drag.id === x.id && drag.to !== null ? 0.45 : 1 }}>
                  <button
                    type="button" aria-label={`Scene ${i + 1}: ${titleOf(x)}`} aria-current={on} onPointerDown={(e) => grab(e, { kind: "scene", id: x.id, x: e.clientX, to: null })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") s.select(x.id);
                      if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
                        e.preventDefault();
                        e.stopPropagation();
                        s.reorder(x.id, e.key === "ArrowLeft" ? i - 1 : i + 2);
                      }
                    }}
                    className={`relative block size-full cursor-grab touch-pan-x overflow-hidden rounded-lg border-2 bg-[var(--strong)] text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--act)] ${on ? "border-[var(--act)] ring-2 ring-[var(--accent)]" : "border-transparent"}`}
                  >
                    <span className="absolute left-0 top-0 flex h-[54px] overflow-hidden">
                      <SceneStill scene={lateScene} econ={later.econ} meta={later.meta} width={thumb} {...where} />
                      {!tall && w > thumb * 1.9 && <SceneStill scene={lateScene} econ={later.econ} meta={later.meta} width={thumb} {...where} />}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 flex h-[18px] items-center gap-1 bg-[var(--paper)] px-1.5 text-[11px] font-semibold text-[var(--ink)]">
                      <Icon size={11} className="shrink-0 text-[var(--act-ink)]" />
                      <span className="truncate">{titleOf(x)}</span>
                      {x.voiceUrl && <Mic size={10} className="shrink-0 text-[var(--act-ink)]" />}
                      {x.audience === "class" && <GraduationCap size={12} className="ml-auto shrink-0 text-[var(--act-ink)]" aria-label="Class version only" />}
                    </span>
                  </button>
                  <span aria-hidden title="Drag to change the length" onPointerDown={(e) => { s.select(x.id, null, false); grab(e, { kind: "length", id: x.id, x: e.clientX, seconds: x.durationInSeconds }); }}
                    className="absolute -right-4 top-0 z-10 flex h-[56px] w-8 cursor-ew-resize touch-none items-center justify-center lg:-right-1.5 lg:w-3 lg:cursor-ew-resize touch-none items-center justify-center">
                    <span className="h-6 w-1 rounded-full bg-[var(--accent)] shadow-[0_0_0_1px_#2B2119]" />
                  </span>
                </li>
              );
            })}
            {mark !== null && <li aria-hidden className="absolute -top-1 bottom-0 z-10 w-1 rounded bg-[var(--act)]" style={{ left: mark - 4 }} />}
          </ol>
          </div>
          <Strips px={px} snap={stuck} onOpen={onOpen} />
          {isEcon(scene) && scene.objects.length > 0 && (
            <ul aria-label="Things on this scene, in time" className="relative mt-1 space-y-1">
              {scene.objects.map((o) => {
                const from = arrivesAt(scene, earlier, o), had = !!earlier?.objects.some((x) => x.id === o.id), end = Math.min(o.until ?? scene.durationInSeconds, scene.durationInSeconds), on = s.things.includes(o.id), name = thingName(o);
                const take = (e: RPointer, part: "all" | "end") => { s.pickThings(e.shiftKey ? [...s.things, o.id] : [o.id]); grab(e, { kind: "thing", id: o.id, part, x: e.clientX, start: from, end }); };
                return (
                  <li key={o.id} className="relative h-9 lg:h-6">
                    {had && <span aria-hidden className="absolute top-1/2 h-px bg-[var(--ink-3)]" style={{ left: mine.from * px, width: from * px }} />}
                    <div className={`absolute flex h-9 items-center rounded-md border text-[11px] font-semibold lg:h-6 ${on ? "border-[var(--strong)] bg-[var(--accent)] text-[var(--on-accent)]" : "border-[#C9D3E6] bg-[#E9EEF8] text-[#172337]"}`} style={{ left: (mine.from + from) * px, width: Math.max(26, (end - from) * px - 4) }}>
                      <button type="button" aria-label={`${name}, ${had ? "changes" : "comes in"} at ${from.toFixed(1)} seconds`} className="h-full min-w-0 flex-1 cursor-grab touch-none truncate px-2 text-left focus-visible:outline-2 focus-visible:outline-[var(--act)]" onPointerDown={(e) => take(e, "all")}
                        onKeyDown={(e) => { if (e.key === "Enter") s.pickThings([o.id], true); if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); e.stopPropagation(); s.setThing((x) => shifted(x, from, from + (e.key === "ArrowLeft" ? -0.1 : 0.1)), "bar", o.id); } }}>{had ? "↳ " : ""}{name}</button>
                      <span aria-hidden className="h-full w-3.5 shrink-0 cursor-ew-resize touch-none lg:w-2" onPointerDown={(e) => take(e, "end")} />
                    </div>
                    {o.keys.map((k, i) => <button key={i} type="button" aria-label={`${name}: move ${i + 1} at ${k.at.toFixed(1)} seconds`} title="A move. Drag to change when." className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-ew-resize touch-none border border-white bg-[var(--act)]" style={{ left: (mine.from + k.at) * px }} onPointerDown={(e) => { s.pickThings([o.id]); grab(e, { kind: "key", id: o.id, i, x: e.clientX, at: k.at }); }} />)}
                  </li>
                );
              })}
            </ul>
          )}
          <ul aria-label="Layers in this scene" className="relative mt-1 space-y-1">
            {scene.layers.map((l) => {
              const Icon = l.kind === "text" ? Type : l.kind === "image" ? ImageIcon : Shapes;
              const end = Math.min(l.end ?? scene.durationInSeconds, scene.durationInSeconds);
              return (
                <li key={l.id} className="relative h-9 lg:h-6">
                  <div className={`absolute flex h-9 items-center lg:h-6 rounded-md border text-[11px] font-semibold ${l.id === layer?.id ? "border-[var(--strong)] bg-[var(--accent)] text-[var(--on-accent)]" : "border-[var(--line)] bg-[var(--sunk-2)] text-[var(--ink)]"}`}
                    style={{ left: (mine.from + Math.min(l.start, scene.durationInSeconds - 0.2)) * px, width: Math.max(22, (end - l.start) * px - 4) }}>
                    <span aria-hidden className="h-full w-3.5 shrink-0 cursor-ew-resize lg:w-2 touch-none" onPointerDown={(e) => grabBar(e, l, "start", end)} />
                    <button type="button" aria-label={`Layer: ${layerName(l)}`} className="flex h-full min-w-0 flex-1 cursor-grab touch-none items-center gap-1 focus-visible:outline-2 focus-visible:outline-[var(--act)]" onPointerDown={(e) => grabBar(e, l, "all", end)} onKeyDown={(e) => e.key === "Enter" && s.select(scene.id, l.id)}>
                      <Icon size={11} className="shrink-0" /> <span className="truncate">{layerName(l)}</span>
                    </button>
                    <span aria-hidden className="h-full w-3.5 shrink-0 cursor-ew-resize lg:w-2 touch-none" onPointerDown={(e) => grabBar(e, l, "end", end)} />
                  </div>
                </li>
              );
            })}
          </ul>
          <Playhead px={px} />
        </div>
      </div>}
    </section>
  );
}
