// An economics scene: everything is a function of the time, the numbers and
// where the scene before left things.
import { useContext, useMemo, type CSSProperties } from "react";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../../schema";
import { evidenceIds, type Bind, type Econ, type Evidence, type Obj } from "../../econ/schema";
import { isDiagram } from "../../econ/diagram";
import { nowAt } from "../../econ/dates";
import { booksOf, dataIn, eachBind, namesIn, plainIn, speaksOfNow } from "../../econ/model";
import { onStage, scenariosOf, type State } from "../../econ/stage";
import { behind } from "../../econ/backs";
import { dressed, lookOf, mixed } from "../../econ/look";
import { usedBy } from "../../econ/report";
import { useStyle } from "../shared";
import { BreakdownObject } from "./Breakdown";
import { CausesObject } from "./Causes";
import { ChartObject } from "./Chart";
import { EconContext } from "./context";
import { DiagramObject } from "./Diagram";
import { FlowObject } from "./Flow";
import { GraphObject } from "./Graph";
import { PeopleObject } from "./People";
import { BarsObject, DateObject, FigureObject, NoteObject, PropObject, TagObject } from "./things";
import { WorldObject } from "./WorldMap";
import { useEcon, WorldContext, type World } from "./bits";

type Scene = SceneOf<"econ">;
const draw: { [K in Obj["kind"]]: (p: { st: State; W: number; H: number; enter: number }) => React.ReactNode } = {
  prop: PropObject, tag: TagObject, figure: FigureObject, note: NoteObject, breakdown: BreakdownObject, bars: BarsObject, graph: GraphObject, people: PeopleObject, causes: CausesObject, chart: ChartObject,
  flow: FlowObject, world: WorldObject, date: DateObject,
  cash: DiagramObject, loan: DiagramObject, grow: DiagramObject, plan: DiagramObject, xray: DiagramObject, choice: DiagramObject,
};
const usual: Record<Obj["kind"], Obj["enter"]> = { prop: "rise", tag: "flip", figure: "rise", note: "fade", breakdown: "draw", bars: "draw", graph: "draw", people: "draw", causes: "draw", chart: "draw", cash: "draw", loan: "draw", grow: "draw", plan: "draw", xray: "draw", choice: "draw", flow: "draw", world: "fade", date: "rise" };

// What the audience is told about these numbers, unless the author says it better.
const basisWords: Record<Evidence, string> = { observed: "", estimate: "Estimate", projection: "Projection", illustrative: "Illustrative example", unknown: "Source not checked" };
// A return for each year typed by hand, or any amount written on the stage.
const typedIn = (o: Obj) => { let found = o.kind === "grow"; eachBind(o, (text, _, words) => { if (!words && plainIn(text)) found = true; }); return found; };
const mine = (b: Bind | undefined) => (plainIn(b)?.n ?? 0) !== 0;
export function basisOf(econ: Econ | undefined, scene: Scene): Evidence | null {
  const books = booksOf(econ), used = [...namesIn(scene.objects)].filter((id) => scene.objects.every((o) => o.kind !== "graph") || econ?.variables.some((v) => v.id === id)); // P and x belong to the curves
  const list = used.flatMap((id) => scenariosOf(scene).map((s) => books.get(id, s).evidence)), typed = scene.objects.some((o) => ("value" in o && plainIn(o.value)) || (o.kind === "breakdown" && (plainIn(o.total)?.n ?? 0) !== 0) || (o.kind === "bars" && o.items.some((i) => plainIn(i.value))));
  if (typed || scene.objects.some((o) => (o.kind === "graph" && !o.measured) || (o.kind === "people" && o.list.some((x) => plainIn(x.value))))) list.push("illustrative");
  if (scene.objects.some((o) => isDiagram(o) && typedIn(o))) list.push("illustrative");
  for (const o of scene.objects) if (o.kind === "chart") for (const s of o.series) list.push(s.data ? (econ?.datasets.find((d) => d.id === s.data)?.evidence ?? "unknown") : o.evidence);
  for (const id of dataIn(scene.objects)) list.push(econ?.datasets.find((d) => d.id === id)?.evidence ?? "unknown");
  // An amount typed on a place or a route is the author's own; so is a link nobody measured.
  if (scene.objects.some((o) => (o.kind === "flow" ? o.moves.some((m) => mine(m.amount)) || o.places.some((p) => mine(p.cash) || p.gauge?.how === "supposed" || mine(p.gauge?.value)) : o.kind === "world" && (o.legs.some((l) => mine(l.amount) || mine(l.days)) || [...o.stops, ...o.lands].some((s) => mine(s.value)))))) list.push("illustrative");
  return list.length ? list.reduce((a, b) => (evidenceIds.indexOf(a) > evidenceIds.indexOf(b) ? a : b)) : null;
}

