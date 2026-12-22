// A document you read along with: the camera closes in on a line, a marker
// runs over it, and what it says (and what it means) comes up underneath.
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { docAt } from "../doc";
import { playable } from "../media";
import type { SceneOf } from "../schema";
import { spotTimes } from "../sound";
import { spoken, todoIn } from "../type";
import { ContourBackdrop, displayType, Lines, MovingType, Paper, Picture, progress, smooth, Strip, usePop, useStyle, Vignette } from "./shared";

export function DocumentScene({ scene }: { scene: SceneOf<"document"> }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const pop = usePop();
  const hung = t.world === "museum", tall = H > W, src = playable(scene.mediaUrl);
  const { place, w, h, now } = docAt(scene, frame / fps, W, H, hung), times = spotTimes(scene);
  const s = hung ? 1 : pop(1), pad = Math.max(10, Math.min(w, h) * 0.025), spot = scene.spots[now];
  const iw = w - pad * 2, ih = h - pad * 2, says = spoken(scene.caption), from = spoken(scene.sourceLabel), still = now < 0;
  const cardW = tall ? W - 150 : W === H ? W - 130 : 1480;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <ContourBackdrop />
      <Vignette />
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, transformOrigin: "0 0", opacity: Math.min(1, s * 1.5), transform: `translate(${place.x}px, ${place.y + (1 - s) * 220}px) scale(${place.k})` }}>
        <Paper w={w} h={h} pad={pad} seed={8} rough={5} lamp={hung && !tall}>
          {src ? <Picture src={src} type={scene.mediaType} fit="cover" /> : (
            <div style={{ width: iw, height: ih, backgroundColor: "#EFE3C6", color: "#4A3822", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", ...displayType(f, 46) }}>{todoIn(scene.caption) || "Add a letter, a treaty, a front page"}</div>
          )}
          {/* The rest of the page steps back while a line is read. */}
          {spot && <div style={{ position: "absolute", left: spot.x * iw - 8, top: spot.y * ih - 4, width: spot.w * iw + 16, height: spot.h * ih + 8, borderRadius: 3, boxShadow: `0 0 0 ${Math.round(w + h)}px rgba(30,16,4,0.26)`, opacity: progress(frame, times[now] * fps + 8, times[now] * fps + 30) }} />}
          {scene.spots.map((x, i) => {
            const on = progress(frame, (times[i] + 0.55) * fps, (times[i] + 1.35) * fps, smooth), here = i === now ? 1 : 0.45;
            if (on <= 0) return null;
            return <div key={i} style={{ position: "absolute", left: x.x * iw - 4, top: x.y * ih, width: (x.w * iw + 8) * on, height: x.h * ih, backgroundColor: "#FFD23F", opacity: here, mixBlendMode: "multiply" }} />;
          })}
        </Paper>
      </div>
      {still && (says || from) && (
        <div style={{ position: "absolute", left: tall ? 70 : 90, right: tall ? 70 : 90, bottom: tall ? 400 : 130, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          {says && <Strip start={14} kind="card" size={tall ? 46 : 36}>{says}</Strip>}
          {from && <Strip start={20} kind="card" size={tall ? 32 : 26}>{from}</Strip>}
        </div>
      )}
      {spot && (spot.words.trim() || spot.plain.trim()) && (
        <Reading key={now} spot={spot} start={times[now] * fps + 16} w={cardW} left={(W - cardW) / 2} top={tall ? H * 0.52 : H * 0.525} h={tall ? H * 0.27 : W === H ? H * 0.32 : H * 0.33} />
      )}
    </AbsoluteFill>
  );
}

function Reading({ spot, start, w, left, top, h }: { spot: SceneOf<"document">["spots"][number]; start: number; w: number; left: number; top: number; h: number }) {
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const on = progress(frame, start, start + 12), words = spot.words.trim(), plain = spot.plain.trim(), both = words && plain, big = H > W ? 78 : W === H ? 58 : 62;
  if (on <= 0) return null;
  const inner = w - 84;
  return (
    <div style={{ position: "absolute", left, top, width: w, height: h, display: "flex", flexDirection: "column", alignItems: "stretch", opacity: on, transform: `translateY(${(1 - on) * 40}px)` }}>
      {words && (
        <div style={{ backgroundColor: t.card, padding: "22px 42px 26px", boxShadow: "0 18px 34px rgba(12,8,4,0.4)", borderLeft: `14px solid ${t.accent}` }}>
          <MovingType text={`“${words}”`} w={inner} h={both ? h * 0.42 : h * 0.72} max={big} start={start + 4} gap={1.4} color={t.onCard} />
        </div>
      )}
      {plain && (
        <div style={{ backgroundColor: t.accent, padding: "18px 42px 22px", marginLeft: both ? 40 : 0, marginTop: both ? -4 : 0, width: "fit-content", maxWidth: w - (both ? 40 : 0), opacity: progress(frame, start + (both ? 26 : 4), start + (both ? 38 : 16)) }}>
          <Lines text={plain} w={Math.min(inner - 40, inner)} h={both ? h * 0.3 : h * 0.7} max={both ? big * 0.78 : big} style={{ color: t.onAccent, width: "fit-content" }} />
        </div>
      )}
    </div>
  );
}
