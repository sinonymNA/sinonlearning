// Land that somebody holds, drawn the way old atlases tint it: a wash of
// colour, deeper along the border. When it grows, the colour runs out over the
// new land like ink; when it shrinks, the lost land fades.
import { useId, useMemo } from "react";
import type { GeoPath, GeoProjection } from "d3-geo";
import { inked, ringOf } from "../land";
import { bandIn, heartOf, held, type Lands, type LonLat, type Shape } from "../lands";
import { prepareLand, prepareLines, thinLand, thinLines, type View } from "../lod";
import type { Area, MapScene } from "../schema";
import { areaAt, stepSpan, stepTimes } from "../sound";
import { progress, smooth } from "./shared";

type P = [number, number];
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const blend = (a: string, b: string, t: number) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");

type Stage = { shape: Shape | null; from: number; span: number; grows: boolean };
export type Territory = { area: Area; i: number; color: string; stages: Stage[]; on: number; now: number; go: number };

// By hand: the ring is its own border, and the coast trims it.
function drawn(points: P[]): Shape | null {
  if (points.length < 3) return null;
  const ring = ringOf(inked(points)), fill = prepareLand({ type: "MultiPolygon", coordinates: [ring.coordinates] });
  return { fill, edge: prepareLines({ type: "MultiLineString", coordinates: ring.coordinates }), shore: [], hearts: [heartOf([ring.coordinates])], points: [] };
}

export function useTerritories(scene: MapScene, lands: Lands | null, frame: number, fps: number, colors: string[]): Territory[] {
  const shapes = useMemo(() => scene.areas.map((a) => {
    const sets = lands && (a.lands.length || a.steps.length) ? held(lands, a) : [], hand = drawn(a.points);
    return sets.length ? sets.map((ids, k) => ({ shape: ids.length ? lands!.shapeOf(ids) : k ? null : hand, grows: !k || ids.some((x) => !sets[k - 1].includes(x)) })) : [{ shape: hand, grows: true }];
  }), [scene.areas, lands]);
  return scene.areas.map((area, i) => {
    const times = [areaAt(scene, i), ...stepTimes(scene, i)], gone = area.until === undefined ? 0 : progress(frame, area.until * fps, area.until * fps + 20);
    const stages = shapes[i].map((s, k): Stage => ({ ...s, from: times[k] * fps, span: (k ? stepSpan(times.slice(1), k - 1) : 1.1) * fps }));
    let now = -1;
    stages.forEach((s, k) => { if (frame > s.from) now = k; });
    return { area, i, color: area.color ?? colors[i % colors.length], stages, on: now < 0 ? 0 : 1 - gone, now, go: now < 0 ? 0 : progress(frame, stages[now].from, stages[now].from + stages[now].span, smooth) };
  });
}

// The edge of spreading ink: a circle that will not stay round.
function blot([x, y]: P, r: number, seed: number): string {
  const at = (k: number) => { const a = (k / 72) * Math.PI * 2, n = Math.sin(a * 3 + seed) * 0.09 + Math.sin(a * 7 + seed * 2.3) * 0.05 + Math.sin(a * 13 + seed * 5.1) * 0.03; return `${(x + Math.cos(a) * r * (1 + n)).toFixed(1)} ${(y + Math.sin(a) * r * (1 + n)).toFixed(1)}`; };
  return "M" + Array.from({ length: 72 }, (_, k) => at(k)).join("L") + "Z";
}

