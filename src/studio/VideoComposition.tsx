// The whole episode as one Remotion composition. The preview player and the
// MP4 export both render exactly this component.
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Freeze, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { sceneFrames, sceneStarts, type MapScene as MapSceneData, type Meta, type Scene, type Storyboard, type Transition } from "./schema";
import { captionWords } from "./text";
import { cuesFor } from "./sound";
import { playable } from "./media";
import { MapScene } from "./scenes/MapScene";
import { FramedClipScene } from "./scenes/FramedClipScene";
import { DataCalloutScene } from "./scenes/DataCalloutScene";
import { CanvasScene, QuoteScene, TimelineScene, TitleScene, VersusScene } from "./scenes/StoryScenes";
import { Layers } from "./scenes/Layers";
import { dice, Grain, progress, smooth, StyleProvider, usePortrait, useStyle } from "./scenes/shared";

export type VideoProps = { storyboard: Storyboard };

// "flow" is one continuous camera move from map to map.
export type Arrival = Exclude<Transition, "auto"> | "flow";
const variety: Arrival[] = ["wipe", "zoom", "paper", "push", "iris"];
export function arrivals({ meta, scenes }: Storyboard): Arrival[] {
  return scenes.map((s, i) => {
    const before = scenes[i - 1];
    if (!before) return "cut";
    const pick = s.transition ?? meta.transition;
    if (pick !== "auto") return pick;
    if (s.type === "map" && before.type === "map" && s.projection === before.projection) return "flow";
    return variety[(i - 1) % variety.length];
  });
}

function Captions({ text, seconds, style }: { text: string; seconds?: number; style: Meta["captions"] }) {
  const { t, f, length } = useStyle();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = style === "pop";
  const groups = useMemo(() => captionWords(text, pop ? (portrait ? 20 : 30) : portrait ? 44 : 70), [text, pop, portrait]);
  // With a recording, words follow the voice; otherwise they fill the scene.
  const span = seconds ? Math.min(length, seconds * fps) : length * 0.96;
  const now = frame / span;
  const group = groups.find((g) => g[g.length - 1].to > now) ?? (seconds ? undefined : groups[groups.length - 1]);
  if (!group || frame >= length) return null; // gone before the next scene arrives
  const size = pop ? (portrait ? 74 : 60) : portrait ? 44 : 38;
  const land = progress(frame, group[0].from * span, group[0].from * span + 5);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: portrait ? 210 : 42, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          maxWidth: portrait ? 960 : 1600, padding: pop ? "10px 26px 14px" : "12px 28px 14px", backgroundColor: t.landSide, color: "#FFFFFF", borderRadius: pop ? 16 : 8,
          fontFamily: f.text, fontWeight: pop ? 800 : 600, fontSize: size, lineHeight: 1.25, textAlign: "center", transform: pop ? `scale(${0.92 + land * 0.08})` : undefined,
        }}
      >
        {group.map((w, i) => (
          <span key={i} style={{ color: pop && now >= w.from && now < w.to ? (t.accent === "#0E9F5E" ? "#5BE59B" : t.accent) : undefined }}>{w.text + (i < group.length - 1 ? " " : "")}</span>
        ))}
      </div>
    </div>
  );
}

export function SceneContent({ scene, previous }: { scene: Scene; previous: MapSceneData | null }) {
  return (
    <AbsoluteFill>
      {scene.type === "map" && <MapScene scene={scene} previous={previous} />}
      {scene.type === "framedClip" && <FramedClipScene scene={scene} />}
      {scene.type === "dataCallout" && <DataCalloutScene scene={scene} />}
      {scene.type === "title" && <TitleScene scene={scene} />}
      {scene.type === "quote" && <QuoteScene scene={scene} />}
      {scene.type === "timeline" && <TimelineScene scene={scene} />}
      {scene.type === "versus" && <VersusScene scene={scene} />}
      {scene.type === "canvas" && <CanvasScene scene={scene} />}
      <Layers layers={scene.layers} />
    </AbsoluteFill>
  );
}

// Brings a scene on screen, and moves it off again as the next one arrives.
function Travel({ arrive, leave, length, span, children }: { arrive: Arrival; leave: Arrival; length: number; span: number; children: ReactNode }) {
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const inn = progress(frame, 0, span, smooth), out = leave === "cut" || leave === "flow" ? 0 : progress(frame, length, length + span, smooth);
  const style: CSSProperties = {};
  let over: ReactNode = null;
  if (inn < 1) {
    if (arrive === "fade") style.opacity = inn;
    if (arrive === "push") style.transform = `translateX(${(1 - inn) * 100}%)`;
    if (arrive === "zoom") {
      style.opacity = Math.min(1, inn * 1.8);
      style.transform = `scale(${1.3 - inn * 0.3})`;
    }
    if (arrive === "iris") style.clipPath = `circle(${inn * Math.hypot(width, height) * 0.52}px at 50% 50%)`;
    if (arrive === "wipe") {
      const lean = height * 0.22, edge = -lean - 260 + inn * (width + lean * 2 + 520);
      const bar = (from: number, wide: number) => `M${edge + from + lean} 0h${wide}L${edge + from + wide - lean} ${height}h${-wide}Z`;
      style.clipPath = `polygon(0 0,${edge + lean}px 0,${edge - lean}px ${height}px,0 ${height}px)`;
      over = (
        <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
          <path d={bar(-2, 90)} fill={t.accent} />
          <path d={bar(86, 60)} fill="#FFFFFF" />
          <path d={bar(144, 110)} fill={t.highlight} />
        </svg>
      );
    }
    if (arrive === "paper") {
      const roll = dice(21), y = height + 90 - inn * (height + 200);
      const jag = Array.from({ length: 34 }, (_, i) => [(i / 33) * width, y + roll() * 34] as const);
      style.clipPath = `polygon(${jag.map(([a, b]) => `${a.toFixed(0)}px ${b.toFixed(0)}px`).join(",")},${width}px ${height + 200}px,0 ${height + 200}px)`;
      const lip = jag.map(([a, b]) => `${a.toFixed(0)} ${(b - 26 - roll() * 22).toFixed(0)}`);
      over = (
        <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
          <path d={`M${lip.join("L")}L${[...jag].reverse().map(([a, b]) => `${a.toFixed(0)} ${b.toFixed(0)}`).join("L")}Z`} fill="#FFFFFF" />
        </svg>
      );
    }
  }
  const leaving: CSSProperties = {};
  if (out > 0) {
    if (leave === "push") leaving.transform = `translateX(${out * -100}%)`;
    if (leave === "zoom") leaving.transform = `scale(${1 + out * 0.5})`;
    if (leave === "paper") leaving.transform = `translateY(${out * -12}%)`;
  }
  return (
    <AbsoluteFill style={leaving}>
      <AbsoluteFill style={{ ...style, overflow: "hidden" }}>{children}</AbsoluteFill>
      {over}
    </AbsoluteFill>
  );
}

