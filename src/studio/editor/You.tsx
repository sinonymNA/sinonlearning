// The author's toy in the editor: its pictures, what it wears, and what it does.
import { useEffect, useState } from "react";
import { actingAt, coats, hatIds, hatNames, plainHost, poseNames, poses, saveHost, savedHost, type Host, type Pose } from "../host";
import { newLayer } from "../schema";
import type { LayerOf } from "../schema";
import { drawHost } from "../scenes/HostLayer";
import { table, wakeTable } from "../scenes/TabletopScene";
import { cutAspect } from "../host";
import type { LookId } from "../table/schema";
import { CheckField, note, Section, SelectField, tile } from "./fields";
import { useStudio } from "./store";

// A picture of the figure. As it comes, there is one ready for every pose
// (scripts/host-stills.mjs); dressed up, it is carved here once and kept.
const made = new Map<string, Promise<string | null>>();
export function hostPicture(host: Host, pose: Pose, look: LookId = "toys", tall = 420): Promise<string | null> {
  const key = [host.coat, host.hat, pose, look, tall].join();
  let p = made.get(key);
  if (!p) {
    p = wakeTable().then(() => {
      if (!table.works) return null;
      const canvas = document.createElement("canvas"), to = canvas.getContext("2d");
      if (!to) return null;
      drawHost(to, host, actingAt(0, [{ at: 0, pose }]), look, false, tall, 14, 0);
      return new Promise<string | null>((done) => canvas.toBlob((b) => done(b && URL.createObjectURL(b)), "image/png"));
    });
    made.set(key, p);
  }
  return p;
}
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { __hostPicture: hostPicture });

export function You({ host, pose = "rest", size, flip, className = "", alt = "" }: { host?: Host | null; pose?: Pose; size: number; flip?: boolean; className?: string; alt?: string }) {
  const h = host ?? plainHost, plain = h.coat === plainHost.coat && h.hat === "none", key = `${h.coat}${h.hat}${pose}`, [got, setGot] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (plain) return;
    let live = true;
    void hostPicture({ coat: h.coat, hat: h.hat }, pose).then((url) => live && url && setGot({ key, url }));
    return () => { live = false; };
  }, [plain, h.coat, h.hat, pose, key]);
  // eslint-disable-next-line @next/next/no-img-element -- drawn here or a small local file
  return <img src={!plain && got?.key === key ? got.url : `/studio/host/${pose}.webp`} alt={alt} width={Math.round(size * cutAspect)} height={size} draggable={false} className={className} style={{ height: size, width: "auto", maxWidth: "none", transform: flip ? "scaleX(-1)" : undefined }} />;
}

export function PosePicker({ value, onPick, host, auto }: { value: Pose | "auto"; onPick: (p: Pose | "auto") => void; host?: Host; auto?: string }) {
  return (
    <div role="group" aria-label="What you do" className="grid grid-cols-3 gap-1.5">
      {auto && <button type="button" aria-pressed={value === "auto"} onClick={() => onPick("auto")} className={`col-span-3 min-h-10 cursor-pointer rounded-xl border-2 bg-[var(--paper)] px-3 text-[12px] font-bold ${value === "auto" ? "border-[var(--act)]" : "border-[var(--line)] hover:border-[var(--act)]"}`}>{auto}</button>}
      {poses.map((p) => (
        <button key={p} type="button" aria-pressed={value === p} aria-label={poseNames[p]} onClick={() => onPick(p)} className={`flex cursor-pointer flex-col items-center rounded-xl border-2 bg-[var(--sunk)] px-1 pt-1.5 focus-visible:outline-2 focus-visible:outline-[var(--act)] ${value === p ? "border-[var(--act)]" : "border-transparent hover:border-[var(--line)]"}`}>
          <You host={host} pose={p} size={62} /><span className="pb-1 text-[11px] font-bold">{poseNames[p]}</span>
        </button>
      ))}
    </div>
  );
}

// What the figure wears. Kept for the next film as well.
export function Wardrobe({ host, onChange }: { host: Host; onChange: (h: Host) => void }) {
  return (
    <div className="space-y-2.5">
      <div role="group" aria-label="Shirt" className="flex flex-wrap gap-1.5">
        {coats.map((c) => <button key={c} type="button" aria-pressed={host.coat === c} aria-label={`Shirt ${c}`} onClick={() => onChange({ ...host, coat: c })} className={`size-8 cursor-pointer rounded-full border-[3px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--act)] ${host.coat === c ? "border-[var(--ink)]" : "border-transparent"}`} style={{ backgroundColor: c, backgroundClip: "padding-box", boxShadow: "inset 0 0 0 1px rgba(0,0,0,.15)" }} />)}
      </div>
      <SelectField label="Hat" value={host.hat} options={hatIds.map((h) => [h, hatNames[h]] as const)} onChange={(hat) => onChange({ ...host, hat })} />
    </div>
  );
}

// In the whole film: whether you are in it, and what you wear.
export function YouInFilm() {
  const { sb, setMeta } = useStudio(), host = sb.meta.host;
  return (
    <Section title="You in the film">
      <div className="flex items-end gap-3 rounded-2xl bg-[var(--sunk)] px-3 pt-2">
        <You host={host ?? savedHost()} pose={host ? "thumb" : "rest"} size={104} className={host ? "" : "opacity-50 grayscale"} />
        <div className="min-w-0 flex-1 pb-3"><CheckField label="Stand at the table" checked={!!host} onChange={(on) => setMeta({ host: on ? savedHost() : undefined })} /><p className={note + " mt-1"}>You watch, point and react in every tabletop scene, and talk when the voice does.</p></div>
      </div>
      {host && <Wardrobe host={host} onChange={(h) => { saveHost(h); setMeta({ host: h }); }} />}
    </Section>
  );
}

// On top of any other scene.
export function AddYou() {
  const { sb, scene, addLayer } = useStudio(), tall = sb.meta.height > sb.meta.width;
  return (
    <Section title="You">
      <div className="grid grid-cols-3 gap-2">
        {poses.map((p) => (
          <button key={p} type="button" aria-label={`Add yourself: ${poseNames[p].toLowerCase()}`} className={tile + " flex flex-col items-center px-1 pt-1.5"} onClick={() => addLayer(newLayer("host", { pose: p, x: tall ? 0.24 : 0.13, y: tall ? 0.72 : 0.72, w: tall ? 0.42 : 0.2, enter: "up" }))}>
            <You host={sb.meta.host} pose={p} size={64} /><span className="pb-1 text-[11px] font-semibold text-[var(--ink-2)]">{poseNames[p]}</span>
          </button>
        ))}
      </div>
      {scene.type === "tabletop" && <p className={note}>On this scene you can also stand at the table itself. Turn it on under Style.</p>}
    </Section>
  );
}

export function YouLayer({ l, set }: { l: LayerOf<"host">; set: (p: Partial<LayerOf<"host">>) => void }) {
  const { sb } = useStudio();
  return (
    <Section title="You">
      <PosePicker value={l.pose} host={sb.meta.host} onPick={(pose) => pose !== "auto" && set({ pose })} />
      <CheckField label="Face the other way" checked={l.flip} onChange={(flip) => set({ flip })} />
    </Section>
  );
}
