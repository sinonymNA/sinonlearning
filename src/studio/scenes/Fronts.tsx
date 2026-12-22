// Front lines: a line with teeth that moves from one position to the next,
// and the ground it has crossed.
import { useId, useMemo } from "react";
import type { GeoPath } from "d3-geo";
import { frontAt, frontTimes, stepSpan } from "../clock";
import { evenly, penned, ringOf } from "../land";
import type { LonLat } from "../lands";
import type { MapScene } from "../schema";
import { lerp, type P } from "./labels";
import { smooth } from "./shared";

const N = 72;
export type FrontNow = { i: number; color: string; label: string; first: LonLat[]; line: LonLat[]; draw: number; on: number; moved: boolean; flip: boolean; ground: boolean };
export type FrontLine = { i: number; places: LonLat[][]; at: number[]; span: number[]; color: string };
export function useFronts(scene: MapScene, colors: string[]): FrontLine[] {
  return useMemo(() => scene.fronts.map((x, i) => {
    const list = [x.points, ...x.steps.map((s) => s.points)], times = frontTimes(scene, i);
    // Drawn from either end, it is the same line.
    const places = list.reduce<LonLat[][]>((done, p) => {
      const last = done[done.length - 1], here = evenly(penned(p), N), far = (a: LonLat, b: LonLat) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      return [...done, last && far(last[0], here[0]) + far(last[N - 1], here[N - 1]) > far(last[0], here[N - 1]) + far(last[N - 1], here[0]) ? here.reverse() : here];
    }, []);
    return { i, places, at: [frontAt(scene, i), ...times], span: times.map((_, k) => stepSpan(times, k)), color: x.color ?? colors[(i + scene.areas.length) % colors.length] };
  }), [scene, colors]);
}
export function frontNow(x: FrontLine, scene: MapScene, t: number): FrontNow | null {
  const own = scene.fronts[x.i], on = own.until === undefined ? 1 : 1 - Math.min(1, Math.max(0, (t - own.until) / 0.6));
  if (!own || t <= x.at[0] || on <= 0) return null;
  let line = x.places[0], moved = false;
  x.at.slice(1).forEach((at, k) => {
    if (t <= at) return;
    const u = smooth(Math.min(1, (t - at) / x.span[k])), from = line, to = x.places[k + 1];
    line = from.map((p, j) => lerp(p, to[j], u));
    moved = true;
  });
  return { i: x.i, color: x.color, label: own.label, first: x.places[0], line, draw: smooth(Math.min(1, (t - x.at[0]) / 1)), on, moved, flip: own.flip, ground: own.ground };
}

export function FrontLines({ list, at, path, dark, coast }: { list: FrontNow[]; at: (p: LonLat) => P | null; path: GeoPath; dark: string; coast: string }) {
  const id = "front" + useId().replace(/\W/g, "");
  return list.map((x) => {
    const all = x.line.map(at), pts = all.filter((p): p is P => !!p).slice(0, Math.max(2, Math.ceil(all.length * x.draw)));
    if (pts.length < 2) return null;
    const d = "M" + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L"), teeth: string[] = [];
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u: P = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], s = x.flip ? 1 : -1;
      for (let t = 34 - (run % 34); t <= long; t += 34) {
        const [px, py] = [a[0] + u[0] * t, a[1] + u[1] * t], tip: P = [px - u[1] * -s * -20, py + u[0] * -s * -20];
        teeth.push(`M${(px - u[0] * 10).toFixed(1)} ${(py - u[1] * 10).toFixed(1)}L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}L${(px + u[0] * 10).toFixed(1)} ${(py + u[1] * 10).toFixed(1)}Z`);
      }
      run += long;
    }
    // Everything between where it began and where it is now.
    const ring = x.ground && x.moved ? path(ringOf([...x.first, ...[...x.line].reverse()])) : null;
    return (
      <g key={x.i} opacity={x.on}>
        {ring && (
          <g clipPath={`url(#${coast})`}>
            <defs><clipPath id={id + x.i}><path d={ring} /></clipPath></defs>
            <path d={ring} fill={x.color} fillOpacity={0.3} />
            <g clipPath={`url(#${id}${x.i})`}><path d={path({ type: "LineString", coordinates: x.first }) ?? ""} fill="none" stroke={x.color} strokeWidth={9} strokeDasharray="14 13" /></g>
          </g>
        )}
        <path d={d} fill="none" stroke={dark} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
        <path d={teeth.join("")} fill={x.color} stroke={dark} strokeWidth={8} strokeLinejoin="round" paintOrder="stroke" />
        <path d={d} fill="none" stroke={x.color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  });
}
