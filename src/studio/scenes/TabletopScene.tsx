// Things on a table, and the words that go with them. The picture is made by
// table/world.js; the headline, the numbers and the names are laid over it.
import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AbsoluteFill, useCurrentFrame, useCurrentScale, useDelayRender, useRemotionEnvironment, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { camAt, seen, stageAt, type Cam, type Stage } from "../table/acts";
import { headFor, lookOfTable, subLines, tagsFor } from "../table/labels";
import { looks } from "../table/looks";
import { brighten, type Own } from "../table/own";
import { playable } from "../media";
import { standing } from "../table/standing";
import type { LookId } from "../table/schema";
import { unstar } from "../text";
import { useWorld as useMap } from "../geo";
import { ME } from "../host";
import { charted, detailOf } from "../table/chart";
import { musterOf } from "../table/history";
import { Me } from "./Me";
import { displayType, Dressed, fitLine, label, MovingType, progress, useStyle } from "./shared";

type World = { wake: () => Promise<void>; lost: () => boolean; photos: Map<string, HTMLCanvasElement>; readyPhoto: (img: ImageBitmap, how: typeof brighten) => HTMLCanvasElement; draw: (to: CanvasRenderingContext2D, stage: Stage, cam: Cam, look: LookId, how: { W: number; H: number; px: number; samples: number; seconds: number; clear?: boolean }) => void };
let world: World | null = null, waking: Promise<void> | null = null;
export const table = { works: true, size: 1 }; // size: how large the file being made is, next to the film
export const wakeTable = () => (waking ??= import("../table/world.js").then(async (m) => { await (m as unknown as World).wake(); world = m as unknown as World; }).catch((e) => { console.error("No 3D here: the table stays empty.", e); if ((e as Error).name === "ChunkLoadError") waking = null; /* the file did not arrive: another scene may ask again */ else table.works = false; }));
export const tableWorld = () => (world && !world.lost() ? world : null);
export function useWorld(): boolean {
  const { delayRender, continueRender } = useDelayRender(), [, again] = useState(0), ready = !!world || !table.works;
  useLayoutEffect(() => {
    if (ready) return;
    const handle = delayRender("Setting the table"); let live = true;
    void wakeTable().then(() => live && again((n) => n + 1));
    return () => { live = false; continueRender(handle); };
  }, [ready, delayRender, continueRender]);
  return !!world;
}

