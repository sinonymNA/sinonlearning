// The video, with everything on it movable by hand.
import { fieldAt, offField, onField, phaseNow, restOf, viewAt, withMove, type Battle, type Now } from "../battle";
import { themeOf } from "../look";
import { mountOf } from "../mount";
import type { Theme } from "../themes";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointer, type RefObject } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { TubeLive } from "../scenes/TubeLive";
import { tubeBox } from "../tube";
import { arrivals, VideoComposition } from "../VideoComposition";
import { mapProjection } from "../scenes/MapScene";
import { sceneFrames, sceneStarts, totalFrames, type Layer, type SceneOf, type Storyboard } from "../schema";
import { sceneAt, withScene } from "../actions";
import { held, landAt, type Land } from "../lands";
import { geoPath } from "d3-geo";
import { pickScene } from "./picking";
import { useLandList } from "./Territories";
import { cameraAt, cssOf, type View } from "../camera";
import { cityNear } from "../places";
import type { LonLat } from "../geo";
import { before as sceneBefore, econOf, isEcon, mates, placed, restTime, whereNow, withObject, type EScene } from "../econ/edit";
import type { Place } from "../econ/stage";
import { booksOf, setNumber } from "../econ/model";
import { homeOf } from "./econ/values";
import { graphSpace, StageThings } from "./econ/StageThings";
import { Play } from "lucide-react";
import { useFrame, useStudio, usePlaying } from "./store";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round = (v: number, n = 1000) => Math.round(v * n) / n;
const SNAPS = [0.05, 0.25, 0.5, 0.75, 0.95];
const snap = (v: number, off: boolean) => (off ? undefined : SNAPS.find((s) => Math.abs(s - v) < 0.008));

type Drag =
  | { kind: "move" | "end"; layer: Layer; x: number; y: number }
  | { kind: "size"; layer: Layer; from: number }
  | { kind: "turn"; layer: Layer; from: number }
  | { kind: "pinch"; layer: Layer; mid: [number, number]; apart: number; angle: number }
  | { kind: "pinchMap"; scene: SceneOf<"map">; apart: number }
  | { kind: "map"; scene: SceneOf<"map">; x: number; y: number; scale: number; tap?: boolean }
  | { kind: "unit"; scene: Battle; id: string; k: number; dx: number; dy: number; x: number; y: number; far?: boolean }
  | { kind: "unitTurn"; scene: Battle; id: string; k: number }
  | { kind: "things"; scene: EScene; ids: string[]; id: string; from: Map<string, Place>; t: number; x: number; y: number; far?: boolean }
  | { kind: "thingSize"; scene: EScene; id: string; from: Place; t: number; way: "both" | "w" | "h"; apart: number }
  | { kind: "curve"; scene: EScene; id: string; curve: string; from: number; per: number; x: number; y: number }
  | { kind: "thingTurn"; scene: EScene; id: string; from: Place; t: number; angle: number }
  | { kind: "marquee"; x: number; y: number }
  | { kind: "pin"; scene: SceneOf<"map">; i: number };