export function EconScene({ scene: given, previous: before }: { scene: Scene; previous: Scene | null }) {
  const { t: theme, told } = useStyle(), scene = useMemo(() => dressed(given, lookOf(theme), theme.ink), [given, theme]), previous = useMemo(() => dressed(before, lookOf(theme), theme.ink), [before, theme]);
  const econ = useContext(EconContext), frame = useCurrentFrame(), { fps, width: W, height: H } = useVideoConfig(), t = frame / fps, tall = H > W;
  const world = useMemo((): Omit<World, "t" | "now"> => ({ W, H, u: Math.min(W, H) / 1080, tall, books: booksOf(econ), scene, previous }), [W, H, tall, econ, scene, previous]);
  const list = onStage(scene, previous, t, tall), now = nowAt(scene, previous, t), dated = useMemo(() => speaksOfNow([scene.objects, econ?.variables]), [scene.objects, econ]);
  return (
    <WorldContext.Provider value={{ ...world, ...(now && dated ? { books: booksOf(econ, now.v) } : {}), t, now }}>
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <Ground kind={scene.ground} />
        {previous && previous.ground !== scene.ground && t < 0.7 && <AbsoluteFill style={{ opacity: 1 - t / 0.7 }}><Ground kind={previous.ground} /></AbsoluteFill>}
        {/* Standing up, words being said take the foot of the picture, so what is on the page moves up. */}
        <AbsoluteFill style={tall && told.captions !== "off" && given.narrationText.trim() && (scene.ground === "paper" || scene.ground === "grid") ? { transform: "scale(0.93)", transformOrigin: "50% 0%" } : undefined}>
          {list.map((st) => <Item key={st.o.id} st={st} />)}
        </AbsoluteFill>
      </AbsoluteFill>
    </WorldContext.Provider>
  );
}

// Real numbers say whose they are.
function sourcesOf(econ: Econ | undefined, scene: Scene): string {
  const from = new Set(usedBy(econ, [scene]).sources.map((s) => s.publisher || s.title));
  return from.size ? `Source: ${[...from].slice(0, 2).join("; ")}${from.size > 2 ? " and others" : ""}` : "";
}
// Stays put while the camera moves.
export function Basis({ scene }: { scene: Scene }) {
  const econ = useContext(EconContext), { width: W, height: H } = useVideoConfig(), { t, f } = useStyle(), u = Math.min(W, H) / 1080, tall = H > W;
  const basis = useMemo(() => (scene.basis === "off" ? null : basisOf(econ, scene)), [econ, scene]), label = scene.basis === "off" ? "" : scene.basisText || (basis === "observed" ? sourcesOf(econ, scene) : basis && basisWords[basis]);
  return label ? <div data-basis style={{ position: "absolute", left: 56 * u, top: (tall ? 104 : 34) * u, padding: `${5 * u}px ${14 * u}px`, backgroundColor: t.bg, color: t.ink, fontFamily: f.text, fontWeight: 600, fontSize: 30 * u, lineHeight: 1.2, whiteSpace: "nowrap" }}>{label}</div> : null;
}

const swing = Easing.bezier(0.2, 0.8, 0.2, 1);
function Item({ st }: { st: State }) {
  const { W, H, u } = useEcon(), { place: q, show, gone, o } = st, w = q.w * W, h = q.h * H, how = o.enter === "auto" ? usual[o.kind] : o.enter;
  const still = show >= 1 && gone <= 0;
  let x = 0, y = 0, k = 1, kx = 1, turn = 0, seen = how === "draw" ? Math.min(1, st.raw * 4) : how === "none" ? 1 : Math.min(1, show * 1.6);
  if (!still) {
    if (how === "rise") y = (1 - show) * 54 * u;
    if (how === "drop") y = -(1 - show) * 0.4 * H;
    if (how === "slide") x = -(1 - show) * 0.3 * W;
    if (how === "pop") k = 0.7 + 0.3 * show;
    if (how === "flip") { kx = Math.max(0.03, Math.sin((swing(st.raw) * Math.PI) / 2)); turn = -(1 - show) * 16; }
    if (gone > 0) {
      seen *= 1 - gone;
      if (o.exit === "drop") y += gone * 0.25 * H;
      if (o.exit === "shrink") k *= 1 - gone * 0.7;
    }
  }
  const style: CSSProperties = { position: "absolute", left: q.x * W - w / 2, top: q.y * H - h / 2, width: w, height: h, opacity: q.opacity * seen };
  if (x || y || k !== 1 || kx !== 1 || turn || q.rotation) style.transform = `translate(${x}px, ${y}px) rotate(${q.rotation + turn}deg) scale(${k * kx}, ${k})`;
  const Now = draw[o.kind];
  if (!st.swap || st.p >= 1) return <div data-econ={o.id} style={style}><Now st={st} W={w} H={h} enter={st.raw} /></div>;
  // One kind of thing becomes another in the same place.
  const Was = draw[st.from.o.kind], old: State = { ...st, o: st.from.o, to: st.from, from: st.from, p: 1, swap: false }, now: State = { ...st, from: st.to, p: 1, swap: false };
  return (
    <div data-econ={o.id} style={style}>
      <div style={{ position: "absolute", inset: 0, opacity: Math.max(0, 1 - st.p * 1.6) }}><Was st={old} W={w} H={h} enter={1} /></div>
      <div style={{ position: "absolute", inset: 0, opacity: Math.min(1, Math.max(0, st.p * 1.6 - 0.6)) }}><Now st={now} W={w} H={h} enter={1} /></div>
    </div>
  );
}

