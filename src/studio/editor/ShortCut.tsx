// Choosing the scenes of a vertical short. It opens as an episode of its own,
// so the long one stays as it is.
import { useMemo, useState } from "react";
import { Smartphone, X } from "lucide-react";
import { shortOf, shortPick } from "../formats";
import type { Storyboard } from "../schema";
import { iconButton, lime, note } from "./fields";
import { SceneStill, titleOf } from "./Timeline";
import { upright } from "../upright";
import { useStudio } from "./store";

export function ShortCut({ onNew, onClose }: { onNew: (sb: Storyboard) => void; onClose: () => void }) {
  const { sb } = useStudio();
  const [ids, setIds] = useState(() => shortPick(sb));
  const stood = useMemo(() => new Map(sb.scenes.map((s) => [s.id, sb.meta.width > sb.meta.height ? upright(s, sb.meta) : s])), [sb.scenes, sb.meta]);
  const tall = shortOf(sb, []).meta, seconds = sb.scenes.reduce((n, s) => n + (ids.includes(s.id) ? s.durationInSeconds : 0), 0);
  return (
    <div role="dialog" aria-label="Vertical short" className="absolute inset-0 z-10 flex flex-col bg-[var(--paper)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3">
        <p className="flex-1 text-sm font-bold">Vertical short <span className={`ml-1 tabular-nums ${seconds > 60 ? "text-[var(--act-ink)]" : "text-[var(--ink-2)]"}`}>{Math.round(seconds)} s</span></p>
        <button type="button" className={lime} disabled={!ids.length} onClick={() => onNew(shortOf(sb, ids))}><Smartphone size={15} /> Make the short</button>
        <button type="button" className={iconButton} aria-label="Close the short" onClick={onClose}><X size={18} /></button>
      </div>
      <p className={note + " px-3 pt-2"}>{seconds > 60 ? "Over a minute: most people will not see the end. Drop a scene." : "Open on the scene that makes someone stop scrolling. This makes a new episode; the long one stays as it is."}</p>
      <div role="group" aria-label="Scenes in the short" className="grid min-h-0 flex-1 grid-cols-3 content-start gap-2 overflow-y-auto p-3 sm:grid-cols-5">
        {sb.scenes.map((s) => {
          const on = ids.includes(s.id);
          return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => setIds(on ? ids.filter((x) => x !== s.id) : [...ids, s.id])}
              className={`flex cursor-pointer flex-col items-center rounded-xl border-2 p-1 text-left ${on ? "border-[var(--act)] bg-[var(--sunk)]" : "border-[var(--line)] opacity-60 hover:opacity-100"}`}>
              <span className="block overflow-hidden rounded-lg"><SceneStill econ={sb.econ} scene={stood.get(s.id) ?? s} meta={tall} width={88} /></span>
              <span className="mt-1 line-clamp-2 w-full px-0.5 text-[11px] font-semibold leading-tight">{titleOf(s)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
