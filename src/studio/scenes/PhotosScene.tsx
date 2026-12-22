// Several pictures or clips in one scene: thrown on a pile, pinned to an
// evidence board joined up with red string, or run past on a strip of film.
import { useMemo, type ReactNode } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { playable } from "../media";
import { photoAt } from "../sound";
import { ContourBackdrop, dice, displayType, MapBackdrop, Picture, progress, smooth, Strip, TitleStrips, useStyle, Vignette } from "./shared";

type Data = SceneOf<"photos">;
type Item = Data["items"][number];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function Shot({ item, whole }: { item: Item; whole?: boolean }) {
  const { t, f } = useStyle();
  const src = playable(item.mediaUrl);
  // A tall picture on the strip is shown whole, over its own colours.
  if (src && whole && item.aspect < 1.1)
    return (
      <>
        {item.mediaType !== "video" && <Picture src={src} type={item.mediaType} style={{ filter: "blur(24px)", opacity: 0.6 }} />}
        <Picture src={src} type={item.mediaType} fit="contain" />
      </>
    );
  if (src) return <Picture src={src} type={item.mediaType} fit="cover" />;
  return <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", backgroundColor: t.ocean, color: t.ink, fontFamily: f.text, fontWeight: 600, fontSize: 30, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 20 }}>{item.mediaName ? `Add ${item.mediaName} again` : "Picture"}</div>;
}

// A white-edged print, with room for a handwritten caption.
function Print({ item, w, h, children }: { item: Item; w: number; h: number; children?: ReactNode }) {
  const { t } = useStyle();
  const pad = w * 0.032, low = item.caption ? w * 0.115 : pad;
  return (
    <div style={{ position: "relative", width: w, height: h + pad + low - pad * 2, backgroundColor: "#FFFFFF", boxShadow: "0 24px 54px rgba(12,8,4,0.5)" }}>
      <div style={{ position: "absolute", left: pad, top: pad, width: w - pad * 2, height: h - pad * 2, overflow: "hidden", backgroundColor: t.world ? "#E4D6B4" : "#15120E" }}><Shot item={item} /></div>
      {item.caption && <div style={{ position: "absolute", left: pad, right: pad, bottom: w * 0.022, textAlign: "center", fontFamily: '"Studio Hand", cursive', fontSize: w * (item.caption.length > 34 ? 0.05 : 0.068), lineHeight: 1.05, color: "#1D1712" }}>{item.caption}</div>}
      {children}
    </div>
  );
}
// Where the pictures are centred, and how much height they may use: lower and
// smaller when a headline sits above them.
const room = (scene: Data, tall: boolean) => (scene.headline ? { y: tall ? 0.46 : 0.515, k: tall ? 0.94 : 0.84 } : { y: tall ? 0.42 : 0.45, k: 1 });
// The size that shows a picture whole inside a box.
const fitted = (aspect: number, w: number, h: number): [number, number] => (w / aspect <= h ? [w, w / aspect] : [h * aspect, h]);