function Watermark({ text }: { text: string }) {
  const { t, f } = useStyle();
  const portrait = usePortrait();
  return (
    <div style={{ position: "absolute", right: portrait ? 50 : 56, top: portrait ? 70 : 46, padding: "6px 16px 8px", backgroundColor: t.landSide, color: "#FFFFFF", fontFamily: f.text, fontWeight: 700, fontSize: 25, opacity: 0.88 }}>{text}</div>
  );
}

function Music({ src, volume, quiet }: { src: string; volume: number; quiet: [number, number][] }) {
  const { fps, durationInFrames } = useVideoConfig();
  const level = (frame: number) => {
    // 0 away from speech, 1 inside it, with a third of a second to move between.
    const near = Math.max(0, ...quiet.map(([a, b]) => Math.min(1, Math.max(0, 1 - Math.max(a - frame, frame - b) / (fps / 3)))));
    const edge = Math.min(1, frame / (fps * 0.5), Math.max(0, durationInFrames - frame) / (fps * 1.2));
    return volume * (1 - near * 0.7) * edge;
  };
  return <Audio src={src} loop volume={level} loopVolumeCurveBehavior="extend" />;
}

export function VideoComposition({ storyboard }: VideoProps) {
  const { meta, scenes } = storyboard;
  const { fps } = meta;
  const starts = sceneStarts(storyboard);
  const arrive = arrivals(storyboard);
  const voice = playable(meta.voiceoverUrl), music = playable(meta.musicUrl);
  const total = starts[starts.length - 1] + sceneFrames(scenes[scenes.length - 1], fps);
  const speech = scenes.flatMap((s, i): [number, number][] => (playable(s.voiceUrl) ? [[starts[i], starts[i] + (s.voiceSeconds ?? s.durationInSeconds) * fps]] : []));
  const quiet: [number, number][] = !meta.duckMusic ? [] : voice ? [[0, total]] : speech;
  return (
    <AbsoluteFill style={{ backgroundColor: "#04140C" }}>
      {scenes.map((scene, i) => {
        const length = sceneFrames(scene, fps);
        const leave = arrive[i + 1] ?? "cut";
        const span = Math.min(Math.round(fps * 0.6), length, i + 1 < scenes.length ? sceneFrames(scenes[i + 1], fps) : length);
        const stay = leave === "cut" || leave === "flow" ? 0 : span;
        const before = scenes[i - 1];
        return (
          <Sequence key={scene.id} name={scene.id} from={starts[i]} durationInFrames={length + stay}>
            <StyleProvider meta={meta} length={length}>
              <Travel arrive={arrive[i]} leave={leave} length={length} span={Math.min(Math.round(fps * 0.6), length)}>
                <Freeze frame={length - 1} active={(f) => f >= length}>
                  <SceneContent scene={scene} previous={arrive[i] === "flow" && before?.type === "map" ? before : null} />
                </Freeze>
                {meta.captions !== "off" && scene.narrationText.trim() && <Captions text={scene.narrationText} seconds={scene.voiceUrl ? scene.voiceSeconds : undefined} style={meta.captions} />}
              </Travel>
            </StyleProvider>
          </Sequence>
        );
      })}
      <StyleProvider meta={meta} length={total}>
        {meta.watermark && <Watermark text={meta.watermark} />}
        {meta.grain && <Grain />}
      </StyleProvider>
      {scenes.map((s, i) => {
        const src = playable(s.voiceUrl);
        return (
          src && (
            <Sequence key={s.id} from={starts[i]} durationInFrames={sceneFrames(s, fps)} layout="none">
              <Audio src={src} />
            </Sequence>
          )
        );
      })}
      {meta.soundEffects &&
        scenes.flatMap((s, i) =>
          cuesFor(s, arrive[i] === "flow" ? "cut" : (arrive[i] as Transition)).map((c, k) => (
            <Sequence key={`${s.id}-${k}`} from={starts[i] + Math.round(c.at * fps)} durationInFrames={Math.round(fps * 1.2)} layout="none">
              <Audio src={`/studio/sfx/${c.sound}.wav`} volume={c.volume} />
            </Sequence>
          )),
        )}
      {voice && <Audio src={voice} />}
      {music && <Music src={music} volume={meta.musicVolume} quiet={quiet} />}
    </AbsoluteFill>
  );
}