type Draw = { path: GeoPath; proj: GeoProjection; view: View; land: string; dark: string; coast: string; width: number; height: number; toScreen: (p: LonLat) => P | null };
function Holding({ shape, color, style, d, id, trim }: { shape: Shape; color: string; style: Area["style"]; d: Draw; id: string; trim: boolean }) {
  const fill = d.path(thinLand(shape.fill, d.view)) ?? "", edge = d.path(thinLines(shape.edge, d.view)) ?? "", shore = shape.shore.length ? (d.path(thinLines(shape.shore, d.view)) ?? "") : "";
  if (!fill) return null;
  const wash = blend(d.land, color, style === "held" ? 0.66 : 0.16);
  const lines = style === "occupied" ? Array.from({ length: Math.ceil((d.width + d.height) / 26) }, (_, k) => `M${k * 26} 0L${k * 26 - d.height} ${d.height}`).join("") : "";
  return (
    <g clipPath={trim ? `url(#${d.coast})` : undefined}>
      <defs><clipPath id={id}><path d={fill} /></clipPath></defs>
      {/* Two maps never agree on a coast: the colour runs on to the water. */}
      {shore && <path d={shore} fill="none" stroke={wash} strokeWidth={24} strokeLinejoin="round" />}
      <path d={fill} fill={wash} stroke={wash} strokeWidth={3} strokeLinejoin="round" />
      <g clipPath={`url(#${id})`}>
        {lines && <path d={lines} stroke={color} strokeWidth={10} fill="none" />}
        <path d={edge} fill="none" stroke={color} strokeOpacity={0.3} strokeWidth={46} strokeLinejoin="round" />
        <path d={edge} fill="none" stroke={color} strokeOpacity={0.6} strokeWidth={20} strokeLinejoin="round" />
      </g>
      <path d={edge} fill="none" stroke={style === "claimed" ? color : d.dark} strokeWidth={style === "claimed" ? 6 : 4.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={style === "claimed" ? "16 14" : undefined} />
    </g>
  );
}

export function TerritoryLand({ list, d }: { list: Territory[]; d: Draw }) {
  const id = "land" + useId().replace(/\W/g, "");
  return list.map((x) => {
    if (x.on <= 0 || x.now < 0) return null;
    const stage = x.stages[x.now], old = x.now ? x.stages[x.now - 1].shape : null, key = `${id}${x.i}`, trim = !x.area.overSea;
    // Where the ink runs from: the heart of what was held.
    const from = stage.shape && (d.toScreen((old ?? stage.shape).hearts[0]) ?? [d.width / 2, d.height / 2] as P);
    const spreading = stage.grows && x.go < 1 && from && stage.shape;
    let reach = 0;
    if (spreading) {
      const b = d.path.bounds(thinLand(stage.shape!.fill, d.view)), near = [Math.max(-60, b[0][0]), Math.max(-60, b[0][1]), Math.min(d.width + 60, b[1][0]), Math.min(d.height + 60, b[1][1])];
      reach = Math.max(...[0, 2].flatMap((a) => [1, 3].map((c) => Math.hypot(near[a] - from![0], near[c] - from![1])))) * 1.2;
    }
    const smaller = old && !stage.grows;
    return (
      <g key={x.i} opacity={x.on}>
        {old && x.go < 1 && <g opacity={smaller ? 1 - x.go : 1}><Holding shape={old} color={x.color} style={x.area.style} d={d} id={key + "o"} trim={trim} /></g>}
        {stage.shape && (
          <>
            {spreading && <defs><clipPath id={key + "b"}><path d={blot(from!, Math.max(1, reach * x.go), x.i * 3 + x.now)} /></clipPath></defs>}
            <g clipPath={spreading ? `url(#${key}b)` : undefined}><Holding shape={stage.shape} color={x.color} style={x.area.style} d={d} id={key + "n"} trim={trim} /></g>
          </>
        )}
      </g>
    );
  });
}

// Where its name goes, and how much room it has there, gliding as it changes.
export function nameSpot(x: Territory, d: Pick<Draw, "view" | "toScreen">, seen: (p: P) => boolean): { mid: P; room: P } | null {
  const spot = (s: Shape | null | undefined) => {
    if (!s) return null;
    const spots = s.hearts.map(d.toScreen).filter((p): p is P => !!p), mid = spots.find(seen) ?? spots[0];
    if (!mid) return null;
    const rings = thinLand(s.fill, d.view).coordinates.map((p) => p[0].map((q) => d.toScreen(q as LonLat)).filter((q): q is P => !!q));
    const room = rings.map((r) => bandIn(r, mid[1], 56)).filter((r): r is P => !!r && r[0] <= mid[0] + 1 && r[1] >= mid[0] - 1)[0];
    return { mid, room: room ?? ([mid[0], mid[0]] as P) };
  };
  const b = spot(x.stages[x.now]?.shape), a = x.now > 0 && x.go < 1 ? spot(x.stages[x.now - 1].shape) : null;
  if (!a || !b) return b ?? a;
  const mix = (p: P, q: P): P => [p[0] + (q[0] - p[0]) * x.go, p[1] + (q[1] - p[1]) * x.go];
  return { mid: mix(a.mid, b.mid), room: mix(a.room, b.room) };
}
