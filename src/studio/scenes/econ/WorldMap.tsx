// Where things come from and where the money goes, on a real map. A whole line
// is a way that is known; a broken one only joins two places. Goods and payments
// have their own colour and their own shape.
import { geoPath } from "d3-geo";
import { useMemo } from "react";
import { inside } from "../../econ/dates";
import { mixed } from "../../econ/look";
import { arriving } from "../../econ/parts";
import type { ObjOf, WorldLeg } from "../../econ/schema";
import { partTimes, type State } from "../../econ/stage";
import { detailFor, makeProjection, screenPoint, useWorld, viewOf, type Camera } from "../../geo";
import { along, drawnLine, ease, lineOf as routeOf, type P } from "../../line";
import { simplifyFor, thinLand } from "../../lod";
import { smallWidth } from "../../type";
import { standOut } from "../shared";
import { lerp, lineOf, Prop, soft, span, useEcon, Words } from "./bits";
import { standOutText } from "./Flow";

type Map = ObjOf<"world">;
const path = (pts: readonly P[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
export function WorldObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const { scene, previous, t, u, tall, theme, look, books, now, f } = useEcon(), o = st.to.o as Map, was = (st.from.o.kind === "world" ? st.from.o : o) as Map, prior = previous?.objects.find((x) => x.id === o.id), kept = prior?.kind === "world" ? prior : null, sw = lineOf(u);
  const near = (x: Map) => (tall ? (x.tallZoom ?? x.zoom) : x.zoom);
  const turn = ((((o.lon - was.lon) % 360) + 540) % 360) - 180, cam: Camera = { lon: was.lon + turn * st.p, lat: lerp(was.lat, o.lat, st.p), zoom: Math.exp(lerp(Math.log(near(was)), Math.log(near(o)), st.p)) }, kind = o.projection, world = useWorld(detailFor(Math.max(near(was), near(o))));
  const { land, borders, lands, at } = useMemo(() => {
    const proj = makeProjection(kind, cam, W, H), at = (c: [number, number]) => screenPoint(kind, proj, cam, c) as P | null;
    if (!world) return { land: "", borders: "", lands: new globalThis.Map<string, string>(), at };
    const view = viewOf(kind, proj, cam, W, H), d = geoPath(proj), s = simplifyFor(world.prepared, view);
    // Nobody trades with Antarctica, and flat maps smear it along the bottom.
    const ground = kind === "orthographic" ? s.land : { ...s.land, coordinates: s.land.coordinates.filter((rings) => rings[0].some((c) => c[1] > -60)) };
    return { land: d(ground) ?? "", borders: cam.zoom > 2 ? (d(s.borders) ?? "") : "", at, lands: new globalThis.Map(o.lands.map((x) => { const c = world.countries.get(x.country); return [x.id, c ? (d(thinLand(c.strands, view)) ?? "") : ""]; })) };
    // The camera is its three numbers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, kind, cam.lon, cam.lat, cam.zoom, W, H, o.lands]);
  const parts = arriving(o, kept), times = partTimes(scene, previous, o, parts), when = new globalThis.Map(parts.map((x, i) => [x.id, times[i]])), seen = (id: string, over = 0.5) => (when.has(id) ? soft(span(t, when.get(id)!, over)) : 1), gone = (l: WorldLeg) => (when.has(l.id) ? span(t, when.get(l.id)!, l.takes) : 1);
  const date = now?.v ?? null, live = (x: { id: string; since?: string; till?: string }) => { const s = inside(x, date); return (s === "later" ? 0 : s === "past" ? (o.past ? 0.35 : 0) : 1) * lerp(!was.focus.length || was.focus.includes(x.id) ? 1 : 0.25, !o.focus.length || o.focus.includes(x.id) ? 1 : 0.25, st.p); };
  const sea = theme.econ ? theme.ocean : mixed(theme.bg, look.series[1] ?? theme.ink, 0.13), earth = theme.econ ? mixed(theme.land, theme.bg, 0.3) : mixed(theme.bg, theme.ink, 0.17), text = (s: string) => books.text(s, st.to.scenario), missing = <T extends { id: string }>(old: readonly T[], next: readonly T[]) => (st.p < 1 && was !== o ? old.filter((x) => !next.some((y) => y.id === x.id)) : []);
  // What the next scene leaves out fades while the camera moves.
  const leaving = { stops: missing(was.stops, o.stops), legs: missing(was.legs, o.legs) }, left = new Set([...leaving.stops, ...leaving.legs].map((x) => x.id)), allStops = [...o.stops, ...leaving.stops], stops = new globalThis.Map(allStops.map((s) => [s.id, s]));
  const top = o.max !== undefined ? books.n(o.max, st.to.scenario) : Math.max(0, ...o.stops.map((s) => (s.value === undefined ? 0 : books.n(s.value, st.to.scenario))), ...o.lands.map((s) => (s.value === undefined ? 0 : books.n(s.value, st.to.scenario)))), sayV = (v: string | number) => books.say(v, st.to.scenario);
  const colorOf = (l: WorldLeg) => l.color ?? (l.what === "pay" ? look.series[2] : l.what === "news" ? look.series[4] : l.what === "people" ? look.series[6] : look.series[1]) ?? look.series[0];
  const legs = [...o.legs, ...leaving.legs].flatMap((l) => { const a = stops.get(l.from), b = stops.get(l.to), g = gone(l), on = live(l) * (left.has(l.id) ? 1 - st.p : 1); if (!a || !b || g <= 0 || on <= 0) return []; const line = routeOf({ from: [a.lon, a.lat], to: [b.lon, b.lat], via: l.via, bend: l.bend, smooth: true }, at); return line ? [{ l, line, g: ease(g), on }] : []; });
  // Names keep clear of the edge, of one another and of the lines, as far as they can.
  const taken: { x: number; y: number; w: number; h: number; heavy?: boolean }[] = legs.flatMap(({ line }) => line.pts.filter((_, i) => i % 5 === 0).map(([x, y]) => ({ x: x - 8 * u, y: y - 8 * u, w: 16 * u, h: 16 * u })));
  for (const s of allStops) { const p = at([s.lon, s.lat]); if (p && live(s) > 0) taken.push({ x: p[0] - 18 * u, y: p[1] - 18 * u, w: 36 * u, h: 36 * u }, { x: p[0] - 18 * u, y: p[1] - 18 * u, w: 36 * u, h: 36 * u }); }
  const marks = allStops.flatMap((s) => {
    const p = at([s.lon, s.lat]), on = live(s) * seen(s.id) * (left.has(s.id) ? 1 - st.p : 1);
    if (!p || on <= 0 || p[0] < -20 || p[0] > W + 20 || p[1] < -20 || p[1] > H + 20) return [];
    const v = s.value === undefined ? null : books.value(s.value, st.to.scenario), r = v?.ok && top > 0 ? Math.max(6 * u, Math.sqrt(Math.max(0, v.n) / top) * 78 * u) : 13 * u, name = text(s.name), says = [text(s.says), v?.ok ? sayV(s.value!) : ""].filter(Boolean).join(", "), size = 40 * u, w = Math.max(smallWidth(name, f, size) * 1.05, smallWidth(says, f, 34 * u) * 1.05) + 26 * u, h = (says ? 92 : 54) * u, pic = s.prop ? 96 * u : 0, gap = r + 12 * u;
    const box = { right: [p[0] + gap, p[1] - h / 2], left: [p[0] - gap - w, p[1] - h / 2], below: [p[0] - w / 2, p[1] + gap], above: [p[0] - w / 2, p[1] - gap - h] } as const, cost = (k: keyof typeof box) => { const [x, y] = box[k], out = Math.max(0, -x, x + w - W) + Math.max(0, -y, y + h - H); return out * 1000 + taken.reduce((n, q) => n + (q.heavy ? 8 : 1) * Math.max(0, Math.min(x + w, q.x + q.w) - Math.max(x, q.x)) * Math.max(0, Math.min(y + h, q.y + q.h) - Math.max(y, q.y)), 0); };
    const side = s.side !== "auto" ? s.side : (["right", "left", "below", "above"] as const).reduce((a, b) => (cost(b) < cost(a) - 1 ? b : a)), x = Math.min(W - w - 4 * u, Math.max(4 * u, box[side][0])), y = Math.min(H - h - 4 * u, Math.max(4 * u, box[side][1]));
    if (o.names && name) taken.push({ x, y, w, h, heavy: true });
    return [{ s, p, on, r, name, says, size, w, h, x, y, pic, side }];
  });
  const loose = legs.some(({ l }) => !l.known), shades = o.lands.filter((x) => x.value !== undefined);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", backgroundColor: kind === "orthographic" ? "transparent" : sea }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
        {kind === "orthographic" && <circle cx={W / 2} cy={H / 2} r={Math.min(W, H) * 0.42 * cam.zoom} fill={sea} stroke={theme.ink} strokeWidth={sw} />}
        <path d={land} fill={earth} stroke={mixed(earth, theme.ink, 0.45)} strokeWidth={2 * u} strokeLinejoin="round" />
        {o.lands.map((x) => { const v = x.value === undefined ? null : books.value(x.value, st.to.scenario), on = live(x) * seen(x.id); return on > 0 && <path key={x.id} d={lands.get(x.id) ?? ""} fill={v ? (v.ok ? mixed(look.sheet, x.color ?? look.series[1] ?? theme.ink, 0.15 + 0.85 * Math.min(1, Math.max(0, top > 0 ? v.n / top : 0))) : look.sheet) : (x.color ?? look.good)} stroke={theme.ink} strokeWidth={2.5 * u} strokeLinejoin="round" strokeDasharray={v && !v.ok ? `${8 * u} ${7 * u}` : undefined} opacity={on} />; })}
        <path d={borders} fill="none" stroke={mixed(earth, theme.ink, 0.35)} strokeWidth={1.6 * u} />
        {legs.map(({ l, line, g, on }) => { const d = path(drawnLine(line, g)), color = colorOf(l), { p, dir } = along(line, g), h = 24 * u, dash = l.known ? undefined : `${20 * u} ${15 * u}`; return <g key={l.id} opacity={on}><path d={d} fill="none" stroke={sea} strokeWidth={(l.what === "goods" ? 19 : 14) * u} strokeLinecap="butt" opacity={0.85} />{l.what !== "goods" && <path d={d} fill="none" stroke={theme.ink} strokeWidth={11 * u} strokeLinecap="butt" strokeDasharray={dash} />}<path d={d} fill="none" stroke={l.what === "goods" ? standOut(sea, color, theme.ink) : color} strokeWidth={(l.what === "goods" ? 10 : 5.5) * u} strokeLinecap="butt" strokeDasharray={dash} />{g >= 1 && <path d={`${path([[p[0] - dir[0] * h - dir[1] * h * 0.6, p[1] - dir[1] * h + dir[0] * h * 0.6], p, [p[0] - dir[0] * h + dir[1] * h * 0.6, p[1] - dir[1] * h - dir[0] * h * 0.6]])}Z`} fill={color} stroke={theme.ink} strokeWidth={sw * 0.8} strokeLinejoin="round" />}</g>; })}
        {marks.map((m) => <circle key={m.s.id} cx={m.p[0]} cy={m.p[1]} r={m.r * Math.min(1, 0.4 + 0.6 * m.on)} fill={m.s.color ?? look.series[0]} fillOpacity={m.s.value !== undefined ? 0.75 : 1} stroke={theme.ink} strokeWidth={sw} opacity={m.on} />)}
      </svg>
      {legs.map(({ l, line, g, on }) => { if (g >= 1) return null; const { p } = along(line, g), z = 104 * u, art = l.what === "pay" ? "coin" : l.what === "people" ? "worker" : l.what === "news" ? "bill" : (l.prop ?? (l.by === "sea" ? "ship" : "truck")); return <div key={l.id} style={{ opacity: on }}><Prop art={art} x={p[0]} y={p[1] - (l.what === "goods" ? 28 : 0) * u} w={l.what === "pay" ? z * 0.62 : z} h={l.what === "pay" ? z * 0.62 : z} shadow={false} /></div>; })}
      {o.names && marks.map((m) => m.name && <div key={m.s.id} style={{ opacity: m.on }}><div style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, backgroundColor: look.sheet, border: `${sw * 0.8}px solid ${theme.ink}` }} /><Words x={m.x + 13 * u} y={m.y + 27 * u} size={m.size} weight={800} color={look.onSheet}>{m.name}</Words>{m.says && <Words x={m.x + 13 * u} y={m.y + 66 * u} size={34 * u} weight={600} color={look.onSheet}>{m.says}</Words>}{m.pic > 0 && <Prop art={m.s.prop!} x={m.side === "left" ? m.x - m.pic * 0.55 : m.x + m.w + m.pic * 0.55} y={m.y + m.h / 2} w={m.pic} h={m.pic} shadow={false} />}</div>)}
      {legs.map(({ l, line, g, on }) => { const v = l.amount === undefined ? null : books.value(l.amount, st.to.scenario), d = l.days === undefined ? null : books.value(l.days, st.to.scenario), words = [text(l.name), v?.ok ? (l.what === "pay" ? sayV(l.amount!) : `${sayV(l.amount!)} ${l.units}`.trim()) : "", d?.ok ? `${sayV(l.days!).replace(/ days?$/, "")} day${d.n === 1 ? "" : "s"}` : ""].filter(Boolean).join(", "); if (!words || g < 0.55) return null; const size = 34 * u, w = smallWidth(words, f, size) * 1.05 + 20 * u, h = 46 * u; const spots = [0.5, 0.38, 0.62, 0.26].flatMap((k, i) => { const { p } = along(line, k); return [[0, -40], [0, 42], [w / 2 / u + 24, 0], [-w / 2 / u - 24, 0], [0, -86], [0, 88], [w / 2 / u + 80, 0]].map(([dx, dy], j) => ({ x: Math.min(W - w / 2 - 4 * u, Math.max(w / 2 + 4 * u, p[0] + dx * u)), y: Math.min(H - h / 2 - 4 * u, Math.max(h / 2 + 4 * u, p[1] + dy * u)), far: i + j * 0.5 })); }), hit = (s: { x: number; y: number; far: number }) => s.far * 60 * u * u + taken.reduce((n, q) => n + Math.max(0, Math.min(s.x + w / 2, q.x + q.w) - Math.max(s.x - w / 2, q.x)) * Math.max(0, Math.min(s.y + h / 2, q.y + q.h) - Math.max(s.y - h / 2, q.y)), 0), { x, y } = spots.reduce((a, b) => (hit(b) < hit(a) ? b : a)); taken.push({ x: x - w / 2, y: y - h / 2, w, h }); const color = colorOf(l); return <div key={l.id} style={{ opacity: on * Math.min(1, (g - 0.55) * 5) }}><div style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, backgroundColor: color }} /><Words x={x} y={y} size={size} weight={700} align="center" color={standOutText(color, theme.ink, look.sheet)}>{words}</Words></div>; })}
      {o.title && <><div style={{ position: "absolute", left: 0, top: 0, width: smallWidth(text(o.title), f, 44 * u) * 1.05 + 40 * u, height: 68 * u, backgroundColor: theme.bg }} /><Words x={18 * u} y={34 * u} size={44 * u} weight={800}>{text(o.title)}</Words></>}
      {(loose || shades.length > 0) && (() => { const words = shades.length ? `${o.valueName || "Darker is more"}: up to ${books.say(o.max ?? top, st.to.scenario)}` : "Broken lines join places. They are not the way taken.", w = smallWidth(words, f, 30 * u) * 1.05 + (shades.length ? 190 : 28) * u; return <div style={{ opacity: Math.min(1, st.raw * 2) }}><div style={{ position: "absolute", left: 0, top: H - 48 * u, width: w, height: 48 * u, backgroundColor: theme.bg }} />{shades.length > 0 && [0, 1, 2, 3].map((i) => <div key={i} style={{ position: "absolute", left: (14 + i * 38) * u, top: H - 36 * u, width: 38 * u, height: 24 * u, backgroundColor: mixed(look.sheet, look.series[1] ?? theme.ink, 0.15 + (0.85 * i) / 3) }} />)}<Words x={(shades.length ? 178 : 14) * u} y={H - 24 * u} size={30 * u} weight={600}>{words}</Words></div>; })()}
      {o.frame && <div style={{ position: "absolute", inset: 0, border: `${sw * 1.4}px solid ${theme.ink}` }} />}
    </div>
  );
}
