// Land that somebody holds, drawn the way old atlases tint it: a wash of
// colour, deeper along the border. When it grows, the colour runs out over the
// new land like ink; when it shrinks, the lost land fades.
import { useId, useMemo } from "react";
import type { GeoPath, GeoProjection } from "d3-geo";
import { inked, ringOf } from "../land";
import { holdings, type Hold } from "../holders";
import { bandIn, heartOf, heartsFrom, landIds, within, type Lands, type LonLat, type Shape } from "../lands";
import { prepareLand, prepareLines, thinLand, thinLines, type View } from "../lod";
import type { Area, MapScene } from "../schema";
import { areaAt, routeAt, routeSpan } from "../clock";
import { mix, WASH } from "../palette";
import { smooth } from "./shared";

type P = [number, number];
type Stage = { shape: Shape | null; hearts: LonLat[]; from?: LonLat; at: number; span: number; grows: boolean }; // in seconds
export type Domain = { area: Area; i: number; color: string; stages: Stage[] };
export type Territory = Domain & { on: number; now: number; go: number; since: number };

// By hand: the ring is its own border, and the coast trims it.
function drawn(points: P[]): Shape | null {
  if (points.length < 3) return null;
  const ring = ringOf(inked(points)), fill = prepareLand({ type: "MultiPolygon", coordinates: [ring.coordinates] });
  return { fill, edge: prepareLines({ type: "MultiLineString", coordinates: ring.coordinates }), shore: [], hearts: [heartOf([ring.coordinates])], points: [] };
}

// Won by an army: the colour runs from where it struck.
function arrival(scene: MapScene, lands: Lands, h: Hold, before: number[]): LonLat | undefined {
  if (!h.grows) return undefined;
  const had = new Set(before), won = h.ids.filter((i) => !had.has(i));
  return scene.routes.findLast((r, i) => { const end = routeAt(scene, i) + routeSpan(scene, i); return h.at > end - 1.2 && h.at < end + 2.5 && won.some((x) => { const l = lands.all[x], [a, b] = r.to; return a >= l.box[0] - 0.4 && a <= l.box[2] + 0.4 && b >= l.box[1] - 0.4 && b <= l.box[3] + 0.4 && l.shape.some((p) => within(r.to, p[0])); }); })?.to;
}
// What each territory is made of, through the whole scene.
export function useDomains(scene: MapScene, lands: Lands | null, colors: string[]): Domain[] {
  return useMemo(() => {
    const list = lands ? holdings(scene, lands) : [];
    return scene.areas.map((area, i): Domain => {
      const holds = list[i] ?? [], hand = drawn(area.points), color = area.color ?? colors[i % colors.length];
      if (!holds.length) return { area, i, color, stages: [{ shape: hand, hearts: hand?.hearts ?? [], at: areaAt(scene, i), span: 1.1, grows: true }] };
      const home = area.lands.length ? landIds(lands!, [area.lands[0]]) : holds.find((h) => h.ids.length)?.ids ?? [], heart = home.length ? lands!.shapeOf(home).hearts[0] : null;
      return { area, i, color, stages: holds.map((h, k) => { const shape = h.ids.length ? lands!.shapeOf(h.ids) : k ? null : hand; return { shape, hearts: shape ? heartsFrom(shape, heart) : [], from: arrival(scene, lands!, h, k ? holds[k - 1].ids : []), at: h.at, span: h.span, grows: h.grows }; }) };
    });
  }, [scene, lands, colors]);
}
// And at a moment.
export function territoryAt(x: Domain, t: number): Territory {
  const { stages, area } = x, gone = area.until === undefined ? 0 : smooth(Math.min(1, Math.max(0, (t - area.until) / 0.67)));
  let now = -1, since = -1;
  stages.forEach((s, k) => { if (t > s.at) { now = k; if (s.grows) since = s.at; } });
  return { ...x, on: now < 0 ? 0 : 1 - gone, now, since, go: now < 0 ? 0 : smooth(Math.min(1, (t - stages[now].at) / stages[now].span)) };
}

