// Dragging a box round a line of the document.
import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { playable } from "../media";
import type { SceneOf } from "../schema";
import { iconButton, lime } from "./fields";

type Box = { x: number; y: number; w: number; h: number };
const near = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

export function LineMarker({ scene, at, onDone, onClose }: { scene: SceneOf<"document">; at: number; onDone: (b: Box) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), page = useRef<HTMLDivElement>(null), from = useRef<[number, number] | null>(null);
  const [box, setBox] = useState<Box | null>(at >= 0 ? scene.spots[at] : null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const spot = (e: React.PointerEvent): [number, number] => {
    const r = page.current!.getBoundingClientRect();
    return [near((e.clientX - r.left) / r.width), near((e.clientY - r.top) / r.height)];
  };
  const good = !!box && box.w > 0.02 && box.h > 0.006;
  return (
    <dialog ref={dialog} aria-label="Mark a line" onClose={onClose} className="m-0 flex h-dvh max-h-none w-screen max-w-none flex-col bg-[var(--strong)] p-4 text-white">
      <div className="flex items-center gap-3 pb-3">
        <p className="flex-1 text-sm font-semibold">Drag a box round the line you want to read</p>
        <button type="button" className={lime} disabled={!good} onClick={() => box && onDone({ x: box.x, y: box.y, w: box.w, h: box.h })}><Check size={15} /> Mark it</button>
        <button type="button" className={iconButton + " !text-white hover:!bg-[var(--strong-2)]"} aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center" style={{ containerType: "size" }}>
        <div
          ref={page} data-testid="page" className="relative cursor-crosshair touch-none select-none" style={{ width: `min(100cqw, 100cqh * ${scene.aspect})`, aspectRatio: scene.aspect }}
          onPointerDown={(e) => { from.current = spot(e); e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => {
            if (!from.current) return;
            const [a, b] = from.current, [x, y] = spot(e);
            setBox({ x: Math.min(a, x), y: Math.min(b, y), w: near(Math.abs(x - a)), h: near(Math.abs(y - b)) });
          }}
          onPointerUp={() => (from.current = null)} onPointerCancel={() => (from.current = null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
          <img src={playable(scene.mediaUrl)} alt="The document" draggable={false} className="size-full object-cover" />
          {scene.spots.map((s, i) => i !== at && <span key={i} className="pointer-events-none absolute bg-[#FFD23F]/30" style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%`, height: `${s.h * 100}%` }} />)}
          {box && <span className="pointer-events-none absolute border-2 border-[var(--act)] bg-[#FFD23F]/45" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }} />}
        </div>
      </div>
    </dialog>
  );
}
