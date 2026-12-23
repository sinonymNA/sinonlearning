// The simple objects of an economics scene: a prop, a price tag, one large
// number, words, and bars side by side.
import { Fragment } from "react";
import type { State } from "../../econ/stage";
import { partTimes, wasThere } from "../../econ/stage";
import { BASE } from "../../econ/model";
import type { ObjOf } from "../../econ/schema";
import { seriesColor } from "../../econ/look";
import { yearOf } from "../../econ/chart";
import { datesIn, grainOf, sayDate } from "../../econ/dates";
import { cmp, sub } from "../../econ/exact";
import { show } from "../../econ/units";
import { smallWidth, widthOf } from "../../type";
import { Flip, lerp, lineOf, Patterns, Prop, soft, span, useEcon, Words } from "./bits";
import { standOut } from "../shared";

type Box = { st: State; W: number; H: number; enter: number };

// The date the scene is at. It runs while time passes and stands still with it.
export function DateObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const { now, scene, previous, u, f, theme, look } = useEcon(), o = st.to.o as ObjOf<"date">;
  if (!now) return <Words x={W / 2} y={H / 2} size={40 * u} align="center" room={W} lines={2}>Give this scene a date</Words>;
  const list = datesIn(scene.dates ?? []), before = datesIn(previous?.dates ?? []), grain = o.show === "auto" ? now.grain : o.show, words = sayDate(now.v, grain), every = [...before.slice(-1), ...list].map((d) => widthOf(sayDate(yearOf(d.to)!, o.show === "auto" ? grainOf(d.to) : o.show), f, 100)), want = o.size * u, size = Math.min(want, (W / Math.max(1, ...every, widthOf(grain === "year" ? "8888" : "September 8888", f, 100) * (grain === "day" ? 1.25 : 1))) * 100), x = o.align === "left" ? 0 : o.align === "right" ? W : W / 2, sw = lineOf(u), said = o.names && now.still ? now.name : "", bar = o.line && list.length > 1, y = Math.min(H * 0.5, size * 0.62);
  const lo = Math.min(...list.map((d) => yearOf(d.to)!), ...before.slice(-1).map((d) => yearOf(d.to)!)), hi = Math.max(...list.map((d) => yearOf(d.to)!), lo + 1e-6), px = (v: number) => 12 * u + ((v - lo) / (hi - lo)) * (W - 24 * u), by = y + size * 0.62 + 30 * u;
  return (
    <>
      <Words x={x} y={y} size={size} display align={o.align}>{words}</Words>
      {bar && <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><path d={`M${px(lo)} ${by}H${px(hi)}`} stroke={theme.ink} strokeWidth={sw} opacity={0.4} /><path d={`M${px(lo)} ${by}H${px(now.v)}`} stroke={theme.ink} strokeWidth={sw * 1.8} />{list.map((d) => <path key={d.id} d={`M${px(yearOf(d.to)!)} ${by - 11 * u}v${22 * u}`} stroke={theme.ink} strokeWidth={sw} />)}<circle cx={px(now.v)} cy={by} r={12 * u} fill={look.series[0]} stroke={theme.ink} strokeWidth={sw} /></svg>}
      {said && <Words x={x} y={(bar ? by + 24 * u : y + size * 0.6) + 42 * u} size={44 * u} weight={700} align={o.align} room={W} lines={3} opacity={soft(span(now.since, 0, 0.35))}>{said}</Words>}
    </>
  );
}
export function PropObject({ st, W, H }: Box) {
  const { books, u } = useEcon(), o = st.to.o as ObjOf<"prop">, was = st.from.o as ObjOf<"prop">, apart = lerp(st.from.apart, st.to.apart, st.p);
  const n = Math.max(0, Math.min(60, Math.round(books.n(o.repeat ?? 1, st.to.scenario)))), label = books.text(o.label, st.to.scenario), foot = label ? 60 * u : 0, room = H - foot;
  const cols = n > 1 ? Math.max(1, Math.round(Math.sqrt((n * W) / Math.max(1, room)))) : 1, rows = Math.ceil(n / cols), cw = W / cols, ch = room / Math.max(1, rows);
  const one = (art: string, opacity?: number) => Array.from({ length: n }, (_, i) => <Prop key={art + i} art={art} x={cw * ((i % cols) + 0.5)} y={ch * (Math.floor(i / cols) + 0.5)} w={cw * (n > 1 ? 0.9 : 1)} h={ch * (n > 1 ? 0.9 : 1)} apart={apart} flip={o.flip} shadow={o.shadow && apart < 0.02} opacity={opacity} />);
  return (
    <>
      {was.art !== o.art && st.p < 1 ? <>{one(was.art, 1 - st.p)}{one(o.art, st.p)}</> : one(o.art)}
      {label && <Words x={W / 2} y={H - foot / 2 + 6 * u} size={42 * u} align="center" weight={700} room={Math.max(W, 260 * u)} lines={2}>{label}</Words>}
    </>
  );
}

