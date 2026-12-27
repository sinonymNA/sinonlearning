// Filming yourself: a mirror, your own words to read, and a frame to hang the
// result in. The picture and the voice are recorded side by side, so the voice
// behaves like any other take (captions, pauses, music that makes room).
import { useEffect, useRef, useState } from "react";
import { Camera, Check, RotateCcw, Square, X } from "lucide-react";
import { withScene } from "../actions";
import { addMedia, refOf } from "../media";
import { newLayer, type Scene } from "../schema";
import { ChoiceField, iconButton, lime, button } from "./fields";
import { clock, useSceneVoice } from "./Recorder";
import { useStudio } from "./store";

type Take = { video: Blob; voice: Blob; url: string };
const pick = (types: string[]) => types.find((t) => MediaRecorder.isTypeSupported(t));

// Where a person stands in each shape of video, clear of the captions.
function placeFor(size: "corner" | "big", width: number, height: number) {
  if (size === "big") return width > height ? { x: 0.5, y: 0.43, w: 0.53, aspect: 1.35 } : width === height ? { x: 0.5, y: 0.43, w: 0.66, aspect: 1 } : { x: 0.5, y: 0.45, w: 0.8, aspect: 0.82 };
  return width > height ? { x: 0.83, y: 0.52, w: 0.23, aspect: 0.82 } : width === height ? { x: 0.78, y: 0.56, w: 0.32, aspect: 0.82 } : { x: 0.7, y: 0.6, w: 0.44, aspect: 0.82 };
}

export function Selfie({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const { sb, update, say } = useStudio();
  const keepVoice = useSceneVoice();
  const mirror = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const live = useRef<{ stop: () => void; cancel: () => void } | null>(null);
  const [state, setState] = useState<"opening" | "ready" | "counting" | "recording" | "saving">("opening");
  const [count, setCount] = useState(3);
  const [seconds, setSeconds] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [problem, setProblem] = useState("");
  const [size, setSize] = useState<"corner" | "big">(scene.type === "canvas" && !scene.layers.length ? "big" : "corner");

  useEffect(() => {
    let gone = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { echoCancellation: false, noiseSuppression: true } }).then(
      (s) => {
        if (gone) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (mirror.current) mirror.current.srcObject = s;
        setState("ready");
      },
      (e: Error) => setProblem(e.name === "NotAllowedError" ? "The camera is blocked. Allow the camera and microphone for this page in the browser's address bar, then open this again." : "No camera and microphone were found."),
    );
    return () => {
      gone = true;
      live.current?.cancel();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => () => { if (take) URL.revokeObjectURL(take.url); }, [take]);
  function roll() {
    const s = stream.current;
    if (!s) return;
    const vt = pick(["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]), at = pick(["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]);
    const recs = [new MediaRecorder(new MediaStream(s.getVideoTracks()), { mimeType: vt, videoBitsPerSecond: 5_000_000 }), new MediaRecorder(new MediaStream(s.getAudioTracks()), { mimeType: at, audioBitsPerSecond: 160_000 })];
    const parts: Blob[][] = [[], []], began = performance.now();
    let keep = true, left = 2;
    const timer = setInterval(() => setSeconds((performance.now() - began) / 1000), 200);
    recs.forEach((r, i) => {
      r.ondataavailable = (e) => e.data.size && parts[i].push(e.data);
      r.onstop = () => {
        if (--left) return;
        clearInterval(timer);
        live.current = null;
        if (!keep) return;
        const video = new Blob(parts[0], { type: (vt ?? "video/webm").split(";")[0] });
        setTake({ video, voice: new Blob(parts[1], { type: (at ?? "audio/webm").split(";")[0] }), url: URL.createObjectURL(video) });
        setState("ready");
      };
    });
    recs.forEach((r) => r.start());
    live.current = { stop: () => recs.forEach((r) => r.state !== "inactive" && r.stop()), cancel: () => { keep = false; clearInterval(timer); recs.forEach((r) => r.state !== "inactive" && r.stop()); } };
    setSeconds(0);
    setState("recording");
  }
  useEffect(() => {
    if (state !== "counting") return;
    const t = setTimeout(() => (count > 1 ? setCount(count - 1) : roll()), 700);
    return () => clearTimeout(t);
  });
  async function use() {
    if (!take) return;
    setState("saving");
    try {
      const m = await addMedia(take.video, "Me on camera.webm");
      const me = newLayer("image", { ...placeFor(size, sb.meta.width, sb.meta.height), mediaUrl: refOf(m), mediaType: "video", mediaName: "Me on camera", style: "frame", start: 0, enter: "none", muted: true });
      // Filming again takes the place of the last take.
      update((x) => withScene(x, scene.id, (s) => ({ ...s, layers: [...s.layers.filter((l) => !(l.kind === "image" && l.mediaName === "Me on camera")), me] })));
      await keepVoice(scene.id, take.voice, "Voice.webm");
      onClose();
    } catch (e) {
      say((e as Error).message, true);
      setState("ready");
    }
  }
  const again = () => { setTake(null); setTimeout(() => { if (mirror.current) mirror.current.srcObject = stream.current; }, 0); };
  const rolling = state === "recording";
  return (
    <div role="dialog" aria-label="Film yourself" className="fixed inset-0 z-50 flex flex-col gap-4 bg-[var(--strong)] p-4 text-white sm:p-8">
      <div className="flex items-center justify-between text-sm text-[var(--on-strong)]">
        <span>{take ? "Your take" : "Look at the lens, not at yourself"}</span>
        <button type="button" className={iconButton + " !text-white hover:!bg-[var(--strong-2)]"} aria-label="Close the camera" onClick={onClose}><X size={18} /></button>
      </div>
      {!take && scene.narrationText.trim() && <p className="mx-auto max-h-[28dvh] max-w-3xl overflow-y-auto text-balance text-center text-xl font-semibold leading-snug sm:text-3xl">{scene.narrationText}</p>}
      <div className="relative mx-auto min-h-0 w-full max-w-4xl flex-1">
        {problem ? <p role="alert" className="m-auto max-w-md pt-10 text-center text-base">{problem}</p> : take ? <video src={take.url} controls autoPlay playsInline className="size-full rounded-xl object-contain" /> : <video ref={mirror} autoPlay muted playsInline className="size-full -scale-x-100 rounded-xl object-contain" />}
        {state === "counting" && <span className="absolute inset-0 flex items-center justify-center text-8xl font-bold drop-shadow-lg">{count}</span>}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {take ? (
          <>
            <div className="rounded-lg bg-[var(--paper)] px-3 py-2"><ChoiceField label="How large" value={size} options={[["corner", "In the corner"], ["big", "Centre stage"]]} onChange={setSize} /></div>
            <button type="button" className={button} disabled={state === "saving"} onClick={again}><RotateCcw size={15} /> Again</button>
            <button type="button" className={lime} disabled={state === "saving"} onClick={() => void use()}><Check size={16} /> {state === "saving" ? "Saving…" : "Use it"}</button>
          </>
        ) : rolling ? (
          <>
            <span className="flex items-center gap-2 text-sm font-bold"><span className="size-3 rounded-full bg-[#FF5A4E]" /> {clock(seconds)}</span>
            <button type="button" className={lime} onClick={() => live.current?.stop()}><Square size={14} fill="currentColor" /> Stop</button>
          </>
        ) : <button type="button" className={lime} disabled={state !== "ready"} onClick={() => { setCount(3); setState("counting"); }}><Camera size={16} /> Start</button>}
      </div>
    </div>
  );
}
