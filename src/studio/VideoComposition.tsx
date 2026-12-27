// The whole episode as one Remotion composition. The preview player and the
// MP4 export both render exactly this component.
import { useMemo } from "react";
import { AbsoluteFill, Freeze, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { sceneFrames, sceneStarts, type Meta, type Scene, type Storyboard, type Transition } from "./schema";
import { captionWords } from "./text";
import type { World } from "./themes";
import { themeOf } from "./look";
import { readableOn } from "./tidy";
import { saidIn } from "./table/standing";
import { cuesFor } from "./sound";
import { loudness, ownCaptions } from "./strips";
import { musicLevel, musicPlan, type Stretch } from "./music";
import { cameraAt, cssOf } from "./camera";
import { storyAt } from "./era";
import { playable } from "./media";
import { Basis, EconScene } from "./scenes/econ/EconScene";
import { EconContext } from "./scenes/econ/context";
import { MapScene } from "./scenes/MapScene";
import { FramedClipScene } from "./scenes/FramedClipScene";
import { DataCalloutScene } from "./scenes/DataCalloutScene";
import { BattleScene } from "./scenes/BattleScene";
import { CanvasScene, QuoteScene, TimelineScene, TitleScene } from "./scenes/StoryScenes";
import { VersusScene } from "./scenes/VersusScene";
import { DocumentScene } from "./scenes/DocumentScene";
import { DiveScene } from "./scenes/DiveScene";
import { PhotosScene } from "./scenes/PhotosScene";
import { CreditsScene } from "./scenes/CreditsScene";
import { TabletopScene } from "./scenes/TabletopScene";
import { PlayScene } from "./scenes/PlayScene";
import { QuestionScene } from "./scenes/QuestionScene";
import { Layers } from "./scenes/Layers";
import { Effects, useJolt } from "./scenes/Effects";
import { spanOf, stays, Travel, type Arrival } from "./scenes/Travel";
import { BehindWords, displayType, fitLine, Grain, progress, StyleProvider, usePortrait, useStyle } from "./scenes/shared";

export type VideoProps = { storyboard: Storyboard };

const variety: Arrival[] = ["wipe", "zoom", "paper", "push", "iris", "ink", "film", "flash", "blinds"];
// A journal turns its pages; in a museum you walk to the next piece.
const inWorld: Record<World, Arrival[]> = { journal: ["page", "paper", "page", "ink"], museum: ["walk"], warroom: ["push", "paper", "wipe", "push"], newsreel: ["film", "iris", "film", "clock"], comic: ["push", "wipe", "zoom", "blinds"], casefile: ["flash", "paper", "push", "flash"] };
export function arrivals({ meta, scenes }: Storyboard): Arrival[] {
  const world = themeOf(meta).world, list = world ? inWorld[world] : variety;
  return scenes.map((s, i) => {
    const before = scenes[i - 1];
    if (!before) return "cut";
    const pick = s.transition ?? meta.transition;
    if (pick !== "auto") return pick;
    if (s.type === "map" && before.type === "map" && s.projection === before.projection) return "flow";
    if (s.type === "econ" && before.type === "econ") return "flow"; // the same things carry on
    return list[(i - 1) % list.length];
  });
}

function Captions({ text, seconds, speech, style }: { text: string; seconds?: number; speech?: [number, number][]; style: Meta["captions"] }) {
  const { t, f, length } = useStyle();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const portrait = usePortrait();
  const pop = style === "pop";
  const huge = style === "loud", bold = style === "bold";
  const groups = useMemo(() => captionWords(text, huge ? 13 : bold ? (portrait ? 17 : 26) : pop ? (portrait ? 20 : 30) : portrait ? 44 : 70, seconds, seconds ? speech : undefined), [text, huge, bold, pop, portrait, seconds, speech]);
  // With a recording, words follow the voice; otherwise they fill the scene.
  const span = seconds ? Math.min(length, seconds * fps) : length * 0.96;
  const now = frame / span;
  // Each group comes up as its first word is said, and stays through a breath but not a long silence.
  const at = groups.findLastIndex((g) => g[0].from <= now + (2 / span)), last = groups[at];
  const group = !last || (seconds && (now - last[last.length - 1].to) * seconds > 0.7) ? undefined : last;
  if (!group || frame >= length) return null; // gone before the next scene arrives
  const size = pop ? (portrait ? 74 : 60) : portrait ? 44 : 38;
  const land = progress(frame, group[0].from * span, group[0].from * span + 5), said = readableOn(t.accent, t.landSide);
  if (bold) {
    // Large and still: only the word being said has a colour.
    const px = fitLine(group.map((w) => w.text).join(" "), f, portrait ? 880 : 1400, portrait ? 104 : 84), lift = progress(frame, group[0].from * span, group[0].from * span + 4);
    return (
      <div data-captions style={{ position: "absolute", left: 0, right: 0, bottom: portrait ? 260 : 56, display: "flex", justifyContent: "center" }}>
        <div style={{ ...displayType(f, px), lineHeight: 1.1, whiteSpace: "nowrap", WebkitTextStroke: `${px * 0.17}px #141414`, paintOrder: "stroke fill", transform: `scale(${1.07 - 0.07 * lift})` }}>
          {group.map((w, i) => <span key={i} style={{ color: now >= w.from && now < w.to ? "#FFE14A" : "#FFFFFF" }}>{w.text + (i < group.length - 1 ? " " : "")}</span>)}
        </div>
      </div>
    );
  }
  if (huge) {
    // Two or three words at a time, as large as they fit, each group in another colour and at another angle.
    const words = group.map((w) => w.text).join(" "), px = fitLine(words, { ...f, upper: true }, portrait ? 800 : 1200, portrait ? 138 : 112), bright = ["#FFE14A", "#6DF08A", "#5CD6FF", "#FF8AC2"][at % 4], lift = progress(frame, group[0].from * span, group[0].from * span + 4);
    return (
      <div data-captions style={{ position: "absolute", left: 0, right: 0, bottom: portrait ? 250 : 56, display: "flex", justifyContent: "center" }}>
        <div style={{ ...displayType(f, px), textTransform: "uppercase", lineHeight: 1.1, whiteSpace: "nowrap", WebkitTextStroke: `${px * 0.17}px #141414`, paintOrder: "stroke fill", transform: `scale(${1.28 - 0.28 * lift}) rotate(${[-2.5, 2, -1, 3][at % 4]}deg)` }}>
          {group.map((w, i) => <span key={i} style={{ color: now >= w.from ? bright : "#FFFFFF" }}>{w.text + (i < group.length - 1 ? " " : "")}</span>)}
        </div>
      </div>
    );
  }
  return (
    <div data-captions style={{ position: "absolute", left: 0, right: 0, bottom: portrait ? 210 : 42, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          maxWidth: portrait ? 960 : 1600, padding: pop ? "10px 26px 14px" : "12px 28px 14px", backgroundColor: t.landSide, color: "#FFFFFF", borderRadius: t.world ? 4 : pop ? 16 : 8,
          fontFamily: f.text, fontWeight: pop ? 800 : 600, fontSize: size, lineHeight: 1.25, textAlign: "center", transform: pop ? `scale(${0.92 + land * 0.08})` : undefined,
        }}
      >
        {group.map((w, i) => (
          <span key={i} style={{ color: pop && now >= w.from && now < w.to ? (t.accent === "#0E9F5E" ? "#5BE59B" : t.world === "journal" ? "#F2BE5C" : said) : undefined }}>{w.text + (i < group.length - 1 ? " " : "")}</span>
        ))}
      </div>
    </div>
  );
}

// Scenes with a backdrop or a map, where banknotes and confetti can fall behind the words.
const roomBehind = (s: Scene) => s.type !== "dive" && s.type !== "tabletop" && s.type !== "play" && !(s.type === "versus" && s.layout === "split") && !(s.type === "framedClip" && s.frameStyle === "fullBleed");

export function SceneContent({ scene, previous }: { scene: Scene; previous: Scene | null }) {
  const jolt = useJolt(scene.effects);
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  // An economics scene starts from where the camera was when the last one ended.
  const from = scene.type === "econ" && previous?.type === "econ" && previous.shots.length ? cameraAt(previous.shots, previous.durationInSeconds) : undefined, moving = scene.shots.length > 0 || !!from;
  const said = useMemo(() => (scene.layers.some((l) => l.kind === "host") ? saidIn(scene) : undefined), [scene]);
  const lens = moving ? cssOf(cameraAt(scene.shots, frame / fps, from), width, height) : undefined;
  const inside = (
    <AbsoluteFill style={jolt ? { transform: jolt } : undefined}>
      {scene.type === "map" && <MapScene scene={scene} previous={previous?.type === "map" ? previous : null} />}
      {scene.type === "framedClip" && <FramedClipScene scene={scene} />}
      {scene.type === "dataCallout" && <DataCalloutScene scene={scene} />}
      {scene.type === "title" && <TitleScene scene={scene} />}
      {scene.type === "quote" && <QuoteScene scene={scene} />}
      {scene.type === "timeline" && <TimelineScene scene={scene} />}
      {scene.type === "versus" && <VersusScene scene={scene} />}
      {scene.type === "canvas" && <CanvasScene scene={scene} />}
      {scene.type === "dive" && <DiveScene scene={scene} />}
      {scene.type === "photos" && <PhotosScene scene={scene} />}
      {scene.type === "credits" && <CreditsScene scene={scene} />}
      {scene.type === "document" && <DocumentScene scene={scene} />}
      {scene.type === "battle" && <BattleScene scene={scene} />}
      {scene.type === "econ" && <EconScene scene={scene} previous={previous?.type === "econ" ? previous : null} />}
      {scene.type === "play" && <PlayScene scene={scene} />}
      {scene.type === "tabletop" && <TabletopScene scene={scene} />}
      {scene.type === "question" && <QuestionScene scene={scene} previous={previous} />}
      <Layers layers={scene.layers} said={said} />
    </AbsoluteFill>
  );
  const content = moving ? <AbsoluteFill style={{ overflow: "hidden" }}><AbsoluteFill style={{ transform: lens, transformOrigin: "0 0" }}>{inside}</AbsoluteFill></AbsoluteFill> : inside;
  if (scene.type === "econ" && !scene.effects.length) return <AbsoluteFill>{content}<Basis scene={scene} /></AbsoluteFill>;
  if (!scene.effects.length) return content;
  const behind = roomBehind(scene) ? scene.effects.filter((e) => e === "money" || e === "confetti") : [];
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <BehindWords.Provider value={behind.length ? <Effects list={behind} behind /> : null}>{content}</BehindWords.Provider>
      <Effects list={scene.effects.filter((e) => !(behind as string[]).includes(e))} />
      {scene.type === "econ" && <Basis scene={scene} />}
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

// One stretch of music. `level` is worked out for the whole episode, so the
// same silence falls on every stretch it touches.
function Music({ src, volume, quiet, plan, stretch, fades }: { src: string; fades: Meta["mix"]; volume: number; quiet: [number, number][]; plan: ReturnType<typeof musicPlan>; stretch: Stretch }) {
  const { fps } = useVideoConfig();
  const from = Math.round(stretch.from * fps);
  const level = (f: number) => {
    const frame = f + from;
    // 0 away from speech, 1 inside it, with a third of a second to move between.
    const near = Math.max(0, ...quiet.map(([a, b]) => Math.min(1, Math.max(0, 1 - Math.max(a - frame, frame - b) / (fps / 3)))));
    return volume * (1 - near * 0.7) * musicLevel(plan, stretch, frame / fps, fades);
  };
  return (
    <Sequence from={from} durationInFrames={Math.max(1, Math.round((stretch.to - stretch.from) * fps))} layout="none">
      <Audio src={src} loop volume={level} loopVolumeCurveBehavior="extend" />
    </Sequence>
  );
}

export function VideoComposition({ storyboard }: VideoProps) {
  const { meta, scenes } = storyboard;
  const { fps } = meta;
  const starts = sceneStarts(storyboard);
  const arrive = arrivals(storyboard);
  const voice = playable(meta.voiceoverUrl), music = musicPlan(storyboard);
  const total = starts[starts.length - 1] + sceneFrames(scenes[scenes.length - 1], fps);
  // Down for the whole of a take, not up and down between its words.
  const speech = scenes.flatMap((s, i): [number, number][] => (playable(s.voiceUrl) ? [[starts[i], starts[i] + (s.voiceSeconds ?? s.durationInSeconds) * fps]] : []));
  const own = ownCaptions(storyboard);
  const quiet: [number, number][] = !meta.duckMusic ? [] : voice ? [[0, total]] : speech;
  return (
    <EconContext.Provider value={storyboard.econ}>
    <AbsoluteFill style={{ backgroundColor: "#0B0A08" }}>
      {scenes.map((scene, i) => {
        const length = sceneFrames(scene, fps);
        const leave = arrive[i + 1] ?? "cut";
        const span = Math.min(spanOf(arrive[i], fps), length);
        const stay = stays(leave) ? Math.min(spanOf(leave, fps), sceneFrames(scenes[i + 1], fps)) : 0;
        const before = scenes[i - 1];
        return (
          <Sequence key={scene.id} name={scene.id} from={starts[i]} durationInFrames={length + stay}>
            <StyleProvider meta={meta} length={length} story={storyAt(storyboard, i)}>
              <Travel arrive={arrive[i]} leave={leave} length={length} span={span} leaveSpan={stay}>
                <Freeze frame={length - 1} active={(f) => f >= length}>
                  <SceneContent scene={scene} previous={arrive[i] === "flow" && before?.type === scene.type ? before : scene.type === "question" && before?.type === "play" ? before : null} />
                </Freeze>
                {meta.captions !== "off" && !own && scene.narrationText.trim() && <Captions text={scene.narrationText} seconds={scene.voiceUrl ? scene.voiceSeconds : undefined} speech={scene.speech} style={meta.captions} />}
              </Travel>
            </StyleProvider>
          </Sequence>
        );
      })}
      <StyleProvider meta={meta} length={total}>
        {meta.captions !== "off" && own && scenes.flatMap((s, i) => s.captions.map((c) => {
          const long = Math.max(1, Math.round((c.to - c.at) * fps));
          return <Sequence key={`${s.id}-${c.id}`} from={starts[i] + Math.round(c.at * fps)} durationInFrames={long} layout="none"><StyleProvider meta={meta} length={long}><Captions text={c.text} seconds={c.to - c.at} style={meta.captions} /></StyleProvider></Sequence>;
        }))}
        {meta.watermark && <Watermark text={meta.watermark} />}
        {meta.grain && <Grain />}
      </StyleProvider>
      {scenes.map((s, i) => {
        const src = playable(s.voiceUrl);
        return (
          src && (
            <Sequence key={s.id} from={starts[i]} durationInFrames={sceneFrames(s, fps)} layout="none">
              <Audio src={src} volume={meta.mix.voice} />
            </Sequence>
          )
        );
      })}
      {meta.soundEffects &&
        scenes.flatMap((s, i) =>
          cuesFor(s, arrive[i] === "flow" ? "cut" : (arrive[i] as Transition), arrive[i] === "flow" ? scenes[i - 1] : null).map((c, k) => (
            <Sequence key={`${s.id}-${k}`} from={starts[i] + Math.round(c.at * fps)} durationInFrames={Math.round(fps * 1.9)} layout="none">
              <Audio src={`/studio/sfx/${c.sound}.wav`} volume={c.volume * meta.mix.effects} />
            </Sequence>
          )),
        )}
      {voice && <Audio src={voice} volume={meta.mix.voice} />}
      {scenes.flatMap((s, i) => s.sounds.map((c) => {
        const src = playable(c.url);
        return src && (
          <Sequence key={`${s.id}-${c.id}`} from={starts[i] + Math.round(c.at * fps)} durationInFrames={Math.max(1, Math.round(c.seconds * fps))} layout="none">
            <Audio src={src} trimBefore={Math.round(c.skip * fps)} volume={(f) => loudness(c, f / fps)} />
          </Sequence>
        );
      }))}
      {music.stretches.map((s, i) => {
        const src = s.track === "own" ? playable(meta.musicUrl) : `/studio/music/${s.track}.mp3`;
        return src && <Music key={i} src={src} volume={meta.musicVolume} fades={meta.mix} quiet={quiet} plan={music} stretch={s} />;
      })}
    </AbsoluteFill>
    </EconContext.Provider>
  );
}