// The photos on things of the author's own. A picture that has gone missing
// leaves the thing in one plain colour, which is better than leaving it out.
const coming = new Map<string, Promise<void>>();
function bringPhoto(o: Own): Promise<void> | null {
  const key = o.mediaUrl, src = playable(o.mediaUrl);
  if (!src || !world || world.photos.has(key)) return null;
  let p = coming.get(key);
  if (!p) coming.set(key, (p = (async () => {
    try { const img = await createImageBitmap(await (await fetch(src)).blob()); world!.photos.set(key, world!.readyPhoto(img, brighten)); img.close(); } catch (e) { console.error("This picture did not open", e); }
  })()));
  return p;
}
function usePhotos(own: Own[], up: boolean): number {
  const { delayRender, continueRender } = useDelayRender(), [, again] = useState(0), all = own.map((o) => o.mediaUrl).join("|");
  useLayoutEffect(() => {
    if (!up || !own.length) return;
    const jobs = own.map(bringPhoto).filter((p) => p !== null);
    if (!jobs.length) return;
    const handle = delayRender("Painting"); let live = true, held = true; const go = () => { if (held) continueRender(handle); held = false; };
    void Promise.all(jobs).then(() => { if (live) again((n) => n + 1); go(); });
    return () => { live = false; go(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `all` says what is in `own`
  }, [all, up, delayRender, continueRender]);
  return own.filter((o) => world?.photos.has(o.mediaUrl)).length;
}

// The small pictures on the timeline are drawn one at a time, with a breath in
// between, so that a film full of them never holds up the page.
export const Small = createContext(false);
const line = new Map<object, () => void>(); let walking = false;
const walk = () => { const next = line.entries().next(); if (next.done) { walking = false; return; } line.delete(next.value[0]); next.value[1](); setTimeout(walk, 24); };
const queue = (who: object, job: () => void) => { line.delete(who); line.set(who, job); if (!walking) { walking = true; setTimeout(walk, 24); } };

const same = (was: unknown[], ...now: unknown[]) => now.every((v, i) => v === was[i]);
const FINE = 16, pace = { at: 0, seconds: 0, samples: 6, slow: 0, fine: 1, scene: null as unknown };
type How = { W: number; H: number; px: number; samples: number };
// `paint` draws what is not on a table: an acted scene brings its own.
export function Picture3({ scene, seconds, look, painted = 0, paint }: { scene: SceneOf<"tabletop"> | SceneOf<"play">; seconds: number; look: LookId; painted?: number; paint?: (to: CanvasRenderingContext2D, how: How) => void }) {
  const { width: W, height: H } = useVideoConfig(), canvas = useRef<HTMLCanvasElement>(null), drawn = useRef<unknown[]>([]), scale = useCurrentScale({ dontThrowIfOutsideOfRemotion: true }), { isRendering } = useRemotionEnvironment(), small = useContext(Small);
  useLayoutEffect(() => {
    const to = canvas.current?.getContext("2d");
    if (!to || !world || world.lost()) return;
    const draw = (px: number, samples: number) => {
      const now = [scene, seconds, look, W, H, px, samples, painted];
      if (now.every((v, i) => v === drawn.current[i])) return;
      drawn.current = now;
      if (paint) return paint(to, { W, H, px, samples });
      if (scene.type === "tabletop") world!.draw(to, stageAt(scene, seconds, W / H), camAt(scene, seconds, W / H), look, { W, H, px, samples, seconds });
    };
    if (isRendering) return draw(table.size, table.size < 0.4 ? 5 : table.size < 1 ? 8 : FINE); // a small picture hides its edges, and "faster" is chosen to be faster
    if (small) { // drawn a little larger than it is shown
      const who = to.canvas; queue(who, () => { if (who.isConnected) draw(Math.min(1, scale * 1.7), 5); });
      return () => void line.delete(who);
    }
    // No finer than the screen can show, and quicker while it plays. As soon
    // as it stands still it is drawn exactly as it will be in the finished film.
    const px = Math.min(1, Math.max(0.1, Math.round(scale * Math.min(2, devicePixelRatio || 1) * 20) / 20)), now = performance.now(), gap = now - pace.at, moves = gap < 1500 && (scene !== pace.scene || (seconds > pace.seconds && seconds - pace.seconds < 1));
    if (moves) {
      pace.slow = Math.max(0, pace.slow + (gap > 60 ? 1 : -0.2));
      if (pace.slow > 4) { if (pace.samples > 2) pace.samples -= 2; else if (pace.fine > 0.4) pace.fine *= 0.75; pace.slow = 0; }
    }
    Object.assign(pace, { at: now, seconds, scene });
    if (!moves && same(drawn.current, scene, seconds, look)) return draw(px, FINE); // only its size changed
    draw(moves ? Math.max(0.1, px * pace.fine) : px, moves ? pace.samples : 4);
    const rest = setTimeout(() => draw(px, FINE), 320);
    return () => clearTimeout(rest);
  });
  return <canvas ref={canvas} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />;
}

// What a label is written on, in each look.
export function card(look: LookId, strong: boolean, k: number, i: number): CSSProperties {
  const l = looks[look], base: CSSProperties = { backgroundColor: strong ? l.accent : l.card, color: strong ? l.onAccent : l.cardInk };
  if (look === "comic") return { ...base, border: `${4 * k}px solid #111111`, boxShadow: `${6 * k}px ${6 * k}px 0 #111111` };
  if (look === "banknote") return { ...base, border: `${2.5 * k}px solid ${strong ? l.accent : l.ink}`, boxShadow: `0 0 0 ${3.5 * k}px ${strong ? l.accent : l.card}` };
  if (look === "collage") return { ...(strong ? base : i % 2 ? { backgroundColor: l.ink, color: l.onInk } : base), clipPath: label };
  if (look === "studio") return { ...base, borderRadius: 10 * k, border: strong ? undefined : `${1.5 * k}px solid #3A4A66` };
  return { ...base, borderRadius: (look === "clay" ? 20 : 13) * k, boxShadow: `0 ${6 * k}px ${14 * k}px rgba(20,40,40,0.22)` };
}

function Words({ scene, look }: { scene: SceneOf<"tabletop">; look: LookId }) {
  const { f } = useStyle(), { width: W, height: H, fps } = useVideoConfig(), frame = useCurrentFrame(), k = Math.min(W, H) / 1080, l = looks[look], head = useMemo(() => headFor(scene, f, W, H), [scene, f, W, H]);
  const words = unstar(scene.headline).split(/\s+/).filter(Boolean), lines = head.lines.map((x) => x.map((i) => words[i]).join(" ")), when = 0.55 * fps, u = progress(frame, when, when + 12), n = scene.number.trim();
  return (
    <>
      {lines.length > 0 && (look === "comic" || look === "collage" ? (
        <div style={{ position: "absolute", left: head.x, top: head.y }}>
          {lines.map((x, i) => {
            const open = progress(frame, 3 + i * 5, 15 + i * 5), dark = look === "collage" && i % 2 === 1, torn = look === "collage";
            return open > 0 && <div key={i} style={{ ...displayType(f, head.size), whiteSpace: "nowrap", width: "fit-content", padding: `${head.size * 0.03}px ${head.size * 0.24}px`, marginTop: i ? -head.size * 0.03 : 0, backgroundColor: dark ? l.ink : l.card, color: dark ? l.accent : l.ink, clipPath: torn ? label : undefined, border: torn ? undefined : `${5 * k}px solid #111111`, boxShadow: torn ? undefined : `${7 * k}px ${7 * k}px 0 #111111`, position: "relative", transformOrigin: "0% 50%", transform: `translateX(${(1 - open) * -60 * k}px) rotate(${torn ? (i % 2 ? 0.9 : -0.8) : 0}deg) scale(${0.7 + 0.3 * open})`, opacity: Math.min(1, open * 2) }}>{x}</div>;
          })}
        </div>
      ) : (
        <div style={{ position: "absolute", left: head.x, top: head.y }}><MovingType text={scene.headline} w={head.w} h={head.h} max={head.max} start={3} color={l.ink} /></div>
      ))}
      {head.number && u > 0 && <div style={{ position: "absolute", left: head.number.x, top: head.number.y, ...displayType(f, Math.min(head.number.max, head.number.h / 1.2, fitLine(n, f, head.number.w - 50 * k, head.number.max))), whiteSpace: "nowrap", ...(look === "collage" ? { backgroundColor: l.ink, clipPath: label, padding: `0 ${22 * k}px` } : {}), color: look === "comic" || look === "banknote" ? l.accent : look === "toys" || look === "clay" ? l.ink : l.accent, transformOrigin: "0% 60%", transform: `scale(${0.4 + 0.6 * u + 0.14 * Math.sin(u * Math.PI)})`, opacity: Math.min(1, u * 3), textShadow: look === "comic" ? `${3 * k}px ${3 * k}px 0 #111111, ${-2 * k}px ${-2 * k}px 0 #111111, ${3 * k}px ${-2 * k}px 0 #111111, ${-2 * k}px ${3 * k}px 0 #111111` : undefined }}>{n}</div>}
    </>
  );
}

export function TabletopScene({ scene: alone }: { scene: SceneOf<"tabletop"> }) {
  const up = useWorld(), painted = usePhotos(alone.own, up), { f, told } = useStyle(), { width: W, height: H, fps } = useVideoConfig(), detail = alone.act === "voyage" ? detailOf(alone) : null, map = useMap(detail), stood = standing(alone, told.host), scene = detail && map ? charted(stood, map.land, [...map.countries.values()], detail, W / H) : stood, frame = useCurrentFrame(), look = lookOfTable(scene, told), l = looks[look], k = Math.min(W, H) / 1080;
  // What is pushed about by hand moves in steps, as it does on film.
  const seconds = l.steps ? Math.floor((frame / fps) * l.steps + 1e-6) / l.steps : frame / fps;
  const stage = stageAt(scene, seconds, W / H), cam = camAt(scene, seconds, W / H), tags = tagsFor(scene, f, W, H, l.edge), dress = useMemo(() => ({ ink: l.ink, accent: l.accent, onAccent: l.onAccent, card: l.card, onCard: l.cardInk }), [l]);
  const me = stage.me, meTall = me ? (me.tall * H * ME.h) / ME.tall : 0;
  const each = scene.act === "clash" ? musterOf(scene, W / H).each : 0;
  const foot = [each > 1 && `Each ${scene.ground === "sea" ? "ship" : "figure"} here stands for about ${each.toLocaleString("en-US")}`, scene.invented && "Illustrative example", scene.source.trim() && `Source: ${scene.source.trim()}`].filter(Boolean).join(" · ");
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${l.back[0]}, ${l.floor ?? l.back[1]})`, overflow: "hidden" }}>
      {up && <Picture3 scene={scene} seconds={seconds} look={look} painted={painted} />}
      {me && scene.host && <Me host={scene.host} acting={me.acting} height={meTall} flip={me.flip} print={look === "banknote" ? [l.ink, l.card] : undefined} edge={look === "collage" ? "#FFFAF0" : look === "banknote" ? l.card : null} inked={look === "comic" ? "#111111" : undefined} style={{ position: "absolute", left: me.x * W - (meTall * ME.w) / ME.h / 2, top: me.foot * H - (meTall * ME.foot) / ME.h }} />}
      {scene.act === "voyage" && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
          {stage.labels.map((x) => {
            // A name that had to make room keeps a line to its pin.
            const tag = tags.get(x.key); if (!tag || x.show < 0.9) return null;
            const [px, py] = seen(cam, [x.at[0], x.at[1] - 0.17, x.at[2]]).map((v, i) => v * [W, H, 1][i]), [ax, ay] = seen(cam, x.at).map((v, i) => v * [W, H, 1][i]), cx = ax + tag.dx, cy = ay + tag.dy, ex = Math.min(cx + tag.w / 2, Math.max(cx - tag.w / 2, px)), ey = Math.min(cy + tag.h / 2, Math.max(cy - tag.h / 2, py));
            return Math.hypot(ex - px, ey - py) < 16 * k ? null : <path key={x.key} d={`M${px},${py} L${ex},${ey}`} stroke={look === "studio" ? "#F2F5FA" : "#1B2A2C"} strokeWidth={4 * k} strokeLinecap="round" fill="none" />;
          })}
        </svg>
      )}
      <Dressed colors={dress}>
        {stage.labels.map((x, i) => {
          const tag = tags.get(x.key); if (!tag) return null;
          const [px, py] = seen(cam, x.at), lines = subLines(x.sub, tag, f, k);
          return (
            <div key={x.key} style={{ position: "absolute", left: px * W + tag.dx - tag.w / 2, top: py * H + tag.dy - tag.h / 2, width: tag.w, height: tag.h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxSizing: "border-box", transform: `scale(${Math.max(0, x.show)}) rotate(${look === "collage" ? (i % 2 ? 1.6 : -1.4) : 0}deg)`, ...card(look, tag.strong, k, i) }}>
              {x.text && <div style={{ ...displayType(f, tag.big), lineHeight: 1.1, whiteSpace: "nowrap" }}>{x.text}</div>}
              {lines.map((q, n) => <div key={n} style={{ fontFamily: f.text, fontWeight: 600, fontSize: tag.small, lineHeight: 1.22, whiteSpace: "nowrap" }}>{q}</div>)}
            </div>
          );
        })}
        <Words scene={scene} look={look} />
        {foot && <div style={{ position: "absolute", right: (l.edge + (look === "banknote" ? 50 : 22)) * k, bottom: (l.edge - 2) * k, maxWidth: W * 0.8, fontFamily: f.text, fontWeight: 500, fontSize: fitFoot(foot, W, k), whiteSpace: "nowrap", color: look === "collage" ? l.onInk : l.ink, opacity: 0.86 }}>{foot}</div>}
      </Dressed>
    </AbsoluteFill>
  );
}
const fitFoot = (text: string, W: number, k: number) => Math.min(23 * k, (W * 0.8) / Math.max(1, text.length * 0.56));