function Pile({ scene, times }: { scene: Data; times: number[] }) {
  const { length } = useStyle();
  const frame = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const tall = H > W;
  const roll = dice(77), area = room(scene, tall);
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + (frame / length) * 0.05})` }}>
      {scene.items.map((item, i) => {
        const [w, h] = fitted(item.aspect, W * (tall ? 0.8 : 0.46), H * (tall ? 0.48 : 0.6) * area.k);
        const turn = (roll() - 0.5) * 17, ang = i * 2.4 + 0.6, far = i === scene.items.length - 1 && i > 0 ? 0.25 : 1;
        const x = W * 0.5 + Math.cos(ang) * W * (tall ? 0.08 : 0.15) * far, y = H * area.y + Math.sin(ang) * H * 0.07 * far;
        const p = progress(frame, times[i] * fps, times[i] * fps + 15);
        if (p <= 0) return null;
        const side = i % 2 ? 1 : -1;
        return (
          <div key={i} style={{ position: "absolute", left: x - w / 2 + side * (1 - p) * W * 0.8, top: y - h / 2 + (1 - p) * H * 0.7, transform: `rotate(${turn + side * (1 - p) * 70}deg) scale(${1 + (1 - p) * 0.8})` }}>
            <Print item={item} w={w} h={h} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

function Board({ scene, times }: { scene: Data; times: number[] }) {
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { width: W, height: H, fps, durationInFrames } = useVideoConfig();
  const { length } = useStyle();
  const tall = H > W, n = scene.items.length;
  const spots = useMemo(() => {
    const roll = dice(19);
    const cols = Math.max(1, Math.round(Math.sqrt(n * (tall ? 0.7 : 1.5))));
    const cw = W * (tall ? 0.96 : 0.66), ch = H * (tall ? 0.52 : 0.82);
    return scene.items.map((item, i) => {
      const row = Math.floor(i / cols), k = i % cols;
      const inRow = Math.min(cols, n - row * cols);
      const col = row % 2 ? inRow - 1 - k : k; // back and forth, so the string never crosses the board
      const [w, h] = fitted(item.aspect, W * (tall ? 0.78 : 0.5), H * (tall ? 0.4 : 0.6) * room(scene, tall).k);
      return { x: (col - (inRow - 1) / 2) * cw + (roll() - 0.5) * cw * 0.12, y: row * ch + (roll() - 0.5) * ch * 0.12, w, h, turn: (roll() - 0.5) * 9 };
    });
  }, [scene, W, H, n, tall]);
  // The camera visits each picture, then steps back to show how they connect.
  const x0 = Math.min(...spots.map((s) => s.x - s.w / 2)), x1 = Math.max(...spots.map((s) => s.x + s.w / 2));
  const y0 = Math.min(...spots.map((s) => s.y - s.h / 2)), y1 = Math.max(...spots.map((s) => s.y + s.h / 2));
  const wide = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(1, (W * 0.86) / (x1 - x0), (H * (tall ? 0.6 : 0.72) * (scene.headline ? 0.88 : 1)) / (y1 - y0)) };
  const last = (Math.min(length, durationInFrames) / fps) - 1.7;
  const stops = [...spots.map((s, i) => ({ x: s.x, y: s.y, k: 1, at: i ? times[i] : -9 })), ...(n > 1 ? [{ ...wide, at: Math.max(times[n - 1] + 0.5, last) }] : [])];
  let cam = stops[0];
  for (let i = 1; i < stops.length; i++) {
    const go = progress(frame, (stops[i].at - 0.35) * fps, (stops[i].at + 0.4) * fps, smooth);
    const dip = 1 - Math.sin(Math.PI * go) * 0.14; // rises a little on the way across
    cam = { ...cam, x: cam.x + (stops[i].x - cam.x) * go, y: cam.y + (stops[i].y - cam.y) * go, k: (cam.k + (stops[i].k - cam.k) * go) * dip };
  }
  const drift = 1 + (frame / length) * 0.03;
  const pin = (s: (typeof spots)[number]) => [s.x - x0 + 200, s.y - s.h / 2 - y0 + 214] as const;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", left: W / 2, top: H * room(scene, tall).y, width: 0, height: 0, transform: `scale(${cam.k * drift}) translate(${-cam.x}px, ${-cam.y}px)` }}>
        {spots.map((s, i) => (
          <div key={i} style={{ position: "absolute", left: s.x - s.w / 2, top: s.y - s.h / 2, transform: `rotate(${s.turn}deg)` }}><Print item={scene.items[i]} w={s.w} h={s.h} /></div>
        ))}
        <svg width={x1 - x0 + 400} height={y1 - y0 + 400} style={{ position: "absolute", left: x0 - 200, top: y0 - 200 }}>
          {spots.slice(1).map((s, i) => {
            const [ax, ay] = pin(spots[i]), [bx, by] = pin(s);
            const d = `M${ax} ${ay}Q${(ax + bx) / 2} ${(ay + by) / 2 + Math.hypot(bx - ax, by - ay) * 0.09} ${bx} ${by}`;
            const p = progress(frame, (times[i + 1] - 0.35) * fps, (times[i + 1] + 0.35) * fps, smooth);
            return p > 0 && <path key={i} d={d} pathLength={1} strokeDasharray="1 1.2" strokeDashoffset={1 - p} fill="none" stroke={t.alert} strokeWidth={9} strokeLinecap="round" />;
          })}
          {spots.map((s, i) => {
            const [x, y] = pin(s);
            return <g key={i}><circle cx={x + 5} cy={y + 9} r={18} fill="#00140A" fillOpacity={0.35} /><circle cx={x} cy={y} r={18} fill={t.alert} /><circle cx={x - 6} cy={y - 6} r={5} fill="#FFFFFF" fillOpacity={0.8} /></g>;
          })}
        </svg>
      </div>
    </AbsoluteFill>
  );
}

function Reel({ scene, times }: { scene: Data; times: number[] }) {
  const frame = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const tall = H > W, n = scene.items.length, mid = room(scene, tall).y;
  const w = W * (tall ? 0.86 : 0.5), h = Math.min(H * 0.56, w * 0.72), gap = w * 0.035, edge = h * 0.14, step = w + gap;
  let at = 0;
  for (let i = 1; i < n; i++) at += progress(frame, (times[i] - 0.25) * fps, (times[i] + 0.2) * fps, smooth);
  const now = Math.round(at), hole = edge * 0.62;
  const slide = W / 2 - w / 2 - at * step + (1 - progress(frame, 0, 18)) * W;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: -W * 0.05, top: H * mid - h / 2 - edge, width: W * 1.1, height: h + edge * 2, backgroundColor: "#0C100E", transform: "rotate(-1.6deg)", overflow: "hidden", boxShadow: "0 26px 60px rgba(12,8,4,0.5)" }}>
        <svg width={W * 1.1} height={h + edge * 2} style={{ position: "absolute", left: 0, top: 0 }}>
          {Array.from({ length: Math.ceil((W * 1.2) / (hole * 1.7)) + 1 }, (_, i) => {
            const pitch = hole * 1.7, x = (i - 1) * pitch + (((slide % pitch) + pitch) % pitch);
            return <g key={i} fill="#F4F1E4"><rect x={x} y={(edge - hole * 0.8) / 2} width={hole} height={hole * 0.8} rx={7} /><rect x={x} y={h + edge + (edge - hole * 0.8) / 2} width={hole} height={hole * 0.8} rx={7} /></g>;
          })}
        </svg>
        {scene.items.map((item, i) => {
          const x = slide + W * 0.05 + i * step;
          if (x > W * 1.2 || x < -w * 1.1) return null;
          return <div key={i} style={{ position: "absolute", left: x, top: edge, width: w, height: h, overflow: "hidden", borderRadius: 10, opacity: 1 - clamp(Math.abs(i - at), 0, 1) * 0.55 }}><Shot item={item} whole /></div>;
        })}
      </div>
      {scene.items[now]?.caption && Math.abs(at - now) < 0.3 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: H * mid + h / 2 + edge + 8, display: "flex", justifyContent: "center" }}>
          <Strip key={now} start={(now ? times[now] : 0.3) * fps + 3} kind="accent" size={tall ? 48 : 40}>{scene.items[now].caption}</Strip>
        </div>
      )}
    </AbsoluteFill>
  );
}

export function PhotosScene({ scene }: { scene: Data }) {
  const { t, f } = useStyle();
  const { width: W, height: H } = useVideoConfig();
  const n = scene.items.length;
  const times = scene.items.map((_, i) => photoAt(i, n, scene.durationInSeconds));
  const Layout = { pile: Pile, board: Board, reel: Reel }[scene.layout];
  return (
    <AbsoluteFill>
      {scene.layout === "board" ? <MapBackdrop /> : <ContourBackdrop />}
      <Vignette />
      {n ? <Layout scene={scene} times={times} /> : (
        <AbsoluteFill style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ ...displayType(f, 52), color: t.ink, border: `8px dashed ${t.accent}`, borderRadius: 30, padding: "110px 90px", textAlign: "center", maxWidth: W * 0.8 }}>Drop your pictures and clips here</div>
        </AbsoluteFill>
      )}
      <TitleStrips headline={scene.headline} style={H > W ? { left: 70, top: 150 } : { left: 80, top: 60 }} />
    </AbsoluteFill>
  );
}
