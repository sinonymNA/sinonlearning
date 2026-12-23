// The author in the editor: their picture, what they wear, and what they do.
import { actingAt, coats, hatIds, hatNames, plainHost, poseNames, poses, saveHost, savedHost, wearNames, wears, type Host, type Pose } from "../host";
import { newLayer } from "../schema";
import type { LayerOf } from "../schema";
import { Me } from "../scenes/Me";
import { CheckField, note, Section, SelectField, tile } from "./fields";
import { useStudio } from "./store";

export function You({ host, pose = "rest", size, flip, className = "", alt = "" }: { host?: Host | null; pose?: Pose; size: number; flip?: boolean; className?: string; alt?: string }) {
  return <span role={alt ? "img" : undefined} aria-label={alt || undefined} className={`inline-block shrink-0 ${className}`}><Me host={host ?? plainHost} acting={actingAt(1, [{ at: 0, pose }])} height={size} flip={flip} /></span>;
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

// What you wear. Kept for the next film as well.
export function Wardrobe({ host, onChange }: { host: Host; onChange: (h: Host) => void }) {
  return (
    <div className="space-y-2.5">
      <div role="group" aria-label="Clothes" className="grid grid-cols-4 gap-1.5">
        {wears.map((w) => (
          <button key={w} type="button" aria-pressed={host.wear === w} onClick={() => onChange({ ...host, wear: w, coat: w === "suit" && host.wear !== "suit" ? coats[6] : host.coat })} className={`flex cursor-pointer flex-col items-center overflow-hidden rounded-xl border-2 bg-[var(--sunk)] px-1 pt-1 focus-visible:outline-2 focus-visible:outline-[var(--act)] ${host.wear === w ? "border-[var(--act)]" : "border-transparent hover:border-[var(--line)]"}`}>
            <You host={{ ...host, wear: w, coat: w === "suit" && host.wear !== "suit" ? coats[6] : host.coat }} size={64} /><span className="pb-1 text-center text-[11px] leading-tight font-bold">{wearNames[w]}</span>
          </button>
        ))}
      </div>
      {host.wear !== "camo" && <div role="group" aria-label="Colour" className="flex flex-wrap gap-1.5">
        {coats.map((c) => <button key={c} type="button" aria-pressed={host.coat === c} aria-label={`Colour ${c}`} onClick={() => onChange({ ...host, coat: c })} className={`size-8 cursor-pointer rounded-full border-[3px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--act)] ${host.coat === c ? "border-[var(--ink)]" : "border-transparent"}`} style={{ backgroundColor: c, backgroundClip: "padding-box", boxShadow: "inset 0 0 0 1px rgba(0,0,0,.15)" }} />)}
      </div>}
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