// Behind everything: the paper, or a place where things can stand.
function Ground({ kind }: { kind: Scene["ground"] }) {
  const { W, H, u, look, theme, tall } = useEcon(), ink = theme.ink, faint = mixed(theme.bg, ink, 0.09), top = H * (tall ? 0.69 : 0.74), f = (n: number) => n.toFixed(1);
  const { t } = useStyle();
  if (kind === "paper" || kind === "grid") {
    const step = 60 * u, d = kind === "grid" ? Array.from({ length: Math.ceil(W / step) }, (_, i) => `M${f(i * step)} 0V${H}`).join("") + Array.from({ length: Math.ceil(H / step) }, (_, i) => `M0 ${f(i * step)}H${W}`).join("") : "";
    return (
      <AbsoluteFill style={{ backgroundColor: t.bg }}>
        <svg width={W} height={H} style={{ position: "absolute" }}>
          {d && <path d={d} stroke={faint} strokeWidth={2 * u} />}
          {behind(look.back, W, H, u).map((x, i) => { const c = x.tone === "ink" ? ink : x.tone === "accent" ? theme.accent : look.sheet; return x.as === "fill" ? <path key={i} d={x.d} fill={c} opacity={x.o} /> : <path key={i} d={x.d} fill="none" stroke={c} strokeWidth={(x.w ?? 2) * u} opacity={x.o} />; })}
        </svg>
      </AbsoluteFill>
    );
  }
  const tile = 120 * u, band = 34 * u;
  return (
    <AbsoluteFill style={{ backgroundColor: look.wall }}>
      <svg width={W} height={H} style={{ position: "absolute" }}>
        {kind === "counter" && (
          <>
            <path d={Array.from({ length: Math.ceil(top / tile) }, (_, i) => `M0 ${f(top - i * tile)}H${W}`).join("") + Array.from({ length: Math.ceil(W / tile) + 1 }, (_, i) => Array.from({ length: Math.ceil(top / tile) }, (_, j) => `M${f(i * tile + (j % 2 ? tile / 2 : 0))} ${f(top - j * tile)}v${f(-tile)}`).join("")).join("")} stroke={faint} strokeWidth={3 * u} />
            <rect y={top} width={W} height={H - top} fill={look.ground} />
            <rect y={top} width={W} height={band} fill={look.sheet} />
            <path d={Array.from({ length: Math.ceil(W / band / 2) + 1 }, (_, i) => `M${f(i * band * 2)} ${f(top + band)}h${f(band)}v${f(band)}h${f(-band)}Z`).join("")} fill={look.sheet} />
            <path d={Array.from({ length: Math.ceil(W / band / 2) + 1 }, (_, i) => `M${f(i * band * 2 + band)} ${f(top + band)}h${f(band)}v${f(band)}h${f(-band)}Z`).join("")} fill={ink} />
            <path d={`M0 ${f(top)}H${W}M0 ${f(top + band)}H${W}M0 ${f(top + band * 2)}H${W}`} stroke={ink} strokeWidth={4 * u} />
            <rect y={top + band * 2 + 2 * u} width={W} height={26 * u} fill={look.groundEdge} opacity={0.65} />
          </>
        )}
        {kind === "table" && (
          <>
            <rect y={top} width={W} height={H - top} fill={look.series[5] ?? look.ground} />
            <path d={[0.2, 0.45, 0.72].map((p) => `M0 ${f(top + (H - top) * p)}Q${f(W * 0.3)} ${f(top + (H - top) * (p - 0.06))} ${f(W * 0.55)} ${f(top + (H - top) * p)}T${W} ${f(top + (H - top) * (p + 0.02))}`).join("")} fill="none" stroke={ink} strokeWidth={3 * u} opacity={0.2} />
            <path d={`M0 ${f(top)}H${W}`} stroke={ink} strokeWidth={4 * u} />
          </>
        )}
        {kind === "street" && (
          <>
            <path d={`M0 ${f(top)}V${f(top - 130 * u)}` + Array.from({ length: 13 }, (_, i) => { const a = (W / 13) * i, hgt = [150, 260, 190, 330, 220, 170, 290, 200, 350, 240, 180, 300, 210][i] * u; return `V${f(top - hgt)}H${f(a + W / 13)}`; }).join("") + `V${f(top)}Z`} fill={faint} />
            <rect y={top} width={W} height={26 * u} fill={mixed(theme.bg, ink, 0.22)} />
            <rect y={top + 26 * u} width={W} height={H - top} fill={mixed(theme.bg, ink, 0.55)} />
            <path d={`M0 ${f(top)}H${W}M0 ${f(top + 26 * u)}H${W}`} stroke={ink} strokeWidth={4 * u} />
            <path d={`M0 ${f(top + (H - top) * 0.6)}H${W}`} stroke={look.sheet} strokeWidth={9 * u} strokeDasharray={`${70 * u} ${60 * u}`} />
          </>
        )}
      </svg>
    </AbsoluteFill>
  );
}
