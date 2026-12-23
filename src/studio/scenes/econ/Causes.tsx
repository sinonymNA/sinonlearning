// Causes and what they lead to, as the author claims it. Each arrow says how,
// and how sure that is; one that only holds under a condition shows the
// condition. Nothing here works out a number.
import { fitted, lerp, lineOf, Prop, soft, span, useEcon, Words } from "./bits";
import { mixed } from "../../econ/look";
import { arriving } from "../../econ/parts";
import { partTimes, type State } from "../../econ/stage";
import { smallWidth } from "../../type";
import { standOut } from "../shared";

export const proofWords = { shown: "", argued: "", disputed: "disputed", assumed: "assumed here" } as const;
export function CausesObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const { books, look, theme, f, u, t, scene, previous, tall } = useEcon(), o = st.to.o, was = st.from.o, sw = lineOf(u);
  if (o.kind !== "causes") return null;
  const prior = previous?.objects.find((x) => x.id === o.id), kept = prior?.kind === "causes" ? prior : null, old = was.kind === "causes" ? was : o;
  const fresh = arriving(o, kept), times = partTimes(scene, previous, o, fresh), when = new Map(fresh.map((x, i) => [x.id, times[i]])), seen = (id: string) => (when.has(id) ? soft(span(t, when.get(id)!, 0.55)) : 1);
  const lit = (id: string) => { const on = (x: typeof o) => (!x.focus.length || x.focus.includes(id) ? 1 : 0.25); return lerp(on(old), on(o), st.p); };
  // A few boxes can afford larger words than many.
  const few = o.nodes.length <= 3 ? 1.3 : o.nodes.length === 4 ? 1.12 : 1, boxW = Math.min(W * (tall ? 0.62 : 0.3), 440 * u * (tall ? 1 : few)), size = 42 * u * few, wide = (s: string, px: number) => smallWidth(s, f, px) * 1.03;
  const cards = new Map(o.nodes.map((n) => {
    const text = books.text(n.name, st.to.scenario), says = books.text(n.says, st.to.scenario), art = n.prop ? 104 * u * few : 0, room = boxW - 44 * u - art, a = fitted(text, size, room, 3, wide), b = says ? fitted(says, 34 * u * few, room, 3, wide) : { set: [], s: 0 };
    const h = Math.max(art + 24 * u, a.set.length * a.s * 1.12 + b.set.length * b.s * 1.15 + 40 * u), w = Math.max(200 * u, Math.min(boxW, art + 44 * u + Math.max(...a.set.map((l) => wide(l, a.s)), ...b.set.map((l) => wide(l, b.s)), 0)));
    const [fx, fy] = tall ? (n.tallAt ?? [0.5 + (n.py - 0.5) * 0.7, n.px]) : [n.px, n.py];
    return [n.id, { n, text, says, art, a, b, w, h, x: Math.min(W - w / 2, Math.max(w / 2, fx * W)), y: Math.min(H - h / 2, Math.max(h / 2, fy * H)) }] as const;
  }));
  const edge = (c: { x: number; y: number; w: number; h: number }, x: number, y: number, gap: number) => { const dx = x - c.x, dy = y - c.y, k = Math.min((c.w / 2 + gap) / Math.max(1e-6, Math.abs(dx)), (c.h / 2 + gap) / Math.max(1e-6, Math.abs(dy))); return [c.x + dx * k, c.y + dy * k] as const; };
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {o.links.map((l) => {
          const a = cards.get(l.from), b = cards.get(l.to), on = seen(l.id);
          if (!a || !b || on <= 0) return null;
          const [x0, y0] = edge(a, b.x, b.y, 8 * u), [x1, y1] = edge(b, a.x, a.y, 14 * u), L = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / L, dy = (y1 - y0) / L, e = [lerp(x0, x1, on), lerp(y0, y1, on)], h = 24 * u, ink = l.proof === "disputed" ? standOut(theme.bg, look.bad, theme.ink) : theme.ink;
          return <path key={l.id} d={`M${x0} ${y0}L${e[0]} ${e[1]}M${e[0] - dx * h - dy * h * 0.6} ${e[1] - dy * h + dx * h * 0.6}L${e[0]} ${e[1]}L${e[0] - dx * h + dy * h * 0.6} ${e[1] - dy * h - dx * h * 0.6}`} fill="none" stroke={ink} strokeWidth={7 * u} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={l.only || l.proof === "disputed" || l.proof === "assumed" ? `${18 * u} ${15 * u}` : undefined} opacity={lit(l.id)} />;
        })}
        {[...cards.values()].map((c) => { const on = seen(c.n.id); return on > 0 && <g key={c.n.id} opacity={on * lit(c.n.id)}><rect x={c.x - c.w / 2 + 6 * u} y={c.y - c.h / 2 + 7 * u} width={c.w} height={c.h} fill={theme.ink} opacity={0.14} /><rect x={c.x - c.w / 2} y={c.y - c.h / 2} width={c.w} height={c.h} fill={look.sheet} stroke={theme.ink} strokeWidth={sw * 1.2} /></g>; })}
      </svg>
      {[...cards.values()].map((c) => {
        const on = seen(c.n.id) * lit(c.n.id), x = c.x - c.w / 2 + 22 * u + c.art, all = c.a.set.length * c.a.s * 1.12 + c.b.set.length * c.b.s * 1.15, y = c.y - all / 2;
        return on > 0 && (
          <div key={c.n.id} style={{ opacity: on }}>
            {c.n.prop && <Prop art={c.n.prop} x={c.x - c.w / 2 + 16 * u + 48 * u * few} y={c.y} w={92 * u * few} h={Math.min(92 * u * few, c.h - 16 * u)} shadow={false} />}
            <Words x={x} y={y + (c.a.set.length * c.a.s * 1.12) / 2} size={c.a.s} weight={800} color={look.onSheet}>{c.a.set.join("\n")}</Words>
            {c.says && <Words x={x} y={y + c.a.set.length * c.a.s * 1.12 + (c.b.set.length * c.b.s * 1.15) / 2} size={c.b.s} weight={500} color={look.onSheet}>{c.b.set.join("\n")}</Words>}
          </div>
        );
      })}
      {o.links.map((l) => {
        const a = cards.get(l.from), b = cards.get(l.to), on = seen(l.id) * lit(l.id), text = [l.only && `If ${l.only.replace(/^if /i, "")}`, l.how, [l.later, proofWords[l.proof]].filter(Boolean).join(", ")].filter(Boolean).map((x) => books.text(x as string, st.to.scenario));
        if (!a || !b || on <= 0.4 || !text.length) return null;
        const [x0, y0] = edge(a, b.x, b.y, 0), [x1, y1] = edge(b, a.x, a.y, 0), up = Math.abs(y1 - y0) > Math.abs(x1 - x0) * 0.8, mid = [...cards.values()].reduce((n, c) => n + c.x, 0) / cards.size, half = (x0 + x1) / 2, outward = half >= mid - 1 ? "right" : "left", space = (side: string) => (side === "right" ? W - half : half) - 30 * u, right = (space(outward) >= 200 * u ? outward : space("right") > space("left") ? "right" : "left") === "right", room = up ? Math.min(330 * u, space(right ? "right" : "left")) : Math.max(170 * u, Math.abs(x1 - x0) - 10 * u), s = 34 * u * few, rows = text.map((x) => fitted(x, s, room, 3, wide)), tallest = rows.reduce((q, r) => q + r.set.length * r.s * 1.14, 0);
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, lean = !up && Math.abs(y1 - y0) > 40 * u;
        let y = up ? my - tallest / 2 : my - tallest - 20 * u - (lean ? Math.abs(y1 - y0) * 0.24 : 0);
        return rows.map((r, i) => { const hh = r.set.length * r.s * 1.14, at = y + hh / 2; y += hh; return <Words key={`${l.id}${i}`} x={up ? (right ? mx + 24 * u : mx - 24 * u) : mx} y={at} size={r.s} weight={i === 0 && l.only ? 800 : 600} align={up ? (right ? "left" : "right") : "center"} opacity={on} color={l.proof === "disputed" && i === rows.length - 1 ? standOut(theme.bg, look.bad, theme.ink) : mixed(theme.ink, theme.bg, 0)}>{r.set.join("\n")}</Words>; });
      })}
    </>
  );
}
