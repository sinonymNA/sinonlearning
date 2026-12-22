// The episode as a printed poster, in the same look as the video.
import { AbsoluteFill, useVideoConfig } from "remotion";
import type { Storyboard } from "./schema";
import { posterOf } from "./formats";
import { playable } from "./media";
import { displayType, Lines, MovingType, Paper, Picture, StyleProvider, useStyle, Vignette, ContourBackdrop } from "./scenes/shared";
import { TurningGlobe } from "./scenes/StoryScenes";

export const posterSize = { width: 1600, height: 2400 };
// Drawn at its last frame, so everything that moves has arrived.
export const POSTER_FRAME = 240;

export function PosterComposition({ storyboard: sb }: { storyboard: Storyboard }) {
  return (
    <StyleProvider meta={sb.meta} length={POSTER_FRAME}>
      <Sheet sb={sb} />
    </StyleProvider>
  );
}

function Sheet({ sb }: { sb: Storyboard }) {
  const { t, f } = useStyle();
  const { width: W, height: H } = useVideoConfig();
  const p = posterOf(sb), src = playable(p.picture?.url), m = t.world === "newsreel" || t.world === "journal" ? 170 : 130, w = W - m * 2;
  const top = t.world ? 190 : 150, headH = 760, foot = 300, pic = { w: Math.min(w - 60, 1180), h: 940 };
  const cut = p.picture?.aspect ? Math.min(pic.w / p.picture.aspect, pic.h) : pic.h, picW = p.picture?.aspect ? cut * p.picture.aspect : pic.w;
  return (
    <AbsoluteFill style={{ backgroundColor: t.bg, overflow: "hidden" }}>
      <ContourBackdrop />
      <Vignette />
      <div style={{ position: "absolute", left: m, top, width: w }}>
        {p.kicker && <div style={{ backgroundColor: t.accent, color: t.onAccent, width: "fit-content", padding: "12px 30px 16px", marginBottom: 40, ...displayType(f, 60) }}>{p.kicker}</div>}
        <MovingType text={p.title} w={w} h={headH - (p.kicker ? 150 : 0)} max={280} start={0} />
      </div>
      {src ? (
        <div style={{ position: "absolute", left: (W - picW) / 2 - 24, top: top + headH + 60 + (pic.h - cut) / 2, transform: t.world === "museum" ? undefined : "rotate(-1.6deg)" }}>
          <Paper w={picW + 48} h={cut + 48} pad={24} seed={6} rough={9}><Picture src={src} type="image" fit="cover" /></Paper>
        </div>
      ) : (
        <div style={{ position: "absolute", left: 0, top: t.world === "museum" ? -110 : -300, width: W, height: H }}><TurningGlobe centered={false} place={p.place} /></div>
      )}
      <div style={{ position: "absolute", left: 0, bottom: 0, width: W, height: foot, backgroundColor: t.landSide, display: "flex", flexDirection: "column", justifyContent: "center", padding: `0 ${m}px` }}>
        {p.question && <Lines text={p.question} w={w} h={150} max={76} style={{ color: "#FFFFFF" }} />}
        {p.by && <div style={{ fontFamily: f.text, fontWeight: 700, fontSize: 40, lineHeight: 1.3, color: "#FFFFFF", opacity: 0.85, marginTop: 12 }}>{p.by}</div>}
      </div>
    </AbsoluteFill>
  );
}
