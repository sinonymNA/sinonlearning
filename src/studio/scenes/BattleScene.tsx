// A battle for people who know nothing about battles. First who is fighting
// and why, then one thing at a time in plain words, with the camera and the
// names only on whoever is doing it, and at the end who won.
import { useContext, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { DOWN, endsAt, fieldAt, fieldView, focusAt, leavesAt, modelled, onField, opensAt, passes, phaseTimes, restOf, strengths, trailPoints, UP, vesselOf, viewAt, type Battle, type FieldView, type Now } from "../battle";
import { playable } from "../media";
import { mapColors, mix, wordsOn } from "../palette";
import { aroundPoint, clash, place, type Box, type Places } from "../place";
import { mapSceneSchema } from "../schema";
import { fitSize, linesOf, smallWidth, widthOf } from "../type";
import { FLOOR } from "../upright";
import { BattleGround, middlesOf } from "./BattleGround";
import { FieldModel, useModel } from "./FieldModel";
import { crowdOf, reachOf } from "../ranks";
import { landOf } from "../terrain";
import { keepIn, lerp, lineThrough, marchOf, nowAt, type P } from "./labels";
import { MapScene } from "./MapScene";
import { BehindWords, isDark, MapBed, MapRim, Picture, progress, smooth, Strip, useMount, usePortrait, useStyle, WorldBackdrop } from "./shared";
import { roomOf, Troop } from "./Troops";

export function BattleScene({ scene }: { scene: Battle }) {
  useModel(modelled(scene)); // awake before the camera comes down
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

type Shot = { from: number; by: Map<string, P>; off: Set<string>; flags: Map<string, P>; lands: { g: Battle["ground"][number]; at: P }[] };
type Tag = { name: string; more: string; w: number; h: number; size: number };
function Field({ scene }: { scene: Battle }) {
  const model = modelled(scene), built = useModel(model);
  const behind = useContext(BehindWords), { t, f } = useStyle(), frame = useCurrentFrame(), { width: W, height: H, fps } = useVideoConfig(), tall = usePortrait(), m = useMount(), low = W <= H;
  const seconds = frame / fps, base = useMemo(() => fieldView(scene, m, W, H), [scene, m, W, H]), view = viewAt(scene, seconds, m, W, H, base), times = phaseTimes(scene), end = endsAt(scene), n = scene.phases.length;
  // Where the story is: -1 before it begins, then each phase, then who won.
  const k = end !== null && seconds >= end ? n : times.findLastIndex((x) => x <= seconds);
  const inks = mapColors(t), colors = scene.sides.map((s, i) => s.color ?? inks[i % inks.length]);
  const now = fieldAt(scene, seconds), { on, back } = focusAt(scene, seconds), totals = strengths(scene, now), old = playable(scene.mediaUrl);
  const size = tall ? 35 : 36, grain = Math.min(1.8, Math.max(1.1, 1.2 / base.k)), dark = t.landSide;
  const tags = useMemo(() => new Map(scene.units.map((u): [string, Tag] => {
    // Room for the largest number it ever shows.
    const most = Math.max(...[u.men, ...scene.phases.flatMap((p) => p.moves.filter((x) => x.unit === u.id).map((x) => x.men))].filter((x) => x !== undefined)), count = Number.isFinite(most) ? most.toLocaleString("en-US") : "";
    const more = [u.commander && `led by ${u.commander}`, count].filter(Boolean).join("  ");
    const full = Math.max(u.name ? smallWidth(u.name, f, size) : 0, more ? smallWidth(more, f, size * 0.76) : 0), k = Math.min(1, (tall ? 330 : 400) / Math.max(1, full));
    return [u.id, { name: u.name, more: u.commander && `led by ${u.commander}`, size: size * k, w: full * k + 32, h: ((u.name ? size * 1.3 : 0) + (more ? size * 0.76 * 1.35 : 0)) * k + 8 }];
  })), [scene.units, scene.phases, f, size, tall]);
  const titleX = m.x + (t.world ? 40 : tall ? 70 : 80), titleY = m.y + (t.world ? 34 : tall ? 150 : 70), titleW = tall ? Math.min(900, m.w - 80) : low ? m.w - 80 : Math.min(1120, m.w * 0.64);
  // What the card says at each point of the story, and the room that takes.
  const tellings = useMemo(() => {
    const card = (time: string, big: string, small: string, plain: boolean) => {
      let y = titleY, wide = 0;
      const parts = ([[time, "accent", tall ? 60 : 52, tall ? 42 : 36], [big, "card", tall ? 230 : low && !plain ? 100 : 150, plain ? (tall ? 66 : 58) : tall ? 104 : low ? 68 : 88], [small, plain ? "accent" : "card", tall ? 210 : 120, tall ? 50 : low ? 34 : 42]] as const).filter(([x]) => x.trim()).map(([text, kind, h, max]) => {
        const size = fitSize(text, f, titleW, h, max, 0.96), lines = linesOf(text, f, titleW - size * 0.96, size).map((l) => { const all = text.split(/\s+/).filter(Boolean); return l.map((i) => all[i]).join(" "); }), at = y;
        y += lines.length * size * 1.12 + size * 0.42 + 8; wide = Math.max(wide, ...lines.map((l) => widthOf(l, f, size) + size));
        return { text, kind, fit: [titleW, h, max] as [number, number, number], y: at };
      });
      return { parts, box: parts.length ? { l: titleX, r: titleX + Math.min(titleW, wide), t: titleY, b: y } : null };
    };
    return [card(scene.opens, scene.headline ?? "", scene.intro, false), ...scene.phases.map((p) => card(p.time, p.title, "", true)), card("", scene.outcome, scene.outcomeNote, false)];
  }, [scene.opens, scene.headline, scene.intro, scene.phases, scene.outcome, scene.outcomeNote, f, titleX, titleY, titleW, tall, low]);
  const rows = scene.sides.map((s, i) => ({ name: s.name, i, total: totals[i] })).filter((r) => r.name.trim()), rowH = tall ? 54 : 44, rowSize = tall ? 34 : 28;
  const keyW = Math.min(tall ? 620 : 520, Math.max(0, ...rows.map((r) => smallWidth(r.name, f, rowSize) + (r.total === null ? 0 : smallWidth("0,000,000", f, rowSize)))) + 110), keyB = low && !tall ? m.y + m.h * 0.96 : tall ? m.y + m.h * 0.94 : 0;
  const rests = useMemo(() => [-1, ...scene.phases.map((_, i) => i)].map((p) => { const at = restOf(scene, p); return { p, v: viewAt(scene, at, m, W, H, base), eyes: new Set(scene.phases[p]?.focus ?? []), here: fieldAt(scene, at).filter((n) => n.show > 0) }; }), [scene, m, W, H, base]);
  const keyL = low ? m.x + 40 : m.x + m.w - 44 - keyW, keyH = rows.length * rowH + 22, keyT = !low ? titleY : tall && keyB - keyH < 1716 ? FLOOR - keyH : keyB - keyH, // clear of the captions
    keyBox: Box | null = rows.length ? { l: keyL, r: keyL + keyW, t: keyT, b: keyT + keyH } : null;
  const wide = (n: Pick<Now, "unit" | "men">) => { const full = n.unit.men; return n.unit.w * 1600 * view.k * (scene.troops === "blocks" && full && n.men !== undefined ? Math.max(0.45, Math.sqrt(Math.min(1.6, n.men / full))) : 1); };

  const banners = scene.sides.map((x) => { const a = tall ? 48 : low ? 36 : 46, most = tall ? 400 : 430, full = Math.max(smallWidth(x.name, f, a), smallWidth(x.note, f, a * 0.62)), g = Math.min(1, most / Math.max(1, full)) * a; return { size: g, w: (full * g) / a + 44, h: g * 1.25 + (x.note.trim() ? g * 0.62 * 1.3 : 0) + 18 }; });
  const x0 = (n: Now, v: FieldView) => onField(v, [n.x, n.y])[0];
  // Every phase has its places for the names, and they glide from one to the next.
  const shots = useMemo(() => {
    let before: Places | undefined;
    const boxOf = (n: Now, v: FieldView): Box => {
      if (v.tilt) {
        // The corners of the ranks on the ground, and the heads and flag above them.
        const [rw, rd] = reachOf(n.unit, crowdOf(scene, W, H)), a = (n.angle * Math.PI) / 180, [s, c] = [Math.sin(a), Math.cos(a)], fly = n.unit.kind === "planes" ? 95 : 0, tall = n.unit.kind === "ships" ? n.unit.w * 700 * (vesselOf(scene, n.unit) === "carrier" ? 0.2 : 0.5) : n.unit.kind === "planes" ? 20 : 34;
        const pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([p, q]) => [fly, fly + tall].map((up) => onField(v, [n.x + (c * p * rw - s * q * rd) / 1600, n.y + (s * p * rw + c * q * rd) / 900], up)));
        return { l: Math.min(...pts.map((p) => p[0])) - 6, r: Math.max(...pts.map((p) => p[0])) + 6, t: Math.min(...pts.map((p) => p[1])) - 6, b: Math.max(...pts.map((p) => p[1])) + 6 };
      }
      const [x, y] = onField(v, [n.x, n.y]), q = roomOf(n, grain), more = n.status === "fights" ? 12 : 0; return { l: x - (q.l + more) * v.k, r: x + (q.r + more) * v.k, t: y - (q.t + more) * v.k, b: y + (q.b + more) * v.k }; };
    const sides = scene.sides.some((x) => x.name.trim());
    const always = [{ l: W * 0.12, r: W * 0.88, t: H * 0.87, b: H }], edge: Box = { l: m.x + 14, r: m.x + m.w - 14, t: m.y + 14, b: m.y + m.h - 14 };
    const list: Shot[] = rests.map(({ p, v, eyes, here: all }) => {
      const fixed = [...always, tellings[p + 1].box, p < 0 && sides ? null : keyBox].filter((b): b is Box => !!b);
      const fell = new Set((scene.phases[p]?.moves ?? []).filter((x) => x.status === "gone").map((x) => x.unit)), here = all.filter((n) => (n.status !== "gone" || fell.has(n.unit.id)) && (!eyes.size || eyes.has(n.unit.id))), boxes = here.map((n) => boxOf(n, v)), movers = scene.phases[p]?.moves.map((x) => x.unit) ?? [], busy = eyes.size ? movers.filter((id) => eyes.has(id)) : movers, named = (id: string) => (p < 0 ? !sides : busy.length ? busy.includes(id) : !eyes.size || eyes.has(id)); // only who is doing something
      const items = here.flatMap((n, i) => { const g = tags.get(n.unit.id)!; if (g.h <= 10 || !named(n.unit.id)) return [];
        const all = aroundPoint(boxes[i], g.w, g.h, x0(n, v) < W / 2), others = boxes.filter((_, j) => j !== i), never = all.map((c) => passes(onField(v, [n.x, n.y]), [(c.l + c.r) / 2, (c.t + c.b) / 2], others));
        return [{ key: n.unit.id, near: 1.3, choices: all, never }]; });
      // Before it begins: whose army is whose, in large letters.
      const armies = p < 0 && sides ? scene.sides.flatMap((x, i) => { const own = boxes.filter((_, j) => here[j].unit.side === i), foes = boxes.filter((_, j) => here[j].unit.side !== i), g = banners[i], far = (b: Box, all: Box[]) => Math.min(...all.map((q) => Math.hypot(Math.max(0, b.l - q.r, q.l - b.r), Math.max(0, b.t - q.b, q.t - b.b)))); if (!own.length || !x.name.trim()) return [];
        const all: Box = { l: Math.min(...own.map((q) => q.l)), r: Math.max(...own.map((q) => q.r)), t: Math.min(...own.map((q) => q.t)), b: Math.max(...own.map((q) => q.b)) };
        // Never nearer to the other army than to its own.
        const choices = [...aroundPoint(all, g.w, g.h, (all.l + all.r) / 2 < W / 2), ...own.flatMap((q) => aroundPoint(q, g.w, g.h, (q.l + q.r) / 2 < W / 2).slice(0, 8))];
        return [{ key: `side${i}`, choices, near: 0.5, never: choices.map((c) => foes.length > 0 && far(c, own) + 12 > far(c, foes)) }]; }) : [];
      const seats = armies.length ? place(armies, [...fixed, ...boxes], edge) : new Map<string, number>(), flags = new Map(armies.map((a) => { const b = a.choices[seats.get(a.key)!]; return [a.key, [(b.l + b.r) / 2, (b.t + b.b) / 2] as P]; }));
      before = place(items, [...fixed, ...boxes], edge, before);
      const by = new Map<string, P>(), off = new Set<string>(), taken: Box[] = [...fixed, ...boxes];
      for (const it of items) { const b = it.choices[before.get(it.key)!], n = here.find((x) => x.unit.id === it.key)!, [x, y] = onField(v, [n.x, n.y]); by.set(it.key, [(b.l + b.r) / 2 - x, (b.t + b.b) / 2 - y]);
        taken.push(b); const own = boxOf(n, v); if (Math.max(b.l - own.r, own.l - b.r, b.t - own.b, own.t - b.b) > 26) off.add(it.key); }
      for (const a of armies) taken.push(a.choices[seats.get(a.key)!]);
      // The ground's own names go where nothing else is, when they are talked about.
      const talk = scene.phases[p]?.title.toLowerCase() ?? "", told = (label: string) => !talk || label.toLowerCase().split(/\s+/).some((w) => w.length > 3 && talk.includes(w.replace(/s$/, "")));
      const named2 = scene.ground.filter((g) => g.label.trim() && told(g.label)).map((g, i) => { const w = smallWidth(g.label, f, size * 0.9) + 20, h = size * 1.3; return { g, key: `${i}`, choices: middlesOf(g).map((q) => onField(v, q)).flatMap(([x, y]) => [[0, 0], [0.62, 0], [-0.62, 0], [0, 1.4], [0, -1.4], [0, 2.6], [0, -2.6], [0.9, 1.4], [-0.9, 1.4], [0.9, -1.4], [-0.9, -1.4]].map(([a, b]) => ({ l: x + a * w - w / 2, r: x + a * w + w / 2, t: y + b * h - h / 2, b: y + b * h + h / 2 }))) }; });
      taken.push(...all.map((n) => boxOf(n, v)));
      const got = place(named2, taken, edge), lands = named2.flatMap(({ g, key, choices }) => { const b = choices[got.get(key)!]; return taken.every((e) => !clash(b, e)) && b.l > m.x && b.r < m.x + m.w && b.t > m.y && b.b < m.y + m.h ? [{ g, at: [(b.l + b.r) / 2, (b.t + b.b) / 2] as P }] : []; });
      return { from: p < 0 ? 0 : times[p], by, off, flags, lands };
    });
    if (end !== null) list.push({ from: end, by: new Map(), off: new Set(), flags: new Map(), lands: [] });
    return { list };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the boxes follow from the scene, the style and the size of the frame
  }, [scene, f, W, H, m.x, m.y, m.w, m.h, tags, keyL, keyT, rests, tellings]);
  const clip = t.world ? { clipPath: `inset(${m.y}px ${W - m.x - m.w}px ${H - m.y - m.h}px ${m.x}px)` } : {}, faded = (id: string) => (back > 0 && !on.has(id) ? 1 - 0.55 * back : 1), which = shots.list.findLastIndex((x) => x.from <= seconds), shot = shots.list[which];
  // A name is there while its owner is the one we are talking about.
  const named = (id: string) => { const is = shot.by.has(id), was = !!shots.list[which - 1]?.by.has(id), u = progress(seconds, shot.from + 0.1, shot.from + 0.5); return is && (was || !which) ? 1 : is ? u : was ? 1 - u : 0; };
  const ground = isDark(t.land) ? "#FFFFFF" : dark;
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
      {built && view.tilt && <FieldModel scene={scene} seconds={seconds} view={view} colors={colors} tone={t.land} grey={t.world === "newsreel"} clip={clip.clipPath} />}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, ...clip }}>
        {!model && <g transform={`matrix(${view.k} 0 0 ${view.k} ${view.x} ${view.y})`} ><BattleGround ground={scene.ground} look={{ land: t.land, sea: t.ocean, shore: t.waterline, ink: dark }} /></g>}
        {!model && now.map((n) => {
          const l = n.trail && n.trail.fade > 0 && n.trail.u > 0.02 && n.show > 0 ? lineThrough(trailPoints(n.trail).map((p) => onField(view, p))) : null;
          return l && <path key={n.unit.id} d={marchOf(l, n.trail!.u)} fill={mix(t.land, colors[n.unit.side] ?? inks[0], n.status === "breaks" ? 0.3 : 0.6)} stroke={dark} strokeOpacity={0.6} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" opacity={0.75 * n.trail!.fade * (back > 0 && !on.has(n.unit.id) ? 1 - back : 1) * faded(n.unit.id)} />;
        })}
        {now.map((n) => {
          const by = shot.off.has(n.unit.id) ? shot.by.get(n.unit.id) : undefined, [x, y] = onField(view, [n.x, n.y]);
          return by && <path key={n.unit.id} d={`M${x} ${y}L${x + by[0]} ${y + by[1]}`} stroke={colors[n.unit.side] ?? inks[0]} strokeWidth={4} opacity={n.show * named(n.unit.id) * progress(seconds, shot.from + 0.5, shot.from + 0.8)} />;
        })}
        {!model && [...now].sort((a, b) => Number(on.has(a.unit.id)) - Number(on.has(b.unit.id)) || a.y - b.y).map((n) => {
          const own = { n, at: onField(view, [n.x, n.y]), color: colors[n.unit.side] ?? inks[0], dark, land: t.land, alert: t.alert, frame, seen: faded(n.unit.id) };
          return scene.troops === "men" ? <Troop key={n.unit.id} {...own} field={landOf(scene.ground)} k={view.k} grain={grain} dress={scene.dress} /> : <Block key={n.unit.id} {...own} w={wide(n)} />;
        })}
      </svg>
      {t.world && <MapRim {...m} lamp={tall} />}
      {behind}
      {shot.lands.map(({ g, at }, i) => <div key={i} style={{ position: "absolute", left: at[0], top: at[1], transform: "translate(-50%, -50%)", whiteSpace: "nowrap", fontFamily: f.text, fontStyle: "italic", fontWeight: 600, fontSize: size * 0.9, borderRadius: 6, color: ground, opacity: 0.92 * progress(seconds, which ? shot.from + 0.9 : opensAt(scene) + 0.2, which ? shot.from + 1.3 : opensAt(scene) + 0.6) * (shots.list[which + 1] ? 1 - progress(seconds, shots.list[which + 1].from - 0.25, shots.list[which + 1].from) : 1), padding: "0 8px", backgroundColor: t.land }}>{g.label}</div>)}
      {now.map((n) => {
        // A name that changes sides fades and comes back there: gliding, it would cross its own men.
        let dip = 1;
        const g = tags.get(n.unit.id)!, by = g.h > 10 ? nowAt(shots.list, seconds, (s) => s.by.get(n.unit.id), (a, b, u) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 70) return lerp(a, b, u); dip = Math.abs(2 * u - 1); return u < 0.5 ? a : b; }) : null, seen = n.show * named(n.unit.id) * dip, c = colors[n.unit.side] ?? inks[0], [x, y] = onField(view, [n.x, n.y]);
        if (!by || seen <= 0.02) return null;
        const tag = keepIn([x + by[0], y + by[1]], g.w, g.h, m), more = [g.more, n.men === undefined ? "" : n.men.toLocaleString("en-US")].filter(Boolean).join("  ");
        return (
          <div key={n.unit.id} style={{ position: "absolute", left: tag.at[0] - g.w / 2, top: tag.at[1] - g.h / 2, width: g.w, height: g.h, boxSizing: "border-box", padding: "3px 0", textAlign: "center", whiteSpace: "nowrap", opacity: seen, backgroundColor: c, color: wordsOn(c), borderRadius: 8, boxShadow: "0 4px 9px rgba(20,8,0,0.4)", fontFamily: f.text }}>
            {g.name && <div style={{ fontWeight: 700, fontSize: g.size, lineHeight: 1.24 }}>{g.name}</div>}
            {more && <div style={{ fontWeight: 600, fontSize: g.size * 0.76, lineHeight: 1.24 }}>{more}</div>}
          </div>
        );
      })}
      {shots.list[0].flags.size > 0 && which < 2 && scene.sides.map((x, i) => {
        const q = shots.list[0].flags.get(`side${i}`), g = banners[i], c = colors[i], up = progress(seconds, opensAt(scene) + 0.5 + i * 0.7, opensAt(scene) + 0.9 + i * 0.7, smooth), gone = shots.list[1] ? progress(seconds, shots.list[1].from, shots.list[1].from + 0.35) : 0;
        if (!q || up <= 0 || gone >= 1) return null;
        const at = keepIn(q, g.w, g.h, m).at;
        return (
          <div key={i} style={{ position: "absolute", left: at[0] - g.w / 2, top: at[1] - g.h / 2, width: g.w, height: g.h, boxSizing: "border-box", padding: "7px 0", textAlign: "center", whiteSpace: "nowrap", opacity: up * (1 - gone), transform: `scale(${0.8 + 0.2 * up})`, backgroundColor: c, color: wordsOn(c), borderRadius: 10, boxShadow: "0 7px 16px rgba(20,8,0,0.45)", fontFamily: f.text }}>
            <div style={{ fontWeight: 700, fontSize: g.size, lineHeight: 1.22 }}>{x.name}</div>
            {x.note.trim() && <div style={{ fontWeight: 600, fontSize: g.size * 0.62, lineHeight: 1.26 }}>{x.note}</div>}
          </div>
        );
      })}
      {keyBox && (
        <div style={{ position: "absolute", left: keyBox.l, top: keyBox.t, width: keyW, padding: "11px 20px", boxSizing: "border-box", backgroundColor: t.card, color: t.onCard, opacity: shots.list[0].flags.size ? progress(seconds, (times[0] ?? 0) + 0.2, (times[0] ?? 0) + 0.6) : progress(frame, 8, 20), fontFamily: f.text, fontWeight: 700, boxShadow: "0 6px 14px rgba(20,8,0,0.35)" }}>
          {rows.map((r) => (
            <div key={r.i} style={{ display: "flex", alignItems: "center", height: rowH, fontSize: Math.min(rowSize, ((keyW - 110) / Math.max(1, smallWidth(r.name, f, 1) + (r.total === null ? 0 : smallWidth("0,000,000", f, 1))))), whiteSpace: "nowrap" }}>
              <div style={{ width: 34, height: 20, marginRight: 14, backgroundColor: colors[r.i], border: `3px solid ${t.onCard}` }} />
              <div style={{ flex: "1 1 0" }}>{r.name}</div>
              {r.total !== null && <div>{r.total.toLocaleString("en-US")}</div>}
            </div>
          ))}
        </div>
      )}
      {tellings[k + 1].parts.map((p, i) => <div key={`${k} ${i}`} style={{ position: "absolute", left: titleX, top: p.y, width: titleW }}><Strip start={(k < 0 ? 0 : k === n ? end! : times[k]) * fps + (k < 0 ? 5 + i * 8 : 1 + i * 4)} kind={p.kind} fit={p.fit}>{p.text}</Strip></div>)}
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