// A paper tag on a string. It turns over to show a new price.
export function TagObject({ st, W, H }: Box) {
  const { books, look, f, u } = useEcon(), o = st.to.o as ObjOf<"tag">, was = st.from.o as ObjOf<"tag">;
  const a = books.say(was.value, st.from.scenario, { places: was.places }), b = books.say(o.value, st.to.scenario, { places: o.places }), turning = a !== b && st.p < 1;
  const turn = turning ? Math.cos(st.p * Math.PI) : 1, text = turning && st.p < 0.5 ? a : b, ink = look.onSheet, h = Math.min(H, W * 0.62), w = h / 0.62, x = (W - w) / 2, y = (H - h) / 2, label = books.text(o.label, st.to.scenario);
  const size = Math.min(h * (label ? 0.5 : 0.6), (w * 0.62) / Math.max(0.2, widthOf(text, f, 1)));
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: Math.abs(turn) < 1 ? `scaleX(${Math.max(0.02, Math.abs(turn))})` : undefined }}>
      <svg width={w} height={h} viewBox="0 0 200 124" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <path d="M24 62Q-6 34 -18 -14" fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" />
        <path d="M38 10H184Q194 10 194 20V104Q194 114 184 114H38L8 78V46Z" fill={ink} opacity={0.17} transform="translate(5 7)" />
        <path d="M38 10H184Q194 10 194 20V104Q194 114 184 114H38L8 78V46Z" fill={look.sheet} stroke={ink} strokeWidth={3.4} strokeLinejoin="round" />
        <path d="M44 18H178Q186 18 186 26V98Q186 106 178 106H44L16 75V49Z" fill="none" stroke={look.series[0]} strokeWidth={2.4} strokeLinejoin="round" />
        <circle cx={28} cy={62} r={8} fill={look.wall} stroke={ink} strokeWidth={3} />
      </svg>
      <Words x={w * 0.565} y={h * (label ? 0.42 : 0.5)} size={size} display align="center" color={ink}>{text}</Words>
      {label && <Words x={w * 0.565} y={h * 0.76} size={Math.max(h * 0.13, 24 * u)} align="center" weight={700} color={ink} room={w * 0.68}>{label}</Words>}
    </div>
  );
}

export function FigureObject({ st, W, H }: Box) {
  const { books, look, theme, f, u } = useEcon(), o = st.to.o as ObjOf<"figure">, was = st.from.o as ObjOf<"figure">, tall = useEcon().tall;
  const say = (x: ObjOf<"figure">, s: string) => books.say(x.value, s, { as: x.as === "auto" ? undefined : x.as, sign: x.sign }), a = say(was, st.from.scenario), b = say(o, st.to.scenario);
  const v = books.n(o.value, st.to.scenario), tone = o.tone === "auto" ? (v < 0 ? "bad" : "ink") : o.tone;
  const color = tone === "bad" ? standOut(theme.bg, look.bad, theme.ink) : tone === "good" ? theme.ink : tone === "accent" ? (theme.bright ?? theme.accent) : theme.ink;
  const label = books.text(v < 0 && o.lossLabel ? o.lossLabel : o.label, st.to.scenario), long = Math.max(widthOf(a, f, 1), widthOf(b, f, 1)), lines = label ? 2 : 0, small = Math.min(46 * u, H * 0.3);
  const size = Math.min((tall && o.tall?.size ? o.tall.size : o.size) * u, W / Math.max(0.2, long), H - lines * small * 1.12), block = size * 1.1 + lines * small * 1.12, top = (H - block) / 2 + size * 0.55, x = o.align === "left" ? 0 : o.align === "center" ? W / 2 : W;
  const before = o.was === undefined ? null : books.say(o.was, st.to.scenario, { as: o.as === "auto" ? undefined : o.as });
  const wide = widthOf(b, f, size), then = before ? Math.min(size * 0.62, Math.max(size * 0.44, 48 * u)) : 0, more = before ? widthOf(before, f, then) + 24 * u : 0, left = o.align === "left" ? 0 : o.align === "center" ? (W - wide - more) / 2 : W - wide, nx = o.align === "center" ? left + wide / 2 : x;
  return (
    <>
      {tone === "good" && <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><path d={`M${left - 14 * u} ${top + size * 0.12}H${left + wide + 14 * u}V${top + size * 0.46}H${left - 14 * u}Z`} fill={look.good} opacity={0.9} /></svg>}
      <Flip a={a} b={b} p={st.p} x={nx} y={top} size={size} display align={o.align} color={color} />
      {before && <Words x={o.align === "right" ? left - 24 * u : left + wide + 24 * u} y={top} size={then} display align={o.align === "right" ? "right" : "left"} opacity={0.7} style={{ textDecoration: "line-through" }}>{before}</Words>}
      {label && <Words x={x} y={top + size * 0.55 + small * 1.12} size={small} align={o.align} weight={600} room={W} lines={2}>{label}</Words>}
    </>
  );
}

