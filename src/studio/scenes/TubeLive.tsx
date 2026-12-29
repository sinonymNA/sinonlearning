// YouTube's own player, for the editor only. A saved video never has it: the
// exporter and stills give no TubeLive, so the scene's card is all they draw.
// It follows the film, so nothing here is part of what a frame looks like.
import { createContext, useContext, useEffect, useRef, useState, type RefObject } from "react";
import { useBufferState } from "remotion";
import { HOME } from "../tube";

/** Is the film playing? null where nothing can be played (a saved file, a still). */
export const TubeLive = createContext<boolean | null>(null);

export type YTPlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(seconds: number, ahead: boolean): void; destroy(): void;
  cueVideoById(what: { videoId: string; startSeconds: number }): void;
  loadVideoById(what: { videoId: string; startSeconds: number; endSeconds?: number }): void;
  getCurrentTime(): number; getDuration(): number; getPlayerState(): number; getVideoData?(): { title?: string };
  mute(): void; unMute(): void; setVolume(percent: number): void;
};
type YT = { Player: new (at: HTMLElement, options: object) => YTPlayer };
type Page = Window & { YT?: YT; onYouTubeIframeAPIReady?: () => void };
export const PLAYING = 1, PAUSED = 2, BUFFERING = 3;

let api: Promise<YT> | null = null;
// Asked for only when a YouTube clip is on screen.
function youtube(): Promise<YT> {
  return (api ??= new Promise<YT>((done, fail) => {
    const page = window as Page;
    if (page.YT?.Player) return done(page.YT);
    const before = page.onYouTubeIframeAPIReady;
    page.onYouTubeIframeAPIReady = () => { before?.(); done(page.YT!); };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { api = null; script.remove(); fail(new Error("unreachable")); };
    document.head.append(script);
  }));
}

// Why YouTube would not play it, in words.
const whyNot = (code: number) => (code === 101 || code === 150 ? "The owner of this video does not let it play on other sites. Pick another upload of it." : code === 100 || code === 2 ? "YouTube has no public video at that link." : "YouTube could not play this video here.");

/** A player of `id` inside `box`, ready to be told what to do. */
export function useTube(box: RefObject<HTMLDivElement | null>, id: string | null, start: number) {
  const [player, setPlayer] = useState<YTPlayer | null>(null);
  const [state, setState] = useState(-1);
  const [problem, setProblem] = useState("");
  const from = useRef(start);
  useEffect(() => {
    from.current = start;
  });
  useEffect(() => {
    const holder = box.current;
    if (!id || !holder) return;
    let made: YTPlayer | null = null, gone = false;
    youtube().then((yt) => {
      if (gone) return;
      const at = holder.appendChild(document.createElement("div")); // YouTube swaps this for its frame
      made = new yt.Player(at, {
        host: HOME, videoId: id, width: "100%", height: "100%",
        playerVars: { playsinline: 1, rel: 0, start: Math.floor(from.current), origin: location.origin },
        events: {
          onReady: () => !gone && setPlayer(made),
          onStateChange: (e: { data: number }) => !gone && setState(e.data),
          onError: (e: { data: number }) => !gone && setProblem(whyNot(e.data)),
        },
      });
    }, () => !gone && setProblem("YouTube could not be reached. Some school networks block it."));
    return () => {
      gone = true;
      made?.destroy();
      holder.replaceChildren();
      setPlayer(null);
      setState(-1);
      setProblem("");
    };
  }, [box, id]);
  return { player, state, problem };
}

/** The clip in the film: shows the second `at` of the video, and plays while the film plays. */
export function TubePlayer({ id, at, over, muted, volume }: { id: string; at: number; over: boolean; muted: boolean; volume: number }) {
  const playing = useContext(TubeLive) === true && !over;
  const box = useRef<HTMLDivElement>(null);
  const { player, state, problem } = useTube(box, id, at);
  const want = useRef(at), cued = useRef(-1);
  useEffect(() => {
    want.current = at;
  });

  useEffect(() => {
    if (!player) return;
    if (muted) player.mute();
    else { player.unMute(); player.setVolume(Math.round(volume * 100)); }
  }, [player, muted, volume]);

  // The film waits while YouTube gets going, though never for long: a phone may
  // want the video tapped before it will play.
  const { delayPlayback } = useBufferState();
  const waiting = useRef<{ unblock: () => void } | null>(null);
  const release = () => { waiting.current?.unblock(); waiting.current = null; };
  useEffect(() => {
    if (!player || !playing) return;
    player.seekTo(want.current, true);
    player.playVideo();
    waiting.current = delayPlayback();
    const give = setTimeout(release, 5000);
    return () => {
      clearTimeout(give);
      release();
      player.pauseVideo();
    };
  }, [player, playing, delayPlayback]);
  useEffect(() => {
    if (state === PLAYING || problem) release();
  }, [state, problem]);

  useEffect(() => {
    if (!player) return;
    const now = player.getPlayerState();
    if (playing) {
      if (now === PLAYING && Math.abs(player.getCurrentTime() - at) > 1.2) player.seekTo(at, true);
    } else if (now === PAUSED) {
      if (Math.abs(player.getCurrentTime() - at) > 0.25) player.seekTo(at, true);
    } else if (now !== PLAYING && now !== BUFFERING && Math.abs(cued.current - at) > 0.25) {
      cued.current = at; // a video not yet started would start if it were sought
      player.cueVideoById({ videoId: id, startSeconds: at });
    }
  }, [player, playing, at, id]);

  return <div ref={box} data-testid="tube" style={{ position: "absolute", inset: 0, borderRadius: 18, overflow: "hidden", pointerEvents: "auto" }} />;
}
