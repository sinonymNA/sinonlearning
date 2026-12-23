// The picture people see before they press play.
import { AbsoluteFill, Freeze, useVideoConfig } from "remotion";
import { useMemo } from "react";
import { HostLayer } from "./scenes/HostLayer";
import { displayType, inkOn, StyleProvider, useStyle } from "./scenes/shared";
import { fullFrame } from "./formats";
import { cutAspect, plainHost } from "./host";
import { sceneAt } from "./actions";
import { sceneStarts, totalFrames, type Post, type Storyboard } from "./schema";
import { fitSize, linesOf } from "./type";
import { unstar } from "./text";
import { VideoComposition } from "./VideoComposition";

// The moment it shows when nobody picked one: the first scene that is more than a card, complete.
export function thumbFrame(sb: Storyboard, post: Post): number {
  if (post.thumb.at !== undefined) return Math.min(totalFrames(sb) - 1, Math.round(post.thumb.at * sb.meta.fps));
  const i = Math.max(0, sb.scenes.findIndex((s) => s.type !== "title" && s.type !== "credits" && s.type !== "question"));
  return Math.min(totalFrames(sb) - 1, fullFrame(sb.scenes[i], sceneStarts(sb)[i] / sb.meta.fps, sb.meta.fps));
}
function Over({ thumb }: { thumb: Post["thumb"] }) {
  const { t, f } = useStyle(), { width: W, height: H } = useVideoConfig(), left = thumb.side === "left", you = thumb.you !== "none";
  const words = unstar(thumb.words).trim(), room = W * (you ? 0.56 : 0.86), h = H * 0.56, pad = 0.2;
  const { size, lines } = useMemo(() => {
    const size = fitSize(words, f, room, h, H * 0.27, pad * 2), list = words.split(/\s+/).filter(Boolean);
    return { size, lines: linesOf(words, f, room - size * pad * 2, size).map((l) => l.map((i) => list[i]).join(" ")) };
  }, [words, f, room, h, H]);
  const tall = H * 0.86, wide = tall * cutAspect;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {(words || you) && <AbsoluteFill style={{ background: `linear-gradient(${left ? 90 : 270}deg, rgba(8,18,20,0.5) 0%, rgba(8,18,20,0.12) 55%, rgba(8,18,20,0) 100%)` }} />}
      {words && (
        <div style={{ position: "absolute", [left ? "left" : "right"]: W * 0.045, top: H * 0.09, width: room, display: "flex", flexDirection: "column", alignItems: left ? "flex-start" : "flex-end", transform: `rotate(${left ? -2 : 2}deg)` }}>
          {lines.map((l, i) => <div key={i} style={{ ...displayType(f, size), whiteSpace: "nowrap", backgroundColor: i % 2 ? "#FFFFFF" : t.accent, color: i % 2 ? "#14201F" : inkOn(t.accent), padding: `${size * 0.05}px ${size * pad}px ${size * 0.1}px`, marginTop: i ? size * 0.06 : 0, boxShadow: `0 ${size * 0.05}px ${size * 0.14}px rgba(0,0,0,0.35)` }}>{l}</div>)}
        </div>
      )}
      {thumb.you !== "none" && <div style={{ position: "absolute", [left ? "right" : "left"]: W * 0.012, bottom: 0, width: wide, height: tall }}><HostLayer l={{ kind: "host", pose: thumb.you, flip: !left, id: "you", x: 0, y: 0, w: 0, rotation: 0, opacity: 1, start: 0, enter: "none", exit: "none", motion: "none" }} w={wide} seconds={0.35} said={[]} /></div>}
    </AbsoluteFill>
  );
}
export function ThumbComposition({ storyboard: sb, post }: { storyboard: Storyboard; post: Post }) {
  const frame = thumbFrame(sb, post), at = sceneAt(sb, frame).index, you = post.thumb.you !== "none";
  // The author is in the picture once: big in front, not small at the table as well.
  // And the scene's own words make way for the big ones.
  const said = !!post.thumb.words.trim(), board = useMemo(() => ({ ...sb, meta: { ...sb.meta, captions: "off" as const, ...(you ? { host: undefined } : {}) }, scenes: said ? sb.scenes.map((s) => ("headline" in s ? { ...s, headline: "", ...(s.type === "tabletop" ? { number: "" } : {}) } : s) as typeof s) : sb.scenes }), [sb, you, said]);
  return (
    <AbsoluteFill data-scene={at}>
      <Freeze frame={frame}><VideoComposition storyboard={board} /></Freeze>
      <StyleProvider meta={useMemo(() => ({ ...sb.meta, host: sb.meta.host ?? plainHost }), [sb.meta])} length={totalFrames(sb)}><Over thumb={post.thumb} /></StyleProvider>
    </AbsoluteFill>
  );
}