export function NoteObject({ st, W, H }: Box) {
  const { books, look, theme, f, u, tall } = useEcon(), o = st.to.o as ObjOf<"note">, was = st.from.o as ObjOf<"note">;
  const a = books.text(was.text, st.from.scenario), b = books.text(o.text, st.to.scenario), head = o.look === "headline", paper = o.look === "slip" || o.look === "stamp", pad = paper || o.look === "callout" ? 22 * u : 0;
  const size = (tall && o.tall?.size ? o.tall.size : o.size) * u, x = o.align === "left" ? pad : o.align === "center" ? W / 2 : W - pad, sw = lineOf(u), color = o.look === "stamp" ? standOut(look.sheet, look.bad, theme.ink) : paper ? look.onSheet : theme.ink;
  void f; void smallWidth;
  return (
    <>
      {o.to && (
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* A line from the words to what they are about. */}
          {(() => { const { W: FW, H: FH } = { W: st.place.w, H: st.place.h }, tx = W / 2 + ((o.to.x - st.place.x) * W) / FW, ty = H / 2 + ((o.to.y - st.place.y) * H) / FH, d = Math.hypot(tx - W / 2, ty - H / 2) || 1, k = Math.min(1, Math.min(Math.abs((W / 2 + 10 * u) / ((tx - W / 2) / d || 1e-6)), Math.abs((H / 2 + 6 * u) / ((ty - H / 2) / d || 1e-6))) / d), sx = W / 2 + (tx - W / 2) * k, sy = H / 2 + (ty - H / 2) * k;
            return <><path d={`M${sx} ${sy}L${tx} ${ty}`} stroke={theme.ink} strokeWidth={sw} strokeLinecap="round" /><circle cx={tx} cy={ty} r={9 * u} fill={theme.ink} /></>; })()}
        </svg>
      )}
      {paper && <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><rect x={8 * u} y={9 * u} width={W} height={H} fill={look.onSheet} opacity={0.15} /><rect width={W} height={H} fill={look.sheet} stroke={color} strokeWidth={sw * (o.look === "stamp" ? 2 : 1)} /></svg>}
      <Flip a={a} b={b} p={st.p} x={x} y={H / 2} size={size} align={o.align} display={head || o.look === "stamp"} weight={700} room={W - pad * 2} lines={Math.max(1, Math.floor((H - pad) / (size * 0.9)))} color={color} />
    </>
  );
}

