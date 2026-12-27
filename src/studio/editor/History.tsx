// Earlier versions, as pictures. Going back is itself something to undo.
import { useEffect, useState } from "react";
import { Bookmark, RotateCcw, X } from "lucide-react";
import { parseStoryboard, sceneFrames } from "../schema";
import { listVersions, remember, snapshot, type Version } from "../versions";
import { button, iconButton, lime, note, TextField } from "./fields";
import { clock } from "./Recorder";
import { SceneStill } from "./Timeline";
import { useStudio } from "./store";

const when = (t: number) => {
  const mins = Math.round((Date.now() - t) / 60000), d = new Date(t), today = new Date().toDateString() === d.toDateString();
  return mins < 1 ? "Just now" : mins < 60 ? `${mins} min ago` : d.toLocaleString(undefined, today ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};
export function History({ project, onClose }: { project: string; onClose: () => void }) {
  const { sb, update, say, select } = useStudio();
  const [list, setList] = useState<Version[] | null>(null);
  const [name, setName] = useState("");
  const [many, setMany] = useState(9);
  useEffect(() => {
    listVersions(project).then(setList, () => setList([]));
  }, [project]);
  async function keep() {
    await remember(project, sb, name.trim() || "Kept by hand");
    setName("");
    setList(await listVersions(project));
  }
  async function back(v: Version) {
    const res = parseStoryboard(v.storyboard); // it may be from before a new version of the studio
    if (!res.ok) return say("That version cannot be read any more.", true);
    await snapshot(project, sb);
    update(() => res.storyboard);
    select(res.storyboard.scenes[0].id);
    say("Back to that version. What you had is in the history too.");
    onClose();
  }
  return (
    <div role="dialog" aria-label="Earlier versions" className="fixed inset-0 z-40 flex items-center justify-center bg-[var(--strong)]/45 p-3" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col rounded-2xl bg-[var(--paper)] shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-lg font-bold">Earlier versions</h2>
          <button type="button" className={iconButton} aria-label="Close the history" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="flex items-end gap-2 px-5 pb-3">
          <TextField label="Keep how it is now" value={name} placeholder="Before I cut the ending" onChange={setName} />
          <button type="button" className={lime} onClick={() => void keep()}><Bookmark size={14} /> Keep it</button>
        </div>
        <ul className="grid min-h-0 grid-cols-2 gap-3 overflow-y-auto border-t border-[var(--line)] p-5 sm:grid-cols-3">
          {list?.slice(0, many).map((v) => {
            const first = v.storyboard.scenes[0], seconds = v.storyboard.scenes.reduce((n, s) => n + sceneFrames(s, v.storyboard.meta.fps), 0) / v.storyboard.meta.fps;
            return (
              <li key={v.id} className="flex flex-col gap-2 rounded-xl border border-[var(--line)] p-2">
                <span className="flex h-28 items-center justify-center overflow-hidden rounded-lg bg-[var(--room)]"><SceneStill econ={v.storyboard.econ} scene={first} meta={v.storyboard.meta} width={Math.round(Math.min(196, 112 * (v.storyboard.meta.width / v.storyboard.meta.height)))} /></span>
                <span className="text-[13px] font-bold leading-tight">{v.name ?? when(v.at)}</span>
                <span className="text-xs text-[var(--ink-2)]">{v.name ? when(v.at) + ". " : ""}{v.storyboard.scenes.length} scenes, {clock(seconds)}</span>
                <button type="button" className={button} onClick={() => void back(v)}><RotateCcw size={14} /> Go back to this</button>
              </li>
            );
          })}
          {list && list.length > many && <li className="col-span-full"><button type="button" className={button} onClick={() => setMany(many + 12)}>Show older ones</button></li>}
          {list && !list.length && <li className={note + " col-span-full"}>A version is kept every few minutes while you work. The first one comes soon.</li>}
        </ul>
      </div>
    </div>
  );
}
