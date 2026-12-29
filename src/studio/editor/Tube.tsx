// Choosing a part of a YouTube video: paste the link, watch it in YouTube's own
// player, mark where the clip starts and ends, and it becomes a scene.
import { useEffect, useRef, useState } from "react";
import { Play, X } from "lucide-react";
import { blankScene, type Scene } from "../schema";
import { withScene } from "../actions";
import { useTube } from "../scenes/TubeLive";
import { clip, clockOf, MOST, readTime, startIn, tubeId, watchUrl } from "../tube";
import { button, CheckField, iconButton, note, primary, TextField, warn } from "./fields";
import { useStudio } from "./store";

/** Which scene the clip goes into; without one it becomes a new scene. */
export type Tubing = { link?: string; sceneId?: string };

export function Tube({ of }: { of: Tubing }) {
  const { sb, setTubing, addScenes, update, player: film, say } = useStudio();
  const had = sb.scenes.find((s) => s.id === of.sceneId);
  const old = had?.type === "framedClip" ? had : null;
  const first = of.link ?? (old?.tube ? watchUrl(old.tube.id, old.startFromSeconds) : "");
  const began = old?.tube ? old.startFromSeconds : startIn(first);
  const [link, setLink] = useState(first);
  const [start, setStart] = useState(clockOf(began));
  const [end, setEnd] = useState(clockOf(began + (old?.tube ? old.durationInSeconds : 15)));
  const [typed, setTyped] = useState<string | null>(old?.tube?.title || null);
  const [sound, setSound] = useState(!(old?.tube && old.muted));
  const dialog = useRef<HTMLDialogElement>(null), box = useRef<HTMLDivElement>(null);
  const id = tubeId(link);
  const { player, problem } = useTube(box, id, readTime(start) ?? 0);

  useEffect(() => {
    film.current?.pause();
    dialog.current?.showModal();
  }, [film]);

  const from = readTime(start), to = readTime(end), good = from !== null && to !== null && to > from;
  const part = good ? clip(from, to) : null;
  const name = typed ?? player?.getVideoData?.().title ?? "";
  const now = () => Math.round((player?.getCurrentTime() ?? 0) * 10) / 10;
  const text = (s: number) => clockOf(s) + (s % 1 >= 0.05 ? (s % 1).toFixed(1).slice(1) : "");
  const paste = (v: string) => {
    setLink(v);
    setTyped(null);
    const at = startIn(v);
    if (at) { setStart(clockOf(at)); setEnd(clockOf(at + 15)); }
  };

  function add() {
    if (!id || !part) return;
    const made = { tube: { id, title: name.slice(0, 200) }, startFromSeconds: part.start, durationInSeconds: part.seconds, muted: !sound, speed: 1, mediaUrl: "", mediaType: undefined, mediaName: undefined };
    if (old) update((x) => withScene(x, old.id, (s) => ({ ...s, ...made }) as Scene));
    else addScenes([blankScene("framedClip", made)]);
    setTubing(null);
    say("Your clip is in the film. Press Play to watch it.");
  }

  return (
    <dialog ref={dialog} aria-label="Clip from YouTube" onClose={() => setTubing(null)}
      className="m-auto max-h-[94dvh] w-[min(40rem,94vw)] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-2xl backdrop:bg-black/60">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">Clip from YouTube</h2>
        <button type="button" className={iconButton} aria-label="Close" onClick={() => setTubing(null)}><X size={17} /></button>
      </div>
      <TextField label="Video link" value={link} placeholder="https://www.youtube.com/watch?v=…" onChange={paste} />
      {link.trim() && !id && <p className={warn + " mt-1"}>That is not a link to one YouTube video.</p>}
      {id && <div ref={box} className="mt-3 aspect-video w-full overflow-hidden rounded-xl bg-[#1C1B1F]" />}
      {problem && <p role="alert" className={warn + " mt-2"}>{problem}</p>}
      {id && (
        <div className="mt-3 space-y-3">
          <p className={note}>Watch the video, pause where your clip should start and press the button under Start. Do the same for End. You can also type the times.</p>
          <div className="grid grid-cols-2 gap-3">
            {([["Start", start, setStart], ["End", end, setEnd]] as const).map(([label, value, set]) => (
              <div key={label} className="space-y-1.5">
                <TextField label={label} value={value} placeholder="1:20" onChange={set} />
                <button type="button" className={button + " w-full"} disabled={!player} onClick={() => set(text(now()))}>{label} where the video is</button>
              </div>
            ))}
          </div>
          {part ? (
            <p className={note} role="status">
              Your clip runs {part.seconds} second{part.seconds === 1 ? "" : "s"}.{to! - from! > MOST && ` One scene holds up to 2 minutes, so it stops at ${clockOf(part.start + part.seconds)}. Add the rest as a second clip.`}
            </p>
          ) : <p className={warn}>Give a start and an end, such as 1:20 and 1:45. The end comes after the start.</p>}
          <button type="button" className={button} disabled={!player || !part} onClick={() => player?.loadVideoById({ videoId: id, startSeconds: part!.start, endSeconds: part!.start + part!.seconds })}><Play size={14} /> Play my clip</button>
          <TextField label="Name on the card" value={name} onChange={setTyped} />
          <CheckField label="Play the video’s sound" checked={sound} onChange={setSound} />
          <p className={note}>YouTube does not let other apps copy its videos, so the clip plays here through YouTube’s own player, in the editor and full screen, with the internet on. A video file you download shows a card with the name, the times and the link in its place. The player comes from YouTube, so YouTube can tell what you watch, and it may run an advert first.</p>
          {/* Always in reach, however short the screen. */}
          <div className="sticky -bottom-4 -mx-4 bg-[var(--paper)] px-4 py-3">
            <button type="button" className={primary + " w-full"} disabled={!part} onClick={add}>{old?.tube ? "Keep these times" : "Add to my film"}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
