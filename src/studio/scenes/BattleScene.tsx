// A battle from above: blocks for units in the old map maker's signs, moving
// phase by phase. The camera can come down to it from the map, and go back up.
import { useContext, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { DOWN, fieldAt, fieldView, focusAt, leavesAt, onField, opensAt, passes, phaseTimes, restOf, strengths, trailPoints, UP, type Battle, type Now } from "../battle";
import { playable } from "../media";
import { mapColors, mix, wordsOn } from "../palette";
import { aroundPoint, clash, place, type Box, type Places } from "../place";
import { mapSceneSchema } from "../schema";
import { widthOf } from "../type";
import { BattleGround, middlesOf } from "./BattleGround";
import { keepIn, lerp, lineThrough, marchOf, nowAt, type P } from "./labels";
import { MapScene, titleBox } from "./MapScene";
import { BehindWords, displayType, fitLine, isDark, MapBed, MapRim, Picture, progress, smooth, Strip, TitleStrips, useMount, usePortrait, useStyle, WorldBackdrop } from "./shared";

export function BattleScene({ scene }: { scene: Battle }) {
  const { t: look } = useStyle(), frame = useCurrentFrame(), { fps, width, height } = useVideoConfig(), seconds = frame / fps;
  const above = useMemo(() => (scene.coords ? mapSceneSchema.parse({ id: scene.id, type: "map", durationInSeconds: Math.min(4.2, scene.durationInSeconds), projection: "mercator", camera: "fly", focusCoords: scene.coords, zoom: 14, relief: true, water: true, borders: "none", clock: false, pins: [{ label: scene.place, coords: scene.coords, style: "burst", at: 0.7 }] }) : null), [scene.coords, scene.id, scene.durationInSeconds, scene.place]);
  if (!above) return <Field scene={scene} />;
  const open = opensAt(scene), leave = leavesAt(scene), u = progress(seconds, open - 0.95 * (open / DOWN), open, smooth) * (scene.back ? 1 - progress(seconds, leave, leave + UP * 0.6, smooth) : 1);
  return (
    <AbsoluteFill style={{ backgroundColor: look.bg, overflow: "hidden" }}>
      {u < 1 && <MapScene scene={above} previous={null} />}
      {u > 0 && (
        <AbsoluteFill style={{ opacity: Math.min(1, u * 2.4), transform: `scale(${0.04 * 25 ** u})`, transformOrigin: `${width / 2}px ${height * 0.47}px` }}><Field scene={scene} /></AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

type Tag = { name: string; more: string; w: number; h: number; size: number };
function Field({ scene }: { scene: Battle }) {
  const behind = useContext(BehindWords), { t, f } = useStyle(), frame = useCurrentFrame(), { width: W, height: H, fps } = useVideoConfig(), tall = usePortrait(), m = useMount(), low = W <= H;
  const seconds = frame / fps, view = fieldView(scene, m, W, H), times = phaseTimes(scene), k = times.findLastIndex((x) => x <= seconds);
  const inks = mapColors(t), colors = scene.sides.map((s, i) => s.color ?? inks[i % inks.length]);
  const now = fieldAt(scene, seconds), { on, back } = focusAt(scene, seconds), totals = strengths(scene, now), old = playable(scene.mediaUrl);
  const size = tall ? 31 : 32, dark = t.landSide;
  const tags = useMemo(() => new Map(scene.units.map((u): [string, Tag] => {
    // Room for the largest number it ever shows.
    const most = Math.max(...[u.men, ...scene.phases.flatMap((p) => p.moves.filter((x) => x.unit === u.id).map((x) => x.men))].filter((x) => x !== undefined)), count = Number.isFinite(most) ? most.toLocaleString("en-US") : "";
    const more = [u.commander, count].filter(Boolean).join("  ");
    const full = Math.max(u.name ? widthOf(u.name, f, size) : 0, more ? widthOf(more, f, size * 0.76) : 0), k = Math.min(1, (tall ? 330 : 400) / Math.max(1, full));
    return [u.id, { name: u.name, more: u.commander, size: size * k, w: full * k + 26, h: ((u.name ? size * 1.3 : 0) + (more ? size * 0.76 * 1.35 : 0)) * k + 8 }];
  })), [scene.units, scene.phases, f, size, tall]);
  const titleX = m.x + (t.world ? 40 : tall ? 70 : 80), titleY = m.y + (t.world ? 40 : tall ? 150 : 76), titleW = tall ? Math.min(900, m.w - 80) : 820;
  const title = titleBox({ headline: scene.headline }, f, titleX, titleY, titleW, tall);
  // What the clock and the key say, at their widest.
  const hours = [scene.opens, ...scene.phases.map((p) => p.time)], hour = hours.slice(0, k + 2).findLast((x) => x.trim()) ?? "", longest = hours.reduce((a, b) => (widthOf(b, f, 1) > widthOf(a, f, 1) ? b : a), "");
  const hourSize = longest ? fitLine(longest, f, tall ? m.w - 160 : 560, tall ? 74 : 62) : 0, hourW = longest ? widthOf(longest, f, hourSize) + 52 : 0, right = m.x + m.w - (t.world ? 40 : 70);
  const hourBox: Box | null = longest ? { r: low && tall ? W / 2 + hourW / 2 : right, l: low && tall ? W / 2 - hourW / 2 : right - hourW, t: low ? m.y + m.h * 0.875 : titleY, b: (low ? m.y + m.h * 0.875 : titleY) + hourSize * 1.55 } : null;
  const rows = scene.sides.map((s, i) => ({ name: s.name, i, total: totals[i] })).filter((r) => r.name.trim()), rowH = tall ? 58 : 46, rowSize = tall ? 36 : 29;
  const keyW = Math.min(tall ? 620 : 520, Math.max(0, ...rows.map((r) => widthOf(r.name, f, rowSize) + (r.total === null ? 0 : widthOf("0,000,000", f, rowSize)))) + 110), keyB = low && !tall ? m.y + m.h * 0.96 : tall ? (hourBox ? hourBox.t - 24 : m.y + m.h * 0.94) : Math.min(m.y + m.h - 40, H * 0.845);
  // The key goes to the other corner when a unit ever stands in this one.
  const under = (l: number) => [...scene.units, ...scene.phases.flatMap((p) => p.moves)].some((p) => { const [x, y] = onField(view, [p.x, p.y]); return x > l - 70 && x < l + keyW + 70 && y > keyB - rows.length * rowH - 80; });
  const other = m.x + m.w - 40 - keyW, keyL = !low && under(m.x + 40) && !under(other) ? other : m.x + 40;
  const keyBox: Box | null = rows.length ? { l: keyL, r: keyL + keyW, t: keyB - rows.length * rowH - 22, b: keyB } : null;
  // The line that says what is happening, at its longest.
  const says = scene.phases.map((p) => p.title.trim()).filter(Boolean), sayW = Math.min(titleW, Math.max(0, ...says.map((x) => widthOf(x, f, tall ? 52 : 42))) + 50), sayY = (title?.b ?? titleY - 10) + 10, sayBox: Box | null = says.length ? { l: titleX, r: titleX + sayW, t: sayY, b: sayY + (tall ? 90 : 76) } : null;
  const wide = (n: Pick<Now, "unit" | "men">) => { const full = n.unit.men; return n.unit.w * 1600 * view.k * (full && n.men !== undefined ? Math.max(0.45, Math.sqrt(Math.min(1.6, n.men / full))) : 1); };

  // Every phase has its places for the names, and they glide from one to the next.
  const shots = useMemo(() => {
    let before: Places | undefined;
    const lands: { g: Battle["ground"][number]; at: P }[] = [], ever: Box[] = [];
    const boxOf = (n: Now): Box => { const [x, y] = onField(view, [n.x, n.y]), r = (n.unit.w * 1600 * view.k) / 2, a = (n.angle * Math.PI) / 180, bw = Math.abs(Math.cos(a)) * r + Math.abs(Math.sin(a)) * r * 0.45 + 8, bh = Math.abs(Math.sin(a)) * r + Math.abs(Math.cos(a)) * r * 0.45 + 8; return { l: x - bw, r: x + bw, t: y - bh, b: y + bh }; };
    const fixed = [title, sayBox, hourBox, keyBox, { l: W * 0.12, r: W * 0.88, t: H * 0.87, b: H }].filter((b): b is Box => !!b), edge: Box = { l: m.x + 14, r: m.x + m.w - 14, t: m.y + 14, b: m.y + m.h - 14 };
    const list = [-1, ...times.map((_, i) => i)].map((p) => {
      const here = fieldAt(scene, restOf(scene, p)).filter((n) => n.show > 0 && n.status !== "gone"), boxes = here.map(boxOf);
      ever.push(...boxes);
      const items = here.flatMap((n, i) => { const g = tags.get(n.unit.id)!; if (g.h <= 10) return [];
        const all = aroundPoint(boxes[i], g.w, g.h, n.x < 0.5), others = boxes.filter((_, j) => j !== i), never = all.map((c) => passes(onField(view, [n.x, n.y]), [(c.l + c.r) / 2, (c.t + c.b) / 2], others));
        return [{ key: n.unit.id, near: 1.3, choices: all, never }]; });
      before = place(items, [...fixed, ...boxes], edge, before);
      const by = new Map<string, P>(), off = new Set<string>();
      for (const it of items) { const b = it.choices[before.get(it.key)!], n = here.find((x) => x.unit.id === it.key)!, [x, y] = onField(view, [n.x, n.y]); by.set(it.key, [(b.l + b.r) / 2 - x, (b.t + b.b) / 2 - y]);
        ever.push(b); const own = boxOf(n); if (Math.max(b.l - own.r, own.l - b.r, b.t - own.b, own.t - b.b) > 26) off.add(it.key); }
      return { from: p < 0 ? 0 : times[p], by, off };
    });
    // The ground's own names stay clear of everywhere the units go.
    const named = scene.ground.filter((g) => g.label.trim()), items = named.map((g, i) => { const w = widthOf(g.label, f, size * 0.9) + 16, h = size * 1.3, spots = middlesOf(g).map((p) => onField(view, p)); return { key: `${i}`, choices: spots.flatMap(([x, y]) => [[0, 0], [0, 1.4], [0, -1.4], [0.6, 0], [-0.6, 0], [0, 2.6], [0, -2.6], [0.9, 1.4], [-0.9, 1.4], [0.9, -1.4], [-0.9, -1.4]].map(([a, b]) => ({ l: x + a * w - w / 2, r: x + a * w + w / 2, t: y + b * h - h / 2, b: y + b * h + h / 2 }))) }; });
    const got = place(items, [...fixed, ...ever], edge);
    items.forEach((it, i) => { const b = it.choices[got.get(it.key)!]; if (ever.every((e) => !clash(b, e)) && b.l > m.x && b.r < m.x + m.w && b.t > m.y && b.b < m.y + m.h) lands.push({ g: named[i], at: [(b.l + b.r) / 2, (b.t + b.b) / 2] }); });
    return { list, lands };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the boxes follow from the scene, the style and the size of the frame
  }, [scene, f, W, H, m.x, m.y, m.w, m.h, tags, keyL]);
  const clip = t.world ? { clipPath: `inset(${m.y}px ${W - m.x - m.w}px ${H - m.y - m.h}px ${m.x}px)` } : {}, faded = (id: string) => (back > 0 && !on.has(id) ? 1 - 0.74 * back : 1);
  const event = k >= 0 ? scene.phases[k].title.trim() : "", ground = isDark(t.land) ? "#FFFFFF" : dark;
  return (
    <AbsoluteFill style={{ backgroundColor: t.land }}>
      {t.world && <WorldBackdrop />}
      <MapBed {...m} />
      <div style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, backgroundColor: t.land, opacity: t.world === "journal" ? 0.55 : 1 }} />
      {old && scene.mapShown > 0 && (
        <div style={{ position: "absolute", inset: 0, ...clip }}>
          <div style={{ position: "absolute", left: view.x, top: view.y, width: 1600 * view.k, height: 900 * view.k, opacity: scene.mapShown }}><Picture src={old} type={scene.mediaType} fit="contain" /></div>
        </div>
      )}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, ...clip }}>
        <g transform={`matrix(${view.k} 0 0 ${view.k} ${view.x} ${view.y})`} opacity={1 - back * 0.35}><BattleGround ground={scene.ground} look={{ land: t.land, sea: t.ocean, shore: t.waterline, ink: dark }} /></g>
        {now.map((n) => {
          const l = n.trail && n.trail.fade > 0 && n.trail.u > 0.02 && n.show > 0 ? lineThrough(trailPoints(n.trail).map((p) => onField(view, p))) : null;
          return l && <path key={n.unit.id} d={marchOf(l, n.trail!.u)} fill={mix(t.land, colors[n.unit.side] ?? inks[0], n.status === "breaks" ? 0.3 : 0.6)} stroke={dark} strokeOpacity={0.6} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" opacity={0.75 * n.trail!.fade * faded(n.unit.id)} />;
        })}
        {now.map((n) => {
          const by = nowAt(shots.list, seconds, (s) => (s.off.has(n.unit.id) ? s.by.get(n.unit.id) : undefined), (_, b) => b), s = shots.list.findLast((x) => x.from <= seconds), [x, y] = onField(view, [n.x, n.y]);
          return by && s?.off.has(n.unit.id) && <path key={n.unit.id} d={`M${x} ${y}L${x + by[0]} ${y + by[1]}`} stroke={colors[n.unit.side] ?? inks[0]} strokeWidth={4} opacity={n.show * faded(n.unit.id) * progress(seconds, s.from + 0.5, s.from + 0.8)} />;
        })}
        {[...now].sort((a, b) => Number(on.has(a.unit.id)) - Number(on.has(b.unit.id))).map((n) => <Block key={n.unit.id} n={n} at={onField(view, [n.x, n.y])} w={wide(n)} color={colors[n.unit.side] ?? inks[0]} dark={dark} land={t.land} alert={t.alert} frame={frame} seen={faded(n.unit.id)} />)}
      </svg>
      {t.world && <MapRim {...m} lamp={tall} />}
      {behind}
      {shots.lands.map(({ g, at }, i) => <div key={i} style={{ position: "absolute", left: at[0], top: at[1], transform: "translate(-50%, -50%)", whiteSpace: "nowrap", fontFamily: f.text, fontStyle: "italic", fontWeight: 600, fontSize: size * 0.9, color: ground, opacity: 0.92 * (1 - back * 0.5), padding: "0 8px", backgroundColor: t.land }}>{g.label}</div>)}
      {now.map((n) => {
        const g = tags.get(n.unit.id)!, by = g.h > 10 ? nowAt(shots.list, seconds, (s) => s.by.get(n.unit.id), (a, b, u) => lerp(a, b, u)) : null, seen = n.show * (n.status === "gone" ? 1 - n.turn : 1) * faded(n.unit.id), c = colors[n.unit.side] ?? inks[0], [x, y] = onField(view, [n.x, n.y]);
        if (!by || seen <= 0.02) return null;
        const tag = keepIn([x + by[0], y + by[1]], g.w, g.h, m), more = [g.more, n.men === undefined ? "" : n.men.toLocaleString("en-US")].filter(Boolean).join("  ");
        return (
          <div key={n.unit.id} style={{ position: "absolute", left: tag.at[0] - g.w / 2, top: tag.at[1] - g.h / 2, width: g.w, height: g.h, boxSizing: "border-box", padding: "3px 0", textAlign: "center", whiteSpace: "nowrap", opacity: seen, backgroundColor: t.card, color: t.onCard, borderBottom: `5px solid ${c}`, fontFamily: f.text }}>
            {g.name && <div style={{ fontWeight: 700, fontSize: g.size, lineHeight: 1.24 }}>{g.name}</div>}
            {more && <div style={{ fontWeight: 600, fontSize: g.size * 0.76, lineHeight: 1.24, color: t.cardMuted }}>{more}</div>}
          </div>
        );
      })}
      {keyBox && (
        <div style={{ position: "absolute", left: keyBox.l, top: keyBox.t, width: keyW, padding: "11px 20px", boxSizing: "border-box", backgroundColor: t.card, color: t.onCard, opacity: progress(frame, 8, 20), fontFamily: f.text, fontWeight: 700, boxShadow: "0 6px 14px rgba(20,8,0,0.35)" }}>
          {rows.map((r) => (
            <div key={r.i} style={{ display: "flex", alignItems: "center", height: rowH, fontSize: Math.min(rowSize, ((keyW - 110) / Math.max(1, widthOf(r.name, f, 1) + (r.total === null ? 0 : widthOf("0,000,000", f, 1))))), whiteSpace: "nowrap" }}>
              <div style={{ width: 34, height: 20, marginRight: 14, backgroundColor: colors[r.i], border: `3px solid ${t.onCard}` }} />
              <div style={{ flex: "1 1 0" }}>{r.name}</div>
              {r.total !== null && <div>{r.total.toLocaleString("en-US")}</div>}
            </div>
          ))}
        </div>
      )}
      {hourBox && hour && <div style={{ position: "absolute", left: hourBox.l, top: hourBox.t, width: hourW, textAlign: "center", opacity: progress(frame, 6, 18), backgroundColor: t.card, color: t.onCard, boxShadow: `0 8px 0 ${t.accent}`, padding: "4px 0 10px", whiteSpace: "nowrap", ...displayType(f, hourSize) }}>{hour}</div>}
      <TitleStrips headline={scene.headline} w={titleW} style={{ position: "absolute", left: titleX, top: titleY }} />
      {event && <div key={k} style={{ position: "absolute", left: titleX, top: sayY, width: titleW }}><Strip start={times[k] * fps + 2} kind="accent" fit={[titleW, tall ? 130 : 110, tall ? 52 : 42]}>{event}</Strip></div>}
    </AbsoluteFill>
  );
}

const signs = (kind: Now["unit"]["kind"], w: number, d: number) => {
  const [a, b] = [w / 2, d / 2], r = d * 0.24;
  return kind === "foot" ? `M${-a} ${-b}L${a} ${b}M${-a} ${b}L${a} ${-b}` : kind === "horse" ? `M${-a} ${b}L${a} ${-b}` : kind === "tanks" ? `M${-a * 0.42} ${-r}H${a * 0.42}A${r} ${r} 0 0 1 ${a * 0.42} ${r}H${-a * 0.42}A${r} ${r} 0 0 1 ${-a * 0.42} ${-r}Z` : kind === "command" ? `M${-a * 0.12} ${b * 0.62}V${-b * 0.62}H${a * 0.34}L${a * 0.2} ${-b * 0.24}L${a * 0.34} ${b * 0.1}H${-a * 0.12}` : "";
};
// A unit: a block with a heavy front, or the outline of what sails and flies.
function Block({ n, at, w, color, dark, land, alert, frame, seen }: { n: Now; at: P; w: number; color: string; dark: string; land: string; alert: string; frame: number; seen: number }) {
  const { unit, status, was, turn, show } = n;
  if (show <= 0) return null;
  const is = (s: Now["status"]) => (status === s ? turn : was === s ? 1 - turn : 0), broken = is("breaks"), gone = is("gone"), fights = is("fights");
  const d = w * (unit.kind === "guns" || unit.kind === "command" ? 0.62 : 0.4), solid = unit.sure ? 1 : 0.5, ink = wordsOn(color), fill = broken > 0 ? mix(land, color, 1 - broken * 0.55) : color, line = Math.max(3, Math.min(6, w * 0.035)), dash = unit.sure ? undefined : `${line * 3} ${line * 2.4}`;
  const shape = unit.kind === "ships" ? `M0 ${-w * 0.5}C${w * 0.26} ${-w * 0.2} ${w * 0.2} ${w * 0.3} ${w * 0.13} ${w * 0.42}H${-w * 0.13}C${-w * 0.2} ${w * 0.3} ${-w * 0.26} ${-w * 0.2} 0 ${-w * 0.5}Z`
    : unit.kind === "planes" ? `M0 ${-w * 0.42}L${w * 0.08} ${-w * 0.12}L${w * 0.5} ${w * 0.12}V${w * 0.22}L${w * 0.08} ${w * 0.14}L${w * 0.05} ${w * 0.32}L${w * 0.16} ${w * 0.42}H${-w * 0.16}L${-w * 0.05} ${w * 0.32}L${-w * 0.08} ${w * 0.14}L${-w * 0.5} ${w * 0.22}V${w * 0.12}L${-w * 0.08} ${-w * 0.12}Z` : "";
  const front = unit.kind === "ships" ? w * 0.5 : unit.kind === "planes" ? w * 0.42 : d / 2, beat = 1 + Math.sin(frame / 4.5) * 0.12;
  return (
    <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${n.angle.toFixed(1)}) scale(${(0.7 + 0.3 * show).toFixed(3)})`} opacity={show * seen * (1 - gone * 0.72)}>
      {shape ? <path d={shape} fill={fill} fillOpacity={solid} stroke={dark} strokeWidth={line} strokeDasharray={dash} strokeLinejoin="round" /> : broken > 0 ? (
        // It comes apart: three pieces, each going its own way.
        [-1, 0, 1].map((i) => <g key={i} transform={`translate(${i * (w / 3) * (1 + broken * 0.22)} ${broken * d * (i ? 0.16 : 0.42)}) rotate(${broken * [-17, 7, 21][i + 1]})`}><rect x={-w / 6} y={-d / 2} width={w / 3} height={d} fill={fill} stroke={dark} strokeWidth={line} strokeDasharray={`${line * 3} ${line * 2.4}`} /></g>)
      ) : (
        <>
          <rect x={-w / 2} y={-d / 2} width={w} height={d} fill={fill} fillOpacity={solid} stroke={dark} strokeWidth={line} strokeDasharray={dash} strokeLinejoin="round" />
          {unit.kind === "guns" ? <circle cx={0} cy={d * 0.06} r={d * 0.2} fill={ink} /> : <path d={signs(unit.kind, w - line, d - line)} fill={unit.kind === "command" ? ink : "none"} stroke={ink} strokeOpacity={0.85} strokeWidth={line * 0.75} strokeLinejoin="round" />}
          <rect x={-w / 2} y={-d / 2 - line * 0.5} width={w} height={line * 1.9} fill={dark} fillOpacity={solid} />
        </>
      )}
      {fights > 0 && broken === 0 && <path transform={`translate(0 ${(-front - w * 0.1).toFixed(1)}) scale(${(fights * beat).toFixed(3)}) rotate(${frame * 0.8})`} d={"M" + Array.from({ length: 16 }, (_, i) => { const r = (i % 2 ? 0.055 : 0.135) * Math.max(80, w), a = (i / 16) * Math.PI * 2; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join("L") + "Z"} fill={alert} stroke={dark} strokeWidth={line * 0.8} strokeLinejoin="round" />}
      {gone > 0 && <path d={`M${-w * 0.3} ${-w * 0.3}L${w * 0.3} ${w * 0.3}M${-w * 0.3} ${w * 0.3}L${w * 0.3} ${-w * 0.3}`} stroke={dark} strokeWidth={line * 2.2} strokeLinecap="round" opacity={gone} />}
    </g>
  );
}
