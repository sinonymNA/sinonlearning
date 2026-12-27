// Every shortcut, on one card. "?" opens it.
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { iconButton } from "./fields";

export const keys: [string, [string, string][]][] = [
  ["Playing", [["Space", "Play or stop"], ["← →", "One frame back or on"], ["Shift ← →", "One second"], ["Home, End", "The first and the last frame"], ["L", "Go round and round this moment, or stop"], ["F", "Full screen"], ["P", "Only the picture. Escape comes back"]]],
  ["In time", [["S", "Cut the scene here"], ["M", "Put a marker here"], ["Alt ← →", "Move what is chosen on the timeline by a tenth of a second"]]],
  ["On the picture", [["Shift click", "Add to what is picked"], ["Ctrl A", "Pick everything on an economics scene"], ["Arrows", "Nudge. With Shift, further"], ["Alt while dragging", "Without snapping"], ["Shift while dragging", "Straight across or straight down"], ["G", "Group, or take the group apart"], ["[ and ]", "Send back, bring forward"], ["Ctrl D", "Another one"], ["Ctrl C, Ctrl V", "Copy from one scene, or one film, to another"], ["Delete", "Take away what is picked"], ["Escape", "Let go"]]],
  ["Anywhere", [["Ctrl K", "Do anything by its name"], ["Ctrl Z", "Undo"], ["Ctrl Shift Z", "Redo"], ["?", "This list"]]],
];
export function Keys({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} aria-label="Shortcuts" onClose={onClose} onClick={(e) => e.target === e.currentTarget && dialog.current?.close()} className="m-auto max-h-[88dvh] w-[min(760px,94vw)] overflow-y-auto rounded-2xl bg-[var(--paper)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-black/40">
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Shortcuts</h2><button type="button" className={iconButton} aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} /></button></div>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {keys.map(([title, list]) => (
            <section key={title}><h3 className="mb-1.5 text-[13px] font-bold text-[var(--act-ink)]">{title}</h3>
              <dl className="space-y-1.5">{list.map(([k, what]) => <div key={k} className="flex items-baseline gap-3 text-[13px]"><dt className="w-36 shrink-0"><kbd className="rounded border border-[var(--line)] bg-[var(--sunk)] px-1.5 py-0.5 font-sans text-xs font-bold">{k}</kbd></dt><dd>{what}</dd></div>)}</dl>
            </section>
          ))}
        </div>
        <p className="mt-4 text-xs text-[var(--ink-2)]">On a Mac, Ctrl is ⌘ and Alt is ⌥.</p>
      </div>
    </dialog>
  );
}
