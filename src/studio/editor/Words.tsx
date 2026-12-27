// The recording as words. Pick the first and the last word of what should go,
// and it is cut from the sound, the captions and the picture together.
import { useMemo, useState } from "react";
import { Play, Scissors, TimerOff } from "lucide-react";
import { withScene } from "../actions";
import { closeUp, longPauses, quietest, rangeOf, splice, wav, type Range } from "../cuts";
import { addMedia, itemOf, refOf } from "../media";
import { narrationTimes } from "../moments";
import type { Scene } from "../schema";
import { button, lime, note } from "./fields";
import { hear } from "./listen";
import { useStudio } from "./store";

export function Words({ scene }: { scene: Scene }) {
  const { update, peek, say } = useStudio();
  const [picked, setPicked] = useState<[number, number] | null>(null);
  const [open, setOpen] = useState(true); // the next pick widens this one
  const [busy, setBusy] = useState(false);
  const words = useMemo(() => narrationTimes(scene), [scene]);
  const pauses = longPauses(scene), saved = pauses.reduce((n, [a, b]) => n + b - a, 0);
  const range = picked && picked[1] < words.length ? picked : null;

  async function cut(ranges: Range[], gone?: [number, number]) {
    setBusy(true);
    try {
      let exact = ranges, voice: { voiceUrl: string; voiceSeconds: number } | undefined;
      // A take that came with an example is a file of the studio's own.
      const blob = itemOf(scene.voiceUrl)?.blob ?? (scene.voiceUrl?.startsWith("/studio/") ? await fetch(scene.voiceUrl).then((r) => (r.ok ? r.blob() : undefined)) : undefined);
      if (scene.voiceUrl) {
        const heard = blob && (await hear(blob));
        if (!heard) return say("That recording cannot be opened for cutting. Record it again, or split the scene instead.", true);
        const last = heard.samples.length / heard.rate;
        exact = ranges.map(([a, b]) => [a <= 0.02 ? 0 : quietest(heard.samples, heard.rate, a), b >= last - 0.05 ? last : quietest(heard.samples, heard.rate, b)]);
        const kept = splice(heard.samples, heard.rate, exact);
        if (kept.length < heard.rate * 0.3) return say("That would leave nothing. Use the bin to take the voice off instead.", true);
        const m = await addMedia(new Blob([wav(kept, heard.rate)], { type: "audio/wav" }), "Voice, cut.wav");
        voice = { voiceUrl: refOf(m), voiceSeconds: m.seconds ?? kept.length / heard.rate };
      }
      update((sb) => withScene(sb, scene.id, (s) => closeUp(s, exact, gone, voice)));
      say(gone ? "Cut. The sound, the captions and the pictures closed up. Undo puts it back." : `${saved.toFixed(1)} seconds of silence gone. Undo puts it back.`);
      setPicked(null);
      setOpen(true);
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  function pick(i: number) {
    if (!range || !open) {
      setPicked([i, i]);
      return setOpen(true);
    }
    setPicked([Math.min(range[0], i), Math.max(range[1], i)]);
    setOpen(false);
  }
  if (!words.length) return <p className={note}>Write or record something first.</p>;
  return (
    <div className="space-y-2">
      <p className={note}>Pick the first and the last word of what should go.</p>
      <div role="group" aria-label="Words in this scene" className="flex flex-wrap gap-y-0.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] p-2 text-[15px] leading-tight lg:text-[13px]">
        {words.map((w, i) => {
          const on = !!range && i >= range[0] && i <= range[1];
          return <button key={i} type="button" aria-pressed={on} onClick={() => pick(i)} className={`min-h-9 min-w-9 cursor-pointer px-[3px] py-0.5 lg:min-h-0 lg:min-w-0 focus-visible:outline-2 focus-visible:outline-[var(--act)] ${on ? "bg-[var(--tint)] text-[#A8231D] line-through" : "rounded hover:bg-[var(--sunk-2)]"}`}>{w.text}</button>;
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        {range && (
          <>
            <button type="button" className={lime} disabled={busy || range[1] - range[0] + 1 >= words.length} onClick={() => void cut([rangeOf(scene, ...range)], range)}><Scissors size={14} /> Cut {range[1] === range[0] ? "this word" : `these ${range[1] - range[0] + 1} words`}</button>
            <button type="button" className={button} onClick={() => { const [a, b] = rangeOf(scene, ...range); peek(a, Math.max(0.3, b - a)); }}><Play size={14} /> Hear them</button>
          </>
        )}
        {pauses.length > 0 && <button type="button" className={button} disabled={busy} onClick={() => void cut(pauses)}><TimerOff size={14} /> Close up {pauses.length} long pause{pauses.length > 1 ? "s" : ""} ({saved.toFixed(1)} s)</button>}
      </div>
    </div>
  );
}
