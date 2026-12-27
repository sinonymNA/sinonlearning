// Stop and think: a question on the board, a clock that runs down, and then
// the answer.
import { AbsoluteFill, Freeze, useCurrentFrame, useVideoConfig } from "remotion";
import { useMemo } from "react";
import type { Scene, SceneOf } from "../schema";
import { questionTimes } from "../sound";
import { FLOOR, heading } from "../upright";
import { PlayScene } from "./PlayScene";
import { ContourBackdrop, displayType, Dressed, inkOn, Lines, MovingType, progress, smooth, Strip, usePop, useStyle, Vignette } from "./shared";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// After an acted scene the question stands in front of its last picture, held still and dimmed, so the story does not stop for a slide.
const onDark = { ink: "#FFFFFF", muted: "#D9DCE6", contour: "#4A4F63", card: "#FFFFFF", onCard: "#141414", accent: "#FFE14A", onAccent: "#141414", bright: "#FFE14A", world: undefined };
export function QuestionScene({ scene, previous }: { scene: SceneOf<"question">; previous?: Scene | null }) {
  const { fps } = useVideoConfig(), before = previous?.type === "play" ? previous : null;
  const still = useMemo(() => before && { ...before, sign: "", chapter: "", word: undefined, steps: [], cuts: before.cuts.map((c) => ({ ...c, big: "", tag: undefined, acts: c.acts.map((a) => ({ ...a, says: "" })) })) }, [before]);
  if (!still) return <Asked scene={scene} />;
  return (
    <AbsoluteFill>
      <Freeze frame={Math.max(0, Math.round(still.durationInSeconds * fps) - 3)}><PlayScene scene={still} /></Freeze>
      <AbsoluteFill style={{ backgroundColor: "#0E1120", opacity: 0.76 }} />
      <Dressed colors={onDark}><Asked scene={scene} over /></Dressed>
    </AbsoluteFill>
  );
}

function Asked({ scene, over }: { scene: SceneOf<"question">; over?: boolean }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const pop = usePop();
  const tall = H > W, square = H === W, q = questionTimes(scene);
  const n = scene.choices.length, right = scene.choices.findIndex((c) => same(c, scene.answer));
  const told = scene.answer.trim() ? progress(frame, q.up * fps, q.up * fps + 12) : 0;
  const w = tall || square ? 920 : n ? 860 : 1560, side = !tall && !square && n > 0;
  const sentence = scene.answer.trim() && right < 0;
  // On a phone the answers share what the question leaves above the captions.
  const above = tall && n ? heading(scene.question || "Your question", f, w, 400, 150) : null, left0 = above ? FLOOR - 110 - (scene.kicker.trim() ? 126 : 0) - above.lines.length * above.line - 120 - (sentence ? 250 : 130) - 26 * (n - 1) : 0;
  const cw = tall || square ? 920 : 800, ch = tall ? Math.min(190, Math.max(96, left0 / Math.max(1, n))) : square ? Math.min(100, 400 / Math.max(1, n)) : Math.min(150, 540 / Math.max(1, n));
  const left = 1 - progress(frame, q.ready * fps, q.up * fps, (x) => x), seconds = Math.max(0, Math.ceil(q.up - frame / fps));
  const bar = tall || square ? 920 : 1560;
  return (
    <AbsoluteFill>
      {!over && <ContourBackdrop />}
      {!over && <Vignette />}
      <AbsoluteFill style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: tall ? 60 : square ? 26 : 44, padding: tall ? `110px 80px ${H - FLOOR}px` : square ? "50px 80px 80px" : "80px 180px 130px" }}>
        <div style={{ display: "flex", flexDirection: side ? "row" : "column", alignItems: side ? "center" : "flex-start", gap: side ? 60 : tall ? 60 : 26, width: bar }}>
          <div style={{ width: side ? 700 : w }}>
            {scene.kicker.trim() && <Strip start={2} kind="accent" size={tall ? 48 : 40} style={{ marginBottom: tall ? 34 : 22 }}>{scene.kicker}</Strip>}
            <MovingType text={scene.question || "Your question"} w={side ? 700 : w} h={tall ? (n ? 400 : 760) : square ? (n ? 270 : 460) : n ? 560 : 420} max={tall ? 150 : square ? 100 : n ? 116 : 150} start={5} />
          </div>
          {n > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: tall ? 26 : 18 }}>
              {scene.choices.map((c, i) => {
                const s = pop(q.choice(i) * fps), good = told > 0 && i === right, bg = good ? t.accent : t.card, ink = good ? t.onAccent : t.onCard;
                return (
                  <div key={i} style={{ width: cw, height: ch, display: "flex", alignItems: "center", gap: 26, padding: "0 30px", backgroundColor: bg, borderRadius: t.world ? 6 : 18, opacity: Math.min(1, s * 1.4) * (told && right >= 0 && !good ? 1 - told * 0.6 : 1), transform: `translateX(${(1 - s) * 120}px) scale(${good ? 1 + told * 0.03 : 1})`, boxShadow: "0 12px 26px rgba(10,6,2,0.28)" }}>
                    <div style={{ width: ch * 0.56, height: ch * 0.56, flexShrink: 0, borderRadius: ch, backgroundColor: good ? t.onAccent : t.accent, color: good ? t.accent : t.onAccent, display: "flex", alignItems: "center", justifyContent: "center", ...displayType(f, ch * 0.32) }}>{"ABCD"[i]}</div>
                    <Lines text={c || "…"} w={cw - ch * 0.56 - 96} h={ch * 0.86} max={tall ? 66 : 54} style={{ color: ink }} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div style={{ position: "relative", width: bar, height: !sentence ? (tall ? 130 : 90) : tall ? 250 : square ? 130 : 160 }}>
          {/* The clock gives way to the answer. */}
          <div style={{ position: "absolute", left: 0, top: tall ? 60 : 34, width: bar, display: "flex", alignItems: "center", gap: 28, opacity: progress(frame, 14, 26) * (1 - told) }}>
            <div style={{ position: "relative", flex: 1, height: 22, borderRadius: 11, backgroundColor: t.contour }}>
              <div style={{ position: "absolute", left: 0, top: 0, height: 22, borderRadius: 11, width: `${left * 100}%`, backgroundColor: t.accent }} />
            </div>
            <div style={{ width: 90, textAlign: "right", color: t.ink, ...displayType(f, 66) }}>{seconds}</div>
          </div>
          {sentence && told > 0 && (
            <div style={{ position: "absolute", left: 0, top: 0, width: bar, opacity: told, transform: `translateY(${(1 - smooth(told)) * 40}px)`, backgroundColor: t.accent, borderRadius: t.world ? 6 : 18, padding: "18px 34px" }}>
              <Lines text={scene.answer} w={bar - 68} h={tall ? 210 : square ? 90 : 120} max={tall ? 78 : 60} style={{ color: inkOn(t.accent) }} />
            </div>
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