// The edge of spreading ink: a circle that will not stay round.
function blot([x, y]: P, r: number, seed: number): string {
  const at = (k: number) => { const a = (k / 72) * Math.PI * 2, n = Math.sin(a * 3 + seed) * 0.09 + Math.sin(a * 7 + seed * 2.3) * 0.05 + Math.sin(a * 13 + seed * 5.1) * 0.03; return `${(x + Math.cos(a) * r * (1 + n)).toFixed(1)} ${(y + Math.sin(a) * r * (1 + n)).toFixed(1)}`; };
  return "M" + Array.from({ length: 72 }, (_, k) => at(k)).join("L") + "Z";
}

export type Draw = { path: GeoPath; proj: GeoProjection; view: View; land: string; dark: string; coast: string; width: number; height: number; toScreen: (p: LonLat) => P | null };
function Holding({ shape, color, style, d, id, trim }: { shape: Shape; color: string; style: Area["style"]; d: Draw; id: string; trim: boolean }) {
  const fill = d.path(thinLand(shape.fill, d.view)) ?? "", edge = d.path(thinLines(shape.edge, d.view)) ?? "", shore = shape.shore.length ? (d.path(thinLines(shape.shore, d.view)) ?? "") : "";
  if (!fill) return null;
  const wash = mix(d.land, color, { held: WASH, vassal: 0.34, uncertain: 0.3, occupied: 0.16, claimed: 0.16, disputed: 0.16 }[style]), thin = style === "claimed" || style === "vassal";
  const lines = style === "occupied" || style === "disputed" ? Array.from({ length: Math.ceil((d.width + d.height) / 26) }, (_, k) => `M${k * 26} 0L${k * 26 - d.height} ${d.height}` + (style === "disputed" ? `M${k * 26 - d.height} 0L${k * 26} ${d.height}` : "")).join("") : "";
  return (
    <g clipPath={trim ? `url(#${d.coast})` : undefined}>
      <defs><clipPath id={id}><path d={fill} /></clipPath></defs>
      {/* Two maps never agree on a coast: the colour runs on to the water. */}
      {shore && <path d={shore} fill="none" stroke={wash} strokeWidth={24} strokeLinejoin="round" />}
      <path d={fill} fill={wash} stroke={wash} strokeWidth={3} strokeLinejoin="round" />
      <g clipPath={`url(#${id})`}>
        {lines && <path d={lines} stroke={color} strokeWidth={style === "disputed" ? 5 : 10} fill="none" />}
        <path d={edge} fill="none" stroke={color} strokeOpacity={0.3} strokeWidth={46} strokeLinejoin="round" />
        {style !== "uncertain" && <path d={edge} fill="none" stroke={color} strokeOpacity={0.6} strokeWidth={20} strokeLinejoin="round" />}
      </g>
      <path d={edge} fill="none" stroke={thin || style === "uncertain" ? color : d.dark} strokeWidth={style === "uncertain" ? 9 : thin ? 6 : 4.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={style === "uncertain" ? "1 20" : thin ? "16 14" : undefined} />
    </g>
  );
}

// The newest gain lies on top: it is what everybody is looking at.
export function TerritoryLand({ list, d, newest, seconds, oldBorder }: { list: Territory[]; d: Draw; newest: boolean; seconds: number; oldBorder: boolean }) {
  const id = "land" + useId().replace(/\W/g, "");
  return (newest ? [...list].sort((a, b) => a.since - b.since) : list).map((x) => {
    if (x.on <= 0 || x.now < 0) return null;
    const stage = x.stages[x.now], old = x.now ? x.stages[x.now - 1].shape : null, key = `${id}${x.i}`, trim = !x.area.overSea;
    // Where the ink runs from: the heart of what was held.
    const from = stage.shape && ((stage.from && d.toScreen(stage.from)) ?? d.toScreen((old ? x.stages[x.now - 1] : stage).hearts[0]) ?? [d.width / 2, d.height / 2] as P);
    const spreading = stage.grows && x.go < 1 && from && stage.shape;
    let reach = 0;
    if (spreading) {
      const b = d.path.bounds(thinLand(stage.shape!.fill, d.view)), near = [Math.max(-60, b[0][0]), Math.max(-60, b[0][1]), Math.min(d.width + 60, b[1][0]), Math.min(d.height + 60, b[1][1])];
      reach = Math.max(...[0, 2].flatMap((a) => [1, 3].map((c) => Math.hypot(near[a] - from![0], near[c] - from![1])))) * 1.2;
    }
    const smaller = old && !stage.grows, ago = seconds - stage.at - stage.span, was = oldBorder && old && ago < 2.6 ? (d.path(thinLines(old.edge, d.view)) ?? "") : "";
    return (
      <g key={x.i} opacity={x.on}>
        {old && x.go < 1 && <g opacity={smaller ? 1 - x.go : 1}><Holding shape={old} color={x.color} style={x.area.style} d={d} id={key + "o"} trim={trim} /></g>}
        {stage.shape && (
          <>
            {spreading && <defs><clipPath id={key + "b"}><path d={blot(from!, Math.max(1, reach * x.go), x.i * 3 + x.now)} /></clipPath></defs>}
            <g clipPath={spreading ? `url(#${key}b)` : undefined}><Holding shape={stage.shape} color={x.color} style={x.area.style} d={d} id={key + "n"} trim={trim} /></g>
          </>
        )}
        {/* What it was, for a moment longer, so that the change can be seen. */}
        {was && <path d={was} fill="none" stroke={d.dark} strokeWidth={5} strokeDasharray="4 13" strokeLinecap="round" opacity={Math.min(1, 2.6 - ago) * 0.85} />}
      </g>
    );
  });
}

// Where its name goes, and how much room it has there, gliding as it changes.
export type Spot = { mid: P; room: P };
export function spotOf(s: Stage | undefined, d: Pick<Draw, "view" | "toScreen">, seen: (p: P) => boolean): Spot | null {
  if (!s?.shape) return null;
  const spots = s.hearts.map(d.toScreen).filter((p): p is P => !!p), mid = spots.find(seen) ?? spots[0];
  if (!mid) return null;
  const rings = thinLand(s.shape.fill, d.view).coordinates.map((p) => p[0].map((q) => d.toScreen(q as LonLat)).filter((q): q is P => !!q));
  const room = rings.map((r) => bandIn(r, mid[1], 56)).filter((r): r is P => !!r && r[0] <= mid[0] + 1 && r[1] >= mid[0] - 1)[0];
  return { mid, room: room ?? ([mid[0], mid[0]] as P) };
}
export function nameSpot(x: Territory, d: Pick<Draw, "view" | "toScreen">, seen: (p: P) => boolean): Spot | null {
  const b = spotOf(x.stages[x.now], d, seen), a = x.now > 0 && x.go < 1 ? spotOf(x.stages[x.now - 1], d, seen) : null;
  if (!a || !b) return b ?? a;
  const between = (p: P, q: P): P => [p[0] + (q[0] - p[0]) * x.go, p[1] + (q[1] - p[1]) * x.go];
  return { mid: between(a.mid, b.mid), room: between(a.room, b.room) };
}
// How plainly its name is seen: it comes with the first land and goes with the last.
export const nameShown = (x: Territory) => x.on * (!x.stages[x.now]?.shape ? (x.now > 0 ? Math.max(0, 1 - x.go * 3) : 0) : x.now > 0 && x.stages[x.now - 1].shape ? 1 : Math.min(1, Math.max(0, (x.go - 0.25) / 0.45)));
