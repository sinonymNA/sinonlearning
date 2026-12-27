// Recording a voice in the browser: one scene at a time from the inspector, or
// the whole script from the teleprompter.
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Mic, Square, X } from "lucide-react";
import { addMedia, refOf } from "../media";
import { button, iconButton, lime } from "./fields";
import { fitTake } from "../moments";
import { landedNote } from "./Timing";
import { speechIn } from "./listen";
import { useStudio } from "./store";

export function useRecorder(onDone: (blob: Blob) => void, onError: (text: string) => void) {
  const [state, setState] = useState<"idle" | "waiting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const live = useRef<{ rec: MediaRecorder; stream: MediaStream; timer: ReturnType<typeof setInterval>; keep: boolean } | null>(null);
  const stop = useCallback((keep = true) => {
    const l = live.current;
    if (!l) return;
    l.keep = keep;
    if (l.rec.state !== "inactive") l.rec.stop();
  }, []);
  useEffect(() => () => stop(false), [stop]);
  async function start() {
    if (live.current || state !== "idle") return;
    setState("waiting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true } });
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 160000 });
      const parts: Blob[] = [];
      const began = performance.now();
      const mine = { rec, stream, keep: true, timer: setInterval(() => setSeconds((performance.now() - began) / 1000), 200) };
      live.current = mine;
      rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.onstop = () => {
        clearInterval(mine.timer);
        stream.getTracks().forEach((t) => t.stop());
        live.current = null;
        setState("idle");
        if (mine.keep) onDone(new Blob(parts, { type: (type ?? "audio/webm").split(";")[0] }));
      };
      rec.start();
      setSeconds(0);
      setState("recording");
    } catch (e) {
      setState("idle");
      onError((e as Error).name === "NotAllowedError" ? "The microphone is blocked. Allow it for this page in the browser's address bar, then try again." : "No microphone was found.");
    }
  }
  return { state, seconds, start, stop };
}

// Saves a voice for a scene, makes the scene exactly long enough for it, and
// lands what it names on the words.
export function useSceneVoice() {
  const { update, say } = useStudio();
  const now = useRef(update); // the edits made while a take was being saved are kept
  useEffect(() => {
    now.current = update;
  });
  return async (sceneId: string, blob: Blob, name: string) => {
    try {
      const m = await addMedia(blob, name);
      const speech = await speechIn(blob);
      let landed: string[] = [];
      now.current((sb) => ({
        ...sb,
        scenes: sb.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          const taken = fitTake(s, refOf(m), m.seconds ?? 0, speech);
          landed = taken.landed;
          return taken.scene;
        }),
      }));
      if (landed.length) say(landedNote(landed));
    } catch (e) {
      say((e as Error).message, true);
    }
  };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function SceneRecorder() {
  const { scene, say, player } = useStudio();
  const save = useSceneVoice();
  const target = useRef(scene.id);
  const r = useRecorder((blob) => void save(target.current, blob, "Voice.webm"), (t) => say(t, true));
  return r.state === "recording" ? (
    <button type="button" className={button + " !border-[#E5383B] !text-[#B3261E]"} onClick={() => r.stop()}>
      <Square size={14} fill="currentColor" /> Stop, {clock(r.seconds)}
    </button>
  ) : (
    <button type="button" className={button} disabled={r.state === "waiting"}
      onClick={() => {
        target.current = scene.id;
        player.current?.pause();
        void r.start();
      }}>
      <Mic size={14} /> {scene.voiceUrl ? "Record again" : "Record voice"}
    </button>
  );
}

// Reads the script out one scene at a time; Next saves the take and rolls on.
export function Teleprompter({ onClose }: { onClose: () => void }) {
  const { sb, say } = useStudio();
  const save = useSceneVoice();
  const list = sb.scenes.filter((s) => s.narrationText.trim());
  const [at, setAt] = useState(0);
  const target = useRef("");
  const rolling = useRef(false);
  const again = useRef<() => void>(() => {});
  const r = useRecorder(
    (blob) => {
      void save(target.current, blob, "Voice.webm");
      if (rolling.current) again.current();
    },
    (t) => {
      rolling.current = false;
      say(t, true);
    },
  );
  const scene = list[Math.min(at, list.length - 1)];
  function begin(i: number) {
    target.current = list[i].id;
    void r.start();
  }
  function next() {
    const more = at + 1 < list.length;
    rolling.current = more;
    const i = at + 1;
    again.current = () => {
      setAt(i);
      setTimeout(() => begin(i), 0);
    };
    r.stop();
    if (!more) onClose();
  }
  return (
    <div role="dialog" aria-label="Teleprompter" className="fixed inset-0 z-50 flex flex-col bg-[var(--strong)] p-6 text-white sm:p-10">
      <div className="flex items-center justify-between text-sm text-[var(--on-strong)]">
        <span>Scene {at + 1} of {list.length}</span>
        <button type="button" className={iconButton + " !text-white hover:!bg-[var(--strong-2)]"} aria-label="Close the teleprompter" onClick={() => { rolling.current = false; r.stop(false); onClose(); }}>
          <X size={18} />
        </button>
      </div>
      <p className="m-auto max-w-4xl text-balance text-center text-3xl font-semibold leading-snug sm:text-5xl sm:leading-tight">{scene?.narrationText}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {r.state === "recording" ? (
          <>
            <span className="flex items-center gap-2 text-sm font-bold"><span className="size-3 rounded-full bg-[#FF5A4E]" /> {clock(r.seconds)}</span>
            <button type="button" className={button} onClick={() => { rolling.current = false; r.stop(false); }}>Scrap this take</button>
            <button type="button" className={lime} onClick={next}>{at + 1 < list.length ? <>Next scene <ChevronRight size={16} /></> : "Finish"}</button>
          </>
        ) : (
          <button type="button" className={lime} disabled={!scene || r.state === "waiting"} onClick={() => begin(at)}><Mic size={16} /> Start recording</button>
        )}
      </div>
    </div>
  );
}