export function Stage() {
  const s = useStudio();
  const { sb, scene, layer, player } = s;
  const { width, height, fps } = sb.meta;
  const frames = totalFrames(sb);
  const holder = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null); // the outlines, seen through the scene's camera
  const drag = useRef<Drag | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const stroke = useRef(0); // each drag is its own step to undo
  const [net, setNet] = useState<[number, number, number, number] | null>(null); // the box drawn round things to pick them
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const playing = usePlaying(player);
  const tube = useInTube(player, sb);
  // The large Play is for the first look only: moving through the film, or changing it, puts it away.
  const { fresh, setFresh } = s, [opened] = useState(s.sb);
  useEffect(() => {
    const p = player.current; if (!fresh || !p) return;
    const away = () => setFresh(false); p.addEventListener("seeked", away);
    return () => p.removeEventListener("seeked", away);
  }, [fresh, setFresh, player]);
  const { picking } = s, lands = useLandList(scene.type === "map" ? scene.cuts : undefined);
  // While land is picked, the map is a plain working copy of itself.
  const board = useMemo(() => (picking && lands ? withScene(sb, picking.scene, (x) => (x.type === "map" ? pickScene(x, lands, picking) : x)) : sb), [sb, picking, lands]);
  const inputProps = useMemo(() => ({ storyboard: board }), [board]);
  const [over, setOver] = useState<Land | null>(null);

  // The scene on screen, and for a map how its coordinates sit there.
  function onScreen() {
    const frame = player.current?.getCurrentFrame() ?? 0;
    const at = sceneAt(board, frame);
    const now = board.scenes[at.index];
    if (now.type !== "map") return { now, map: null, field: now.type === "battle" ? viewAt(now, at.seconds, mountOf((themeOf(sb.meta) as Theme).world, width, height), width, height) : null, seconds: at.seconds };
    const before = board.scenes[at.index - 1];
    const previous = arrivals(board)[at.index] === "flow" && before?.type === "map" ? before : null;
    return { now, field: null, seconds: at.seconds, map: { scene: now, ...mapProjection(now, previous, frame - at.start, sceneFrames(now, fps), fps, width, height) } };
  }
  // An economics scene opens on the view the one before it closed with.
  function lensAt(board: typeof sb): View {
    const at = sceneAt(board, player.current?.getCurrentFrame() ?? 0), now = board.scenes[at.index], prev = isEcon(now) ? sceneBefore(board, now.id) : null;
    return cameraAt(now.shots, at.seconds, prev?.shots.length ? cameraAt(prev.shots, prev.durationInSeconds) : undefined);
  }
  const view = () => lensAt(live.current.sb);
  // Where on the scene, whatever the camera is closing in on.
  const spot = (e: { clientX: number; clientY: number }) => {
    const r = overlay.current!.getBoundingClientRect(), v = view();
    return { x: v.left + (e.clientX - r.left) / r.width / v.zoom, y: v.top + (e.clientY - r.top) / r.height / v.zoom, scale: (r.width / width) * v.zoom };
  };

  // The outline follows the layer's real height, which for text only the page
  // itself knows.
  const live = useRef({ layer, sb: board });
  useEffect(() => {
    live.current = { layer, sb: board };
  });
  const selected = layer?.id ?? s.unit ?? (s.things.join() || null);
  useEffect(() => {
    if (!selected) return;
    let id = 0;
    const follow = () => {
      const l = live.current.layer, b = box.current, r = overlay.current;
      if (lens.current && r) {
        lens.current.style.transform = cssOf(lensAt(live.current.sb), r.clientWidth, r.clientHeight) ?? "none";
      }
      if (l && b && r) {
        const scale = r.clientWidth / width;
        const el = holder.current?.querySelector<HTMLElement>(`[data-layer="${CSS.escape(l.id)}"]`);
        const h = el?.offsetHeight || (l.w * width) / ("aspect" in l ? l.aspect : l.kind === "icon" ? 1 : 4);
        b.style.height = `${Math.max(14, h * scale)}px`;
      }
      id = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the newest episode through `live`
  }, [selected, width, player]);

  // Scrolling over a map zooms it. React listens passively, so this cannot be
  // a prop.
  const zoom = useRef<(e: WheelEvent) => void>(() => {});
  useEffect(() => {
    zoom.current = (e) => {
      const { map } = onScreen();
      if (!map || playing) return;
      e.preventDefault();
      const zoom = round(clamp(map.scene.zoom * Math.exp(-e.deltaY * 0.0014), 0.8, 24), 100);
      if (picking) s.setPicking({ zoom });
      else s.setScene({ zoom }, "zoom", map.scene.id);
    };
  });
  useEffect(() => {
    const el = overlay.current!;
    const f = (e: WheelEvent) => zoom.current(e);
    el.addEventListener("wheel", f, { passive: false });
    return () => el.removeEventListener("wheel", f);
  }, []);

  // Two fingers, in video pixels: where between them, how far apart, at what angle.
  function pinch() {
    const [a, b] = [...fingers.current.values()];
    return { mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] as [number, number], apart: Math.max(1, Math.hypot((a.x - b.x) * width, (a.y - b.y) * height)), angle: Math.atan2((b.y - a.y) * height, (b.x - a.x) * width) };
  }
  // Words grow with their box, however they are resized.
  const sized = (l: Layer, w: number) => {
    const real = w / l.w;
    return { w: round(w), ...(l.kind === "text" ? { size: round(clamp(l.size * real, 0.01, 0.6)) } : l.kind === "mark" ? { thickness: round(clamp(l.thickness * Math.sqrt(real), 1, 60), 10) } : {}) };
  };

  function down(e: RPointer<HTMLDivElement>) {
    if (e.button !== 0 && e.isPrimary) return;
    fingers.current.set(e.pointerId, spot(e));
    if (fingers.current.size === 2) {
      // A second finger: the picked layer is resized and turned, or the map zoomed.
      overlay.current!.setPointerCapture(e.pointerId);
      stroke.current++;
      const d = drag.current, held = d && "layer" in d ? sb.scenes.flatMap((x) => x.layers).find((l) => l.id === d.layer.id) : layer;
      const { map } = onScreen();
      drag.current = held && !playing ? { kind: "pinch", layer: held, ...pinch() } : map && !playing ? { kind: "pinchMap", scene: map.scene, apart: pinch().apart } : null;
      setGuides({});
      return;
    }
    if (fingers.current.size > 2) return;
    stroke.current++;
    const p = spot(e);
    const role = (e.target as HTMLElement).dataset.grip;
    (document.activeElement as HTMLElement | null)?.blur?.();
    overlay.current!.focus({ preventScroll: true });
    overlay.current!.setPointerCapture(e.pointerId);
    if (role && layer) {
      const dx = (p.x - layer.x) * width, dy = (p.y - layer.y) * height;
      if (role === "turn") drag.current = { kind: "turn", layer, from: Math.atan2(dy, dx) };
      else if (role === "end") drag.current = { kind: "end", layer, x: p.x, y: p.y };
      else drag.current = { kind: "size", layer, from: Math.hypot(dx, dy) };
      return;
    }
    if (role?.startsWith("thing") && s.thing && isEcon(scene)) {
      const t = sceneAt(sb, player.current?.getCurrentFrame() ?? 0).seconds, from = whereNow(sb, scene, s.thing, t), dx = (p.x - from.x) * width, dy = (p.y - from.y) * height;
      const g = s.thing, c = g.kind === "graph" && role.startsWith("thing-curve:") ? g.curves.find((q) => q.id === role.slice(12)) : undefined;
      if (g.kind === "graph" && c) {
        const sp = graphSpace(g, from, sb.meta), a = booksOf(econOf(sb)).value(c.shift, g.scenario ?? scene.scenario);
        drag.current = { kind: "curve", scene, id: g.id, curve: c.id, from: a.ok ? a.n : 0, per: c.of === "y" ? sp.perX * width : -sp.perY * height, x: p.x, y: p.y };
        return;
      }
      drag.current = role === "thingTurn" ? { kind: "thingTurn", scene, id: s.thing.id, from, t, angle: Math.atan2(dy, dx) } : { kind: "thingSize", scene, id: s.thing.id, from, t, way: role === "thing-w" ? "w" : role === "thing-h" ? "h" : "both", apart: Math.hypot(dx, dy) };
      return;
    }
    if (playing) return player.current?.pause();
    const { now, map, field, seconds } = onScreen();
    if (role === "unitTurn" && now.type === "battle" && s.unit) {
      const k = phaseNow(now, seconds);
      s.showPhase(k);
      drag.current = { kind: "unitTurn", scene: now, id: s.unit, k };
      return;
    }
    if (s.aiming !== null) {
      const i = s.aiming, at = sceneAt(sb, player.current?.getCurrentFrame() ?? 0);
      const to = { x: round(clamp(p.x, 0, 1)), y: round(clamp(p.y, 0, 1)) };
      s.setAiming(null);
      if (i >= 0 && now.shots[i]) {
        s.setScene({ shots: now.shots.map((c, k) => (k === i ? { ...c, ...to } : c)) }, "", now.id);
        return s.peek(now.shots[i].at - 0.4, now.shots[i].glide + 1.4);
      }
      const when = round(clamp(at.seconds, 0, Math.max(0, now.durationInSeconds - 1)), 10);
      s.setScene({ shots: [...now.shots, { at: when, ...to, zoom: 2, glide: 0.9 }] }, "", now.id);
      s.select(now.id, null, false);
      s.say(`The camera closes in at ${when} s. Change it under Camera.`);
      return s.peek(when - 0.5, 2.6);
    }
    if (s.outline && (map || field)) {
      const spotOn = [p.x * width, p.y * height] as [number, number], c = map ? map.proj.invert?.(spotOn) : offField(field!, spotOn);
      if (!c || !c.every(Number.isFinite)) return s.say("That spot is off the map.");
      const to = (q: LonLat) => (map ? map.toScreen(q) : onField(field!, q)), fine = map ? 100 : 1000;
      const reach = 24 / p.scale, near = (q: LonLat | undefined) => { const at = q && to(q); return !!at && Math.hypot(at[0] - p.x * width, at[1] - p.y * height) < reach; };
      if (s.sketch) {
        // The last point again: that is the end of the line. A pin nearby means the pin.
        if (s.outline.length > 1 && near(s.outline[s.outline.length - 1])) return s.closeOutline();
        const pin = s.sketch.what === "route" ? map?.scene.pins.find((x) => near(x.coords)) : undefined;
        if (s.outline.length < (s.sketch.what === "route" ? 26 : 80)) s.setOutline([...s.outline, pin?.coords ?? (map ? [round(c[0], fine), round(c[1], fine)] : [round(clamp(c[0], -0.5, 1.5), fine), round(clamp(c[1], -0.5, 1.5), fine)])]);
        return;
      }
      const start = s.outline[0] && to(s.outline[0]);
      // Back at the first point: the ring is closed.
      if (start && s.outline.length > 2 && Math.hypot(start[0] - p.x * width, start[1] - p.y * height) < 24 / p.scale) return s.closeOutline();
      if (s.outline.length < 80) s.setOutline([...s.outline, [round(c[0], 100), round(c[1], 100)]]);
      return;
    }
    if (picking && map) {
      drag.current = { kind: "map", scene: map.scene, x: p.x, y: p.y, scale: map.proj.scale(), tap: true };
      return;
    }
    if (s.pinning && map) {
      const c = map.proj.invert?.([p.x * width, p.y * height]);
      s.setPinning(false);
      if (!c || !c.every(Number.isFinite)) return s.say("That spot is off the map.");
      // Dropping it almost on a known city means that city.
      const near = cityNear(c as LonLat, (26 / map.proj.scale()) * 57.3);
      s.setScene({ pins: [...map.scene.pins, { label: near?.name ?? "New pin", coords: near?.coords ?? [round(c[0], 100), round(c[1], 100)], style: "dot" }] }, "", map.scene.id);
      return s.select(map.scene.id, null, false);
    }
    const hit = document.elementsFromPoint(e.clientX, e.clientY).map((x) => (holder.current!.contains(x) ? x.closest<HTMLElement>("[data-layer]") : null)).find(Boolean);
    const l = hit && now.layers.find((x) => x.id === hit.dataset.layer);
    if (l) {
      s.select(now.id, l.id, false);
      drag.current = { kind: "move", layer: l, x: p.x, y: p.y };
      return;
    }
    if (scene.id !== now.id || layer || !isEcon(now)) s.select(now.id, null, false);
    if (isEcon(now)) {
      const el = document.elementsFromPoint(e.clientX, e.clientY).map((x) => (holder.current!.contains(x) ? x.closest<HTMLElement>("[data-econ]") : null)).find((x) => x && now.objects.some((o) => o.id === x.dataset.econ)), id = el?.dataset.econ;
      if (!id) {
        if (!e.shiftKey) s.pickThings([]);
        drag.current = { kind: "marquee", x: p.x, y: p.y };
        return;
      }
      const mine = e.altKey ? [id] : mates(now, id), had = scene.id === now.id ? s.things : [];
      const ids = e.shiftKey ? (had.includes(id) ? had.filter((x) => !mine.includes(x)) : [...new Set([...had, ...mine])]) : had.includes(id) && had.length > 1 ? had : mine;
      s.pickThings(ids);
      const o = now.objects.find((x) => x.id === id)!, t = restTime(sb, now, o, seconds);
      if (!ids.includes(id)) return;
      drag.current = { kind: "things", scene: now, ids: ids.filter((x) => !now.objects.find((y) => y.id === x)?.locked), id, from: new Map(ids.map((x) => [x, whereNow(sb, now, now.objects.find((y) => y.id === x)!, t)])), t, x: p.x, y: p.y };
      return;
    }
    if (now.type === "battle" && field) {
      // The nearest unit under the finger. It is moved in the phase that is on.
      const spotOn = [p.x * width, p.y * height] as [number, number], k = phaseNow(now, seconds);
      const far = (n: Now) => { const q = onField(field, [n.x, n.y]); return Math.hypot(q[0] - spotOn[0], q[1] - spotOn[1]) - Math.max(20 / p.scale, n.unit.w * 700 * field.k); };
      const hit = fieldAt(now, seconds).filter((n) => n.show > 0 && far(n) < 0).sort((a, b) => far(a) - far(b))[0];
      s.pickUnit(hit?.unit.id ?? null);
      if (!hit) return;
      s.showPhase(k);
      const at = offField(field, spotOn), rest = fieldAt(now, restOf(now, k)).find((n) => n.unit.id === hit.unit.id)!;
      drag.current = { kind: "unit", scene: now, id: hit.unit.id, k, dx: rest.x - at[0], dy: rest.y - at[1], x: p.x, y: p.y };
      return;
    }
    if (!map) return;
    const reach = 26 / p.scale;
    const i = map.scene.pins.findIndex((pin) => {
      const q = map.toScreen(pin.coords);
      return q && Math.hypot(q[0] - p.x * width, q[1] - p.y * height) < reach;
    });
    drag.current = i >= 0 ? { kind: "pin", scene: map.scene, i } : { kind: "map", scene: map.scene, x: p.x, y: p.y, scale: map.proj.scale() };
  }

  function move(e: RPointer<HTMLDivElement>) {
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, spot(e));
    const d = drag.current;
    if (!d) {
      if (picking && !s.outline && e.pointerType === "mouse") setOver(landUnder(e) ?? null);
      return;
    }
    const p = spot(e);
    if (d.kind === "pinch" || d.kind === "pinchMap") {
      if (fingers.current.size < 2) return;
      const now = pinch();
      if (d.kind === "pinchMap") {
        const zoom = round(clamp((d.scene.zoom * now.apart) / d.apart, 0.8, 24), 100);
        return picking ? s.setPicking({ zoom }) : s.setScene({ zoom }, "drag" + stroke.current, d.scene.id);
      }
      let turn = d.layer.rotation + ((now.angle - d.angle) * 180) / Math.PI;
      turn = ((((turn + 180) % 360) + 360) % 360) - 180;
      // Level is easy to find again.
      if (Math.abs(turn) < 4) turn = 0;
      return s.setLayer({ ...sized(d.layer, clamp((d.layer.w * now.apart) / d.apart, 0.01, 3)), rotation: Math.round(turn), x: round(clamp(d.layer.x + now.mid[0] - d.mid[0], -0.5, 1.5)), y: round(clamp(d.layer.y + now.mid[1] - d.mid[1], -0.5, 1.5)) }, "drag" + stroke.current, d.layer.id);
    }
    if (d.kind === "map") {
      const deg = 57.3 / d.scale, [lon, lat] = d.scene.focusCoords;
      const dx = (p.x - d.x) * width, dy = (p.y - d.y) * height;
      if (Math.hypot(dx, dy) < (d.tap ? 12 / p.scale : 4)) return;
      d.tap = false;
      const cos = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
      const x = lon - (dx * deg) / (d.scene.projection === "orthographic" ? cos : 1);
      const y = lat + dy * deg * (d.scene.projection === "mercator" ? cos : 1);
      const focusCoords: LonLat = [round(((((x + 180) % 360) + 360) % 360) - 180, 100), round(clamp(y, -85, 85), 100)];
      if (picking) s.setPicking({ focusCoords });
      else s.setScene({ focusCoords }, "drag" + stroke.current, d.scene.id);
    } else if (d.kind === "unit" || d.kind === "unitTurn") {
      const { field, now } = onScreen();
      if (!field || now.type !== "battle") return;
      const at = offField(field, [p.x * width, p.y * height]);
      if (d.kind === "unit") {
        // A tap picks; only a real drag moves.
        if (!d.far && Math.hypot((p.x - d.x) * width, (p.y - d.y) * height) < 6 / p.scale) return;
        d.far = true;
        // The camera follows who it is on, so the unit is put where the finger will still be over it.
        const world = mountOf((themeOf(sb.meta) as Theme).world, width, height);
        let next = now, to = at;
        for (let i = 0; i < 6; i++) { next = withMove(now, d.id, d.k, { x: round(clamp(to[0] + d.dx, -0.1, 1.1), 1000), y: round(clamp(to[1] + d.dy, -0.1, 1.1), 1000) }); to = offField(viewAt(next, onScreen().seconds, world, width, height), [p.x * width, p.y * height]); }
        s.setScene({ ...next }, "drag" + stroke.current, now.id);
      } else {
        const n = fieldAt(now, restOf(now, d.k)).find((x) => x.unit.id === d.id);
        if (!n) return;
        const turn = Math.round((Math.atan2((at[0] - n.x) * 1600, (n.y - at[1]) * 900) * 180) / Math.PI), near = Math.round(turn / 15) * 15;
        s.setScene({ ...withMove(now, d.id, d.k, { angle: Math.abs(turn - near) < 4 && !e.altKey ? near : turn }) }, "drag" + stroke.current, now.id);
      }
    } else if (d.kind === "marquee") {
      if (!isEcon(scene)) return;
      const [x0, x1] = [Math.min(d.x, p.x), Math.max(d.x, p.x)], [y0, y1] = [Math.min(d.y, p.y), Math.max(d.y, p.y)], t = sceneAt(sb, player.current?.getCurrentFrame() ?? 0).seconds;
      if ((x1 - x0) * width < 8 && (y1 - y0) * height < 8) return;
      setNet([x0, y0, x1, y1]);
      const ids = scene.objects.filter((o) => { const q = whereNow(sb, scene, o, t); return q.x - q.w / 2 > x0 - 0.02 && q.x + q.w / 2 < x1 + 0.02 && q.y - q.h / 2 > y0 - 0.02 && q.y + q.h / 2 < y1 + 0.02; }).map((o) => o.id);
      if (ids.join() !== s.things.join()) s.pickThings(ids);
    } else if (d.kind === "things") {
      if (!d.far && Math.hypot((p.x - d.x) * width, (p.y - d.y) * height) < 5 / p.scale) return;
      if (!d.far) {
        // It is moved from where it comes to rest, not from the middle of a move.
        d.far = true;
        if (Math.abs(sceneAt(sb, player.current?.getCurrentFrame() ?? 0).seconds - d.t) > 0.04) player.current?.seekTo(sceneStarts(sb)[sb.scenes.findIndex((x) => x.id === d.scene.id)] + Math.round(d.t * fps));
      }
      const lead = d.from.get(d.id)!, tall = height > width;
      let dx = p.x - d.x, dy = p.y - d.y;
      if (e.shiftKey) { if (Math.abs(dx) * width > Math.abs(dy) * height) dy = 0; else dx = 0; }
      // Its middle and edges find the frame's lines and those of the other things.
      const rest = d.scene.objects.filter((o) => !d.ids.includes(o.id)).map((o) => whereNow(sb, d.scene, o, d.t)), lines = (c: "x" | "y", z: "w" | "h") => [...SNAPS, ...rest.flatMap((q) => [q[c], q[c] - q[z] / 2, q[c] + q[z] / 2])];
      const pull = (c: "x" | "y", z: "w" | "h", by: number) => {
        if (e.altKey) return null;
        let best: [number, number] | null = null;
        for (const own of [lead[c], lead[c] - lead[z] / 2, lead[c] + lead[z] / 2]) for (const l of lines(c, z)) { const off = l - (own + by); if (Math.abs(off) < 0.007 && (!best || Math.abs(off) < Math.abs(best[0]))) best = [off, l]; }
        return best;
      };
      const gx = dx ? pull("x", "w", dx) : null, gy = dy ? pull("y", "h", dy) : null;
      dx += gx?.[0] ?? 0; dy += gy?.[0] ?? 0;
      setGuides({ x: gx?.[1], y: gy?.[1] });
      s.update((x) => d.ids.reduce((y, id) => { const q = d.from.get(id)!; return withObject(y, d.scene.id, id, (o) => placed(o, d.t, tall, { x: q.x + dx, y: q.y + dy })); }, x), "drag" + stroke.current);
    } else if (d.kind === "curve") {
      s.update((x) => {
        const live = x.scenes.find((y) => y.id === d.scene.id), g = isEcon(live) && live.objects.find((o) => o.id === d.id), c = g && g.kind === "graph" && g.curves.find((q) => q.id === d.curve);
        if (!isEcon(live) || !g || g.kind !== "graph" || !c) return x;
        const axis = c.of === "y" ? g.across : g.up, step = 10 ** Math.floor(Math.log10((axis.hi - axis.lo) / 50)), raw = d.from + (c.of === "y" ? p.x - d.x : p.y - d.y) * d.per, to = Number((Math.round(raw / step) * step).toPrecision(10)), e = econOf(x), v = typeof c.shift === "string" ? e.variables.find((q) => q.id === (c.shift as string).trim()) : undefined;
        // A shift that is a shared number changes there, and so everywhere it is used.
        if (v && !v.formula) return { ...x, econ: setNumber(e, v.id, axis.unit === "percent" ? to * 100 : to, homeOf(e, v.id, g.scenario ?? live.scenario)) };
        return withObject(x, live.id, g.id, (o) => (o.kind === "graph" ? { ...o, curves: o.curves.map((q) => (q.id === c.id ? { ...q, shift: to } : q)) } : o));
      }, "drag" + stroke.current);
    } else if (d.kind === "thingSize" || d.kind === "thingTurn") {
      const q = d.from, dx = (p.x - q.x) * width, dy = (p.y - q.y) * height, tall = height > width;
      if (d.kind === "thingTurn") {
        let turn = q.rotation + ((Math.atan2(dy, dx) - d.angle) * 180) / Math.PI;
        turn = ((((turn + 180) % 360) + 360) % 360) - 180;
        const near = Math.round(turn / 15) * 15;
        return s.update((x) => withObject(x, d.scene.id, d.id, (o) => placed(o, d.t, tall, { rotation: Math.abs(turn - near) < 3 && !e.altKey ? near : Math.round(turn) })), "drag" + stroke.current);
      }
      // Along the thing's own sides, however it is turned.
      const a = (-q.rotation * Math.PI) / 180, lx = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)), ly = Math.abs(dx * Math.sin(a) + dy * Math.cos(a)), by = Math.hypot(dx, dy) / Math.max(1, d.apart);
      s.update((x) => withObject(x, d.scene.id, d.id, (o) => placed(o, d.t, tall, d.way === "w" ? { w: Math.max(0.03, (2 * lx) / width) } : d.way === "h" ? { h: Math.max(0.03, (2 * ly) / height) } : { w: Math.max(0.03, q.w * by), h: Math.max(0.03, q.h * by) })), "drag" + stroke.current);
    } else if (d.kind === "pin") {
      const { map } = onScreen();
      const c = map?.proj.invert?.([p.x * width, p.y * height]);
      if (!c || !c.every(Number.isFinite)) return;
      const to: LonLat = [round(c[0], 100), round(c[1], 100)];
      const was = map!.scene.pins[d.i].coords;
      const same = (q: LonLat) => q[0] === was[0] && q[1] === was[1];
      // Routes that start or end at the pin go with it.
      s.setScene({ pins: map!.scene.pins.map((x, j) => (j === d.i ? { ...x, coords: to } : x)), routes: map!.scene.routes.map((r) => ({ ...r, via: r.via.map((v) => (same(v) ? to : v)), from: same(r.from) ? to : r.from, to: same(r.to) ? to : r.to })) }, "drag" + stroke.current, d.scene.id);
    } else if (d.kind === "move" || d.kind === "end") {
      const from = d.kind === "end" ? d.layer.moveTo! : d.layer;
      let x = from.x + p.x - d.x, y = from.y + p.y - d.y;
      const gx = snap(x, e.altKey), gy = snap(y, e.altKey);
      x = round(clamp(gx ?? x, -0.5, 1.5));
      y = round(clamp(gy ?? y, -0.5, 1.5));
      setGuides({ x: gx, y: gy });
      s.setLayer(d.kind === "end" ? { moveTo: { ...d.layer.moveTo!, x, y } } : { x, y }, "drag" + stroke.current, d.layer.id);
    } else if (d.kind === "size" || d.kind === "turn") {
      const dx = (p.x - d.layer.x) * width, dy = (p.y - d.layer.y) * height;
      if (d.kind === "size") {
        const by = Math.hypot(dx, dy) / Math.max(1, d.from);
        s.setLayer(sized(d.layer, clamp(d.layer.w * by, 0.01, 3)), "drag" + stroke.current, d.layer.id);
      } else {
        let turn = d.layer.rotation + ((Math.atan2(dy, dx) - d.from) * 180) / Math.PI;
        turn = ((((turn + 180) % 360) + 360) % 360) - 180;
        const near = Math.round(turn / 15) * 15;
        s.setLayer({ rotation: Math.abs(turn - near) < 3 && !e.altKey ? near : Math.round(turn) }, "drag" + stroke.current, d.layer.id);
      }
    }
  }
  // The province under the pointer. A little way off the coast still counts.
  function landUnder(e: { clientX: number; clientY: number }): Land | undefined {
    const { map } = onScreen(), p = spot(e);
    if (!map || !lands) return;
    for (const [dx, dy] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) {
      const c = map.proj.invert?.([p.x * width + dx / p.scale, p.y * height + dy / p.scale]);
      const land = c && c.every(Number.isFinite) ? landAt(lands, c as LonLat) : undefined;
      if (land) return land;
    }
  }
  function up(e: RPointer<HTMLDivElement>) {
    const d = drag.current;
    if (d?.kind === "map" && d.tap && e.type === "pointerup" && picking && lands && scene.type === "map") {
      const land = landUnder(e);
      if (!land) s.say("That is the sea.");
      else {
        const ids = picking.whole ? lands.whole.get(land.country)! : [land.i], now = new Set(held(lands, scene.areas[picking.i])[picking.step + 1]);
        s.pickLand(ids, !ids.every((i) => now.has(i)));
      }
    }
    fingers.current.delete(e.pointerId);
    drag.current = null;
    setGuides({});
    setNet(null);
  }

  // Easier to hit than it looks: the ring around it counts too.
  const grip = "before:absolute before:-inset-2.5 before:rounded-full before:content-[''] lg:before:-inset-1 absolute size-3.5 rounded-full border-2 border-[var(--strong)] bg-[var(--paper)] shadow";
  return (
    <div
      ref={holder} className="relative h-full select-none" onDragStart={(e) => e.preventDefault() /* or the browser drags selected text instead */} style={{ containerType: "size" }}
      onDragOver={(e) => e.dataTransfer.types.some((t) => t === "Files" || t.startsWith("application/x-studio")) && e.preventDefault()}
      onDrop={(e) => {
        const p = spot(e);
        const at = { x: round(clamp(p.x, 0.05, 0.95)), y: round(clamp(p.y, 0.05, 0.95)) };
        const thing = e.dataTransfer.getData("application/x-studio-econ");
        if (thing) {
          e.preventDefault();
          e.stopPropagation();
          const { kind, more } = JSON.parse(thing);
          return s.addThing(kind, { ...more, ...at });
        }
        const media = e.dataTransfer.getData("application/x-studio");
        if (!media && !e.dataTransfer.files.length) return;
        e.preventDefault();
        e.stopPropagation();
        // Onto an empty frame it fills the frame; anywhere else it lands where dropped.
        const empty = scene.type === "photos" || ((scene.type === "framedClip" || scene.type === "dive" || scene.type === "document") && !scene.mediaUrl && !(scene.type === "framedClip" && scene.tube));
        if (media) s.placeMedia(JSON.parse(media), empty ? "main" : "layer", at);
        else void s.addFiles([...e.dataTransfer.files], empty ? undefined : at);
      }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative" style={{ width: `min(100cqw, 100cqh * ${width / height})`, aspectRatio: `${width} / ${height}` }}>
          <TubeLive.Provider value={playing}>
          <Player
            ref={player} component={VideoComposition} inputProps={inputProps} durationInFrames={frames} fps={fps} compositionWidth={width} compositionHeight={height}
            clickToPlay={false} doubleClickToFullscreen={false} spaceKeyToPlayOrPause={false} initialFrame={Math.min(frames - 1, Math.floor(sceneFrames(sb.scenes[0], fps) * 0.72))}
            errorFallback={({ error }) => <div style={{ padding: 40, color: "#FFB4AE", fontSize: 32 }}>This scene could not be drawn: {error.message}</div>}
            style={{ width: "100%", height: "100%", borderRadius: 12, overflow: "hidden", boxShadow: "0 12px 34px rgba(43,33,25,0.22)" }}
          />
          </TubeLive.Provider>
          <div
            style={{ clipPath: tube ? holeFor(width, height) : undefined }} // YouTube's player stays uncovered and can be tapped
            ref={overlay} tabIndex={-1} aria-label="Video. Click something on it to edit it." role="group" data-testid="stage"
            className={`absolute inset-0 touch-none outline-none ${s.pinning || s.outline || picking || s.aiming !== null ? "cursor-crosshair" : ""}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onDoubleClick={() => layer?.kind === "text" && document.querySelector<HTMLTextAreaElement>("#inspector textarea")?.select()}
          >
            <div ref={lens} className="pointer-events-none absolute inset-0" style={{ transformOrigin: "0 0" }}>
            {guides.x !== undefined && <div className="pointer-events-none absolute inset-y-0 w-px bg-[#FF5A4E]" style={{ left: `${guides.x * 100}%` }} />}
            {guides.y !== undefined && <div className="pointer-events-none absolute inset-x-0 h-px bg-[#FF5A4E]" style={{ top: `${guides.y * 100}%` }} />}
            {s.guides && !s.clean && (
              <div data-testid="guides" className="pointer-events-none absolute inset-0">
                {[1 / 3, 2 / 3].flatMap((p) => [<span key={"x" + p} className="absolute inset-y-0 w-px bg-white/50 shadow-[0_0_0_0.5px_rgba(0,0,0,0.35)]" style={{ left: `${p * 100}%` }} />, <span key={"y" + p} className="absolute inset-x-0 h-px bg-white/50 shadow-[0_0_0_0.5px_rgba(0,0,0,0.35)]" style={{ top: `${p * 100}%` }} />])}
                {height > width ? <>
                  <span className="absolute inset-x-0 top-0 h-[7%] bg-[var(--act)]/20" /><span className="absolute inset-x-0 bottom-0 flex h-[17%] items-end bg-[var(--act)]/20 p-1 text-[10px] font-bold text-[#7A2413]">Apps put words and buttons about here</span><span className="absolute bottom-[17%] right-0 h-[38%] w-[13%] bg-[var(--act)]/20" />
                </> : <span className="absolute inset-[5%] border border-dashed border-[var(--act)]" />}
              </div>
            )}
            {net && <div className="pointer-events-none absolute border border-[var(--strong)] bg-[var(--accent)]/25" style={{ left: `${net[0] * 100}%`, top: `${net[1] * 100}%`, width: `${(net[2] - net[0]) * 100}%`, height: `${(net[3] - net[1]) * 100}%` }} />}
            {isEcon(scene) && s.things.length > 0 && !playing && !s.clean && <StageThings scene={scene} grip={grip} />}
            {scene.type === "battle" && s.unit && !playing && !s.outline && <Picked scene={scene} id={s.unit} grip={grip} />}
            {layer && !playing && !s.clean && (
              <>
                {layer.moveTo && (
                  <div data-grip="end" className="pointer-events-auto absolute flex cursor-move items-center justify-center rounded border-2 border-dashed border-[#FF5A4E] text-[11px] font-bold text-white"
                    style={{ left: `${layer.moveTo.x * 100}%`, top: `${layer.moveTo.y * 100}%`, width: `${clamp(layer.w * layer.moveTo.scale, 0.05, 0.6) * 100}%`, minHeight: 34, transform: "translate(-50%, -50%)" }}>
                    <span className="pointer-events-none rounded bg-[#FF5A4E] px-1.5">ends here</span>
                  </div>
                )}
                <div ref={box} data-testid="selection" className="pointer-events-none absolute border-2 border-[var(--accent)] shadow-[0_0_0_1px_#2B2119]"
                  style={{ left: `${layer.x * 100}%`, top: `${layer.y * 100}%`, width: `${layer.w * 100}%`, transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)` }}>
                  {["-left-2 -top-2 cursor-nwse-resize", "-right-2 -top-2 cursor-nesw-resize", "-bottom-2 -left-2 cursor-nesw-resize", "-bottom-2 -right-2 cursor-nwse-resize"].map((c) => (
                    <span key={c} data-grip="size" className={`pointer-events-auto ${grip} ${c}`} />
                  ))}
                  <span data-grip="turn" className={`pointer-events-auto ${grip} -top-8 left-1/2 -translate-x-1/2 cursor-grab !bg-[var(--accent)]`} />
                </div>
              </>
            )}
            </div>
            {fresh && s.sb === opened && !playing && (
              <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => { s.setFresh(false); player.current?.seekTo(0); player.current?.play(); }}
                className="absolute bottom-[7%] left-1/2 inline-flex min-h-14 -translate-x-1/2 cursor-pointer items-center gap-2.5 rounded-full bg-[#172337] px-7 text-lg font-bold text-white shadow-xl hover:bg-[#24344F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244BDA]"><Play size={22} fill="currentColor" /> Play</button>
            )}
            {picking && lands && !s.outline && <PickBar over={over} toPath={(l) => { const m = onScreen().map; return m ? geoPath(m.proj)({ type: "MultiPolygon", coordinates: l.shape }) ?? "" : ""; }} width={width} height={height} />}
            {s.outline && <Sketch what={s.sketch?.what} onStop={s.dropSketch} points={s.outline} width={width} height={height} toScreen={() => { const { map, field } = onScreen(); return map?.toScreen ?? (field ? (q: LonLat) => onField(field, q) : undefined); }} onDone={() => s.closeOutline()} onKeep={picking && picking.step < 0 ? () => s.closeOutline(true) : undefined} onBack={() => s.setOutline(s.outline!.slice(0, -1))} />}
            {s.aiming !== null && <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center"><span className="rounded-lg bg-[var(--strong)] px-3 py-1.5 text-[13px] font-bold text-white">Click what the camera should look at</span></div>}
          </div>
        </div>
      </div>
    </div>
  );
}