// Amounts side by side from one zero line, and, if asked, the distance between
// the first and the last.
export function BarsObject({ st, W, H }: Box) {
  const { books, look, theme, u, t, scene, previous } = useEcon(), o = st.to.o as ObjOf<"bars">, was = st.from.o as ObjOf<"bars">, p = st.p, sw = lineOf(u);
  const all = [BASE, ...books.econ.scenarios.map((s) => s.id)], a = o.items.map((i) => books.value(was.items.find((x) => x.id === i.id)?.value ?? i.value, st.from.scenario)), b = o.items.map((i) => books.value(i.value, st.to.scenario));
  // One scale for every scenario: a taller bar always means more.
  const every = o.items.flatMap((i) => all.map((s) => books.n(i.value, s))), hi = o.max !== undefined ? Math.max(1e-9, books.n(o.max, st.to.scenario)) : Math.max(1e-9, ...every, 0), lo = Math.min(0, ...every);
  const kept = wasThere(previous, o, (x) => x.kind === "bars"), times = partTimes(scene, previous, o, o.items), n = Math.max(1, o.items.length), head = o.title ? 70 * u : 0;
  const names = o.sideways ? Math.min(W * 0.36, 340 * u) : (lo < 0 ? 184 : 112) * u, room = o.sideways ? W - names - 170 * u : H - names - head - 70 * u, k = room / (hi - lo), size = (o.sideways ? H - head : W - (o.diff ? 240 * u : 0)) / n, thick = Math.min(size * 0.62, (o.sideways ? 110 : 230) * u);
  const zero = o.sideways ? names - lo * k : head + 70 * u + hi * k;
  const at = o.items.map((i, j) => { const s = kept ? 1 : soft(span(t, times[j], 0.7)), x = a[j], y = b[j], v = lerp(x.ok ? x.n : 0, y.ok ? y.n : 0, p) * s, mid = (o.sideways ? head : 0) + size * (j + 0.5); return { i, j, s, v, mid, x: a[j], y }; });
  const words = (j: number): [string, string] => [a[j], b[j]].map((x) => (x.ok ? show(x.v, x.u, { code: books.econ.code }) : "—")) as [string, string];
  const first = at[0], last = at[at.length - 1], gap = first && last && first.y.ok && last.y.ok && at.length > 1 ? sub(last.y.v, first.y.v) : null, gone = o.diff && gap ? (kept && (was.diff ?? false) ? 1 : soft(span(t, Math.max(...times) + 0.8, 0.6))) : 0;
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <Patterns id={o.id} />
        {at.map(({ i, j, v, mid }) => {
          const len = Math.abs(v) * k, fill = v < 0 || i.tone === "bad" ? `url(#bad-${o.id})` : i.tone === "good" ? `url(#good-${o.id})` : seriesColor(look, j, i.color);
          return len > 0.4 && <rect key={i.id} x={o.sideways ? (v < 0 ? zero - len : zero) : mid - thick / 2} y={o.sideways ? mid - thick / 2 : v < 0 ? zero : zero - len} width={o.sideways ? len : thick} height={o.sideways ? thick : len} fill={fill} stroke={theme.ink} strokeWidth={sw} />;
        })}
        <path d={o.sideways ? `M${zero} ${head}V${H}` : `M0 ${zero}H${size * n}`} stroke={theme.ink} strokeWidth={sw * 1.2} strokeLinecap="round" />
        {gone > 0 && gap && !o.sideways && (() => {
          const y0 = zero - first.v * k, y1 = zero - last.v * k, x = size * n + 26 * u;
          return <g stroke={theme.ink} strokeWidth={sw} fill="none" opacity={gone} strokeLinecap="round"><path d={`M${first.mid + thick / 2 + 8 * u} ${y0}H${x}`} strokeDasharray={`${8 * u} ${10 * u}`} /><path d={`M${last.mid + thick / 2 + 8 * u} ${y1}H${x}`} strokeDasharray={`${8 * u} ${10 * u}`} /><path d={`M${x} ${y0}V${y1}`} strokeWidth={sw * 1.6} /></g>;
        })()}
      </svg>
      {o.title && <Words x={0} y={head * 0.4} size={42 * u} weight={800} room={W}>{books.text(o.title, st.to.scenario)}</Words>}
      {at.map(({ i, j, s, v, mid }) => {
        const [x, y] = words(j), end = o.sideways ? zero + v * k : zero - v * k;
        return (
          <Fragment key={i.id}>
            <Words x={o.sideways ? (names - 20 * u) : mid} y={o.sideways ? mid : Math.max(zero, zero - lo * k) + (lo < 0 ? 122 : 60) * u} size={40 * u} align={o.sideways ? "right" : "center"} weight={600} room={o.sideways ? names - 20 * u : size * 0.94} lines={2} opacity={s}>{books.text(i.name, st.to.scenario)}</Words>
            <Flip a={x} b={y} p={p} x={o.sideways ? end + (v < 0 ? -1 : 1) * 16 * u : mid} y={o.sideways ? mid : end + (v < 0 ? 40 : -38) * u} size={52 * u} display align={o.sideways ? (v < 0 ? "right" : "left") : "center"} opacity={s} room={o.sideways ? 160 * u : size * 0.98} />
          </Fragment>
        );
      })}
      {gone > 0 && gap && first.y.ok && (
        <>
          <Words x={size * n + 44 * u} y={zero - ((first.v + last.v) / 2) * k - 24 * u} size={54 * u} display opacity={gone} room={W - size * n - 44 * u}>{show(gap, first.y.u, { sign: true, code: books.econ.code })}</Words>
          <Words x={size * n + 44 * u} y={zero - ((first.v + last.v) / 2) * k + 44 * u} size={38 * u} weight={600} opacity={gone} room={W - size * n - 44 * u} lines={2}>{cmp(gap, { n: 0n, d: 1n }) === 0 ? "No difference" : o.diffName}</Words>
        </>
      )}
    </>
  );
}
