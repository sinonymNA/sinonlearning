// The last card: who made this, and where everything in it came from.
import { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { fitSize, linesOf } from "../type";
import { ContourBackdrop, displayType, progress, Strip, useStyle, Vignette } from "./shared";

function Person({ role, name, w, max, start }: { role: string; name: string; w: number; max: number; start: number }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const on = progress(frame, start, start + 18);
  const { size, lines } = useMemo(() => {
    const words = name.split(/\s+/).filter(Boolean), size = fitSize(name || "Name", f, w, max * 2.4, max);
    return { size, lines: linesOf(name, f, w, size).map((l) => l.map((i) => words[i]).join(" ")) };
  }, [name, f, w, max]);
  return (
    <div style={{ opacity: on, transform: `translateY(${(1 - on) * 40}px)`, width: w }}>
      <div style={{ fontFamily: f.text, fontWeight: 600, fontSize: Math.max(34, max * 0.32), lineHeight: 1.25, color: t.muted }}>{role}</div>
      <div style={{ ...displayType(f, size), color: t.ink, whiteSpace: "nowrap" }}>{lines.length ? lines.map((l, i) => <div key={i}>{l}</div>) : <span style={{ opacity: 0.4 }}>Your name</span>}</div>
    </div>
  );
}

export function CreditsScene({ scene }: { scene: SceneOf<"credits"> }) {
  const { t, f } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const tall = height > width, square = height === width;
  const people = scene.people.length ? scene.people : [{ role: "", name: "" }];
  const sources = scene.sources.map((s) => s.trim()).filter(Boolean);
  const beside = !tall && !square && sources.length > 0;
  const w = tall || square ? 920 : beside ? 860 : 1500;
  const max = people.length > 3 ? 78 : people.length > 1 ? (tall ? 118 : 96) : tall ? 170 : 150;
  // Every source has to fit, so a long list is set smaller.
  const letters = sources.reduce((n, s) => n + Math.max(46, s.length + 8), 0);
  const small = Math.min(tall ? 36 : 28, Math.max(17, Math.sqrt(((beside ? 760 : 920) * (tall ? 560 : beside ? 620 : 260)) / (letters * 0.55 * 1.42 || 1))));
  return (
    <AbsoluteFill>
      <ContourBackdrop />
      <Vignette />
      <AbsoluteFill style={{ display: "flex", flexDirection: beside ? "row" : "column", alignItems: beside ? "center" : "flex-start", justifyContent: "center", gap: tall ? 80 : beside ? 90 : 40, padding: tall ? "150px 80px 330px" : square ? "70px 80px 90px" : "60px 110px 150px" }}>
        <div style={{ width: w }}>
          {scene.headline && <Strip start={2} kind="accent" size={tall ? 48 : 40} style={{ marginBottom: 34 }}>{scene.headline}</Strip>}
          <div style={{ display: "flex", flexDirection: "column", gap: tall ? 40 : 26 }}>{people.map((p, i) => <Person key={i} {...p} w={w} max={max} start={8 + i * 6} />)}</div>
        </div>
        {sources.length > 0 && (
          <div style={{ width: beside ? 760 : 920, opacity: progress(frame, 24, 42), borderTop: `4px solid ${t.accent}`, paddingTop: 22 }}>
            <div style={{ fontFamily: f.text, fontWeight: 700, fontSize: Math.max(26, small * 1.15), color: t.ink, marginBottom: 12 }}>{scene.sourcesTitle}</div>
            {sources.map((s, i) => <div key={i} style={{ fontFamily: f.text, fontWeight: 600, fontSize: small, lineHeight: 1.34, color: t.muted, marginBottom: small * 0.3 }}>{s}</div>)}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