// Is a YouTube clip on screen? Redraws the stage only when that changes.
function useInTube(player: RefObject<PlayerRef | null>, sb: Storyboard) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const look = () => { const now = sb.scenes[sceneAt(sb, p.getCurrentFrame()).index]; setOn(now.type === "framedClip" && !!now.tube); };
    const id = requestAnimationFrame(look);
    p.addEventListener("frameupdate", look); p.addEventListener("seeked", look);
    return () => { cancelAnimationFrame(id); p.removeEventListener("frameupdate", look); p.removeEventListener("seeked", look); };
  }, [player, sb]);
  return on;
}
// Everything but the player's box, as a shape with a hole in it.
function holeFor(width: number, height: number) {
  const b = tubeBox(width, height), x = (n: number) => `${n * 100}%`;
  const [l, t, r, d] = [x(b.x), x(b.y), x(b.x + b.w), x(b.y + b.h)];
  return `polygon(evenodd, -5% -5%, 105% -5%, 105% 105%, -5% 105%, -5% -5%, ${l} ${t}, ${l} ${d}, ${r} ${d}, ${r} ${t}, ${l} ${t})`;
}

// While land is picked: what is under the pointer, and how to pick.
function PickBar({ over, toPath, width, height }: { over: Land | null; toPath: (l: Land) => string; width: number; height: number }) {
  const { picking, setPicking, setOutline, startSketch, stopPicking } = useStudio();
  const [line, setLine] = useState("");
  const { focusCoords, zoom } = picking ?? {};
  useEffect(() => {
    const id = requestAnimationFrame(() => setLine(over ? toPath(over) : ""));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- redrawn when the land or the view changes
  }, [over, focusCoords, zoom]);
  if (!picking) return null;
  const by = (k: number) => setPicking({ zoom: round(clamp(picking.zoom * k, 0.8, 24), 100) });
  const chip = "min-h-9 cursor-pointer rounded-lg px-3 text-[13px] font-bold";
  return (
    <>
      {line && <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 size-full"><path d={line} fill="#F0BE4E" fillOpacity={0.3} stroke="#2B2119" strokeWidth={4} strokeLinejoin="round" /></svg>}
      <div className="pointer-events-none absolute inset-x-1 top-1.5 flex flex-wrap items-start justify-center gap-1.5 lg:top-2" data-testid="pickbar">
        <span className="hidden max-w-60 truncate rounded-lg bg-[var(--strong)] px-3 py-2 text-[13px] font-bold text-white lg:block">{over ? (over.name === over.country ? over.name : over.full) : picking.step < 0 ? "Click land to add it" : "Click land it wins or loses"}</span>
        <div className="pointer-events-auto flex gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" aria-pressed={picking.whole} className={`${chip} ${picking.whole ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--paper)] text-[var(--ink)]"}`} onClick={() => setPicking({ whole: !picking.whole })}>Whole countries</button>
          <button type="button" className={`${chip} bg-[var(--paper)] text-[var(--ink)]`} onClick={() => setOutline([])}>Draw round it</button>
          <button type="button" className={`${chip} bg-[var(--paper)] text-[var(--ink)]`} onClick={() => startSketch("cut")}>Divide</button>
          <button type="button" aria-label="Zoom out" className={`${chip} bg-[var(--paper)] text-[var(--ink)]`} onClick={() => by(1 / 1.5)}>−</button>
          <button type="button" aria-label="Zoom in" className={`${chip} bg-[var(--paper)] text-[var(--ink)]`} onClick={() => by(1.5)}>+</button>
          <button type="button" className={`${chip} bg-[var(--strong)] text-white`} onClick={stopPicking}>Done</button>
        </div>
      </div>
    </>
  );
}

// The territory being sketched, over the map.
const askFor = { route: ["Click where it starts", "Click each stop, then the end twice"], front: ["Click one end of the front", "Click along it, then the end twice"], cut: ["Click one side of the land, outside it", "Click across it, then the far side twice"], ground: ["Click where it begins", "Click along or round it, then the last point twice"] };
// The unit in hand, with a grip in front of it to turn it.
function Picked({ scene, id, grip }: { scene: Battle; id: string; grip: string }) {
  const { sb, player } = useStudio(), frame = useFrame(player), { width, height } = sb.meta, at = sceneAt(sb, frame);
  if (sb.scenes[at.index]?.id !== scene.id) return null;
  const v = viewAt(scene, at.seconds, mountOf((themeOf(sb.meta) as Theme).world, width, height), width, height), n = fieldAt(scene, at.seconds).find((x) => x.unit.id === id);
  if (!n) return null;
  const [x, y] = onField(v, [n.x, n.y]), r = Math.max(34, n.unit.w * 800 * v.k + 12), a = (n.angle * Math.PI) / 180, lie = v.tilt ? Math.sin((v.tilt.pitch * Math.PI) / 180) : 1, far = r + height * 0.035; // the ring lies on the ground
  return (
    <>
      <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 size-full">
        <ellipse cx={x} cy={y} rx={r} ry={r * lie} fill="none" stroke="#FFFFFF" strokeWidth={7} />
        <ellipse cx={x} cy={y} rx={r} ry={r * lie} fill="none" stroke="#2B2119" strokeWidth={4} strokeDasharray="14 10" />
        <path d={`M${x + Math.sin(a) * r} ${y - Math.cos(a) * r * lie}L${x + Math.sin(a) * far} ${y - Math.cos(a) * far * lie}`} stroke="#2B2119" strokeWidth={4} />
      </svg>
      <span data-grip="unitTurn" data-testid="turn-unit" className={`pointer-events-auto ${grip} -translate-x-1/2 -translate-y-1/2 cursor-grab !bg-[var(--accent)]`} style={{ left: `${((x + Math.sin(a) * far) / width) * 100}%`, top: `${((y - Math.cos(a) * far * lie) / height) * 100}%` }} />
    </>
  );
}
function Sketch({ what, onStop, points, width, height, toScreen, onDone, onKeep, onBack }: { what?: keyof typeof askFor; onStop: () => void; points: [number, number][]; width: number; height: number; toScreen: () => ((p: LonLat) => [number, number] | null) | undefined; onDone: () => void; onKeep?: () => void; onBack: () => void }) {
  const [line, setLine] = useState<[number, number][]>([]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const f = toScreen();
      setLine(f ? points.flatMap((p) => { const q = f(p); return q ? [q] : []; }) : []);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map stands still while it is drawn on
  }, [points]);
  const stop = { onPointerDown: (e: RPointer) => e.stopPropagation() };
  return (
    <>
      <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 size-full">
        {line.length > 1 && <path d={"M" + line.map((p) => p.join(" ")).join("L") + (line.length > 2 && !what ? "Z" : "")} fill={what ? "none" : "#F0BE4E"} fillOpacity={0.35} stroke="#2B2119" strokeWidth={5} strokeDasharray="16 12" strokeLinejoin="round" />}
        {line.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i ? 9 : 16} fill={i ? "#FFFFFF" : "#F0BE4E"} stroke="#2B2119" strokeWidth={5} />)}
      </svg>
      <div className="absolute inset-x-0 top-2 flex justify-center gap-2" {...stop}>
        <span className="rounded-lg bg-[var(--strong)] px-3 py-1.5 text-[13px] font-bold text-white">{what ? askFor[what][points.length ? 1 : 0] : points.length < 3 ? "Click round the edge of the land" : "Click the first point to close it"}</span>
        {points.length > 0 && <button type="button" className="cursor-pointer rounded-lg bg-[var(--paper)] px-3 text-[13px] font-bold text-[var(--ink)]" onClick={onBack}>Undo point</button>}
        {points.length > (what ? 1 : 2) && <button type="button" className="cursor-pointer rounded-lg bg-[var(--accent)] px-3 text-[13px] font-bold text-[var(--on-accent)]" onClick={onDone}>Done</button>}
        {points.length > 2 && onKeep && <button type="button" className="cursor-pointer rounded-lg bg-[var(--paper)] px-3 text-[13px] font-bold text-[var(--ink)]" onClick={onKeep}>Keep my line</button>}
        {what && <button type="button" className="cursor-pointer rounded-lg bg-[var(--paper)] px-3 text-[13px] font-bold text-[var(--ink)]" onClick={onStop}>Cancel</button>}
      </div>
    </>
  );
}
