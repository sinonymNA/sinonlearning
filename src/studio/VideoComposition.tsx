// The whole episode as one Remotion composition. The preview player and the
// MP4 export both render exactly this component.
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { palette, sceneFrames, sceneStarts, type MapScene as MapSceneData, type Scene, type Storyboard } from "./schema";
import { captionAt } from "./text";
import { playable } from "./media";
import { MapScene } from "./scenes/MapScene";
import { FramedClipScene } from "./scenes/FramedClipScene";
import { DataCalloutScene } from "./scenes/DataCalloutScene";
import { fonts, progress, usePortrait } from "./scenes/shared";

export type VideoProps = { storyboard: Storyboard };

function Captions({ text }: { text: string }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const portrait = usePortrait();
  const now = captionAt(text, portrait ? 46 : 72, frame / durationInFrames);
  if (!now) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: portrait ? 150 : 46, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          maxWidth: portrait ? 900 : 1500,
          padding: "14px 28px",
          borderRadius: 12,
          backgroundColor: "rgba(2,6,23,0.85)",
          fontFamily: fonts.sans,
          fontWeight: 500,
          fontSize: portrait ? 44 : 38,
          lineHeight: 1.3,
          color: palette.ink,
          textAlign: "center",
        }}
      >
        {now}
      </div>
    </div>
  );
}

function SceneBody({ scene, storyboard, index }: { scene: Scene; storyboard: Storyboard; index: number }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { meta, scenes } = storyboard;
  const before = scenes[index - 1],
    after = scenes[index + 1];
  // Map-to-map cuts are one continuous camera move; everything else dips to dark.
  const flows = (a?: Scene, b?: Scene) => a?.type === "map" && b?.type === "map" && a.projection === b.projection;
  const fadeIn = flows(before, scene) ? 1 : progress(frame, 0, 9);
  const fadeOut = flows(scene, after) ? 1 : 1 - progress(frame, durationInFrames - 9, durationInFrames - 1);
  return (
    <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>
      {scene.type === "map" && (
        <MapScene scene={scene} meta={meta} previous={flows(before, scene) ? (before as MapSceneData) : null} />
      )}
      {scene.type === "framedClip" && <FramedClipScene scene={scene} meta={meta} />}
      {scene.type === "dataCallout" && <DataCalloutScene scene={scene} />}
      {meta.showCaptions && scene.narrationText.trim() && <Captions text={scene.narrationText} />}
    </AbsoluteFill>
  );
}

export function VideoComposition({ storyboard }: VideoProps) {
  const { meta, scenes } = storyboard;
  const voice = playable(meta.voiceoverUrl);
  const lengths = scenes.map((s) => sceneFrames(s, meta.fps));
  const starts = sceneStarts(storyboard);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1120" }}>
      {scenes.map((scene, i) => (
        <Sequence key={scene.id} name={scene.id} from={starts[i]} durationInFrames={lengths[i]}>
          <SceneBody scene={scene} storyboard={storyboard} index={i} />
        </Sequence>
      ))}
      {voice && <Audio src={voice} />}
    </AbsoluteFill>
  );
}
