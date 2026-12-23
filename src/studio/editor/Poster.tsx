// A film on the shelf: its picture, which starts to move under the pointer.
import { Player } from "@remotion/player";
import { useEffect, useMemo, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { nextUp, stepIds, steps, walk } from "../path";
import { totalFrames, type Storyboard } from "../schema";
import { VideoComposition } from "../VideoComposition";
import { deleteProject, type Project } from "../media";
import { forgetProject } from "../versions";
import { button, iconButton, primary } from "./fields";
import { SceneStill } from "./Timeline";
import { stepColour } from "./Track";

// The scene that says the most: the first one that is more than words on a card.
const face = (sb: Storyboard) => sb.scenes.find((s) => s.type !== "title" && s.type !== "credits" && s.type !== "question") ?? sb.scenes[0];

export function Poster({ board, height, moving }: { board: Storyboard; height: number; moving: boolean }) {
  const { meta } = board, width = Math.round((height * meta.width) / meta.height), props = useMemo(() => ({ storyboard: board }), [board]), scene = board.scenes[0].type === "title" && ("mediaUrl" in board.scenes[0] && board.scenes[0].mediaUrl) ? board.scenes[0] : face(board);
  return (
    <span className="relative block overflow-hidden" style={{ width, height }} aria-hidden>
      <SceneStill econ={board.econ} scene={scene} meta={meta} width={width} />
      {moving && <span className="absolute inset-0"><Player component={VideoComposition} inputProps={props} durationInFrames={totalFrames(board)} fps={meta.fps} compositionWidth={meta.width} compositionHeight={meta.height} autoPlay loop initiallyMuted controls={false} clickToPlay={false} spaceKeyToPlayOrPause={false} style={{ width, height }} errorFallback={() => null} /></span>}
    </span>
  );
}
// Resting the pointer on something for a moment, on a computer that has one
// and for somebody who does not mind things moving.
export function useHover(): [boolean, { onPointerEnter: (e: React.PointerEvent) => void; onPointerLeave: () => void }] {
  const [near, setNear] = useState(false), [on, setOn] = useState(false);
  useEffect(() => {
    if (!near) return;
    const wait = setTimeout(() => setOn(true), 320);
    return () => { clearTimeout(wait); setOn(false); };
  }, [near]);
  return [near && on, { onPointerEnter: (e) => e.pointerType === "mouse" && !matchMedia("(prefers-reduced-motion: reduce)").matches && setNear(true), onPointerLeave: () => setNear(false) }];
}

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
export function FilmCard({ film, height, i, onOpen, onCopy, onGone }: { film: Project; height: number; i: number; onOpen: () => void; onCopy: () => void; onGone: () => void }) {
  const sb = film.storyboard, w = walk(sb), [moving, hover] = useHover(), [doomed, setDoomed] = useState(false), up = nextUp(sb);
  return (
    <li className="st-land relative shrink-0 snap-start" style={{ ["--i" as string]: i }} {...hover}>
      <button type="button" aria-label={`Open ${sb.meta.title}`} onClick={onOpen} className="st-poster block cursor-pointer overflow-hidden rounded-2xl bg-[var(--strong)] shadow-[var(--lift)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--act)]"><Poster board={sb} height={height} moving={moving} /></button>
      <div className="mt-2.5 flex items-start gap-1" style={{ width: Math.round((height * sb.meta.width) / sb.meta.height) }}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold leading-snug">{sb.meta.title}</p>
          <p className="truncate text-[12.5px] text-[var(--ink-2)]"><span className="font-semibold text-[var(--ink)]">{up}</span>, {day(film.updated)}</p>
          <p className="mt-1.5 flex gap-1" role="img" aria-label={`${stepIds.filter((s) => w.done[s]).length} of ${stepIds.length} steps done`}>{stepIds.map((s) => <span key={s} title={steps[s].name} className="h-1.5 max-w-7 flex-1 rounded-full" style={{ background: w.done[s] ? stepColour(s) : "var(--line)" }} />)}</p>
        </div>
        <button type="button" aria-label={`Copy ${sb.meta.title}`} title="Make a copy" className={iconButton + " !size-8 max-lg:!size-10"} onClick={onCopy}><Copy size={15} /></button>
        <button type="button" aria-label={`Delete ${sb.meta.title}`} title="Delete" className={iconButton + " !size-8 max-lg:!size-10"} onClick={() => setDoomed(true)}><Trash2 size={15} /></button>
      </div>
      {doomed && (
        <div className="absolute inset-x-0 top-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[var(--paper)]/95 p-3 text-center" style={{ height }}>
          <p className="text-sm font-bold">Delete this episode for good?</p>
          <div className="flex flex-wrap justify-center gap-2"><button type="button" className={button} onClick={() => setDoomed(false)}>Keep it</button><button type="button" className={primary + " !bg-[var(--bad)] !text-white"} onClick={() => void Promise.all([deleteProject(film.id), forgetProject(film.id).catch(() => {})]).then(onGone)}>Delete</button></div>
        </div>
      )}
    </li>
  );
}

// An example or a shape to start from, on the same shelf.
export function StartCard({ name, about, board, picture, width, height, onPick, label }: { name: string; about: string; board?: Storyboard; picture?: string; width: number; height: number; onPick: () => void; label?: string }) {
  const [moving, hover] = useHover();
  return (
    <li className="shrink-0 snap-start" style={{ width }} {...hover}>
      <button type="button" aria-label={label} onClick={onPick} className="group block w-full cursor-pointer rounded-2xl text-left focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--act)]">
        <span className="st-poster block overflow-hidden rounded-2xl bg-[var(--sunk-2)] shadow-[var(--lift)]" style={{ height }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- made by scripts/table-stills.mjs */}
          {picture && !moving ? <img src={picture} alt="" width={width} height={height} className="size-full object-cover" /> : board && <Poster board={board} height={height} moving={moving} />}
        </span>
        <span className="mt-2 block text-[15px] font-bold leading-snug">{name}</span><span className="block text-[12.5px] leading-snug text-[var(--ink-2)]">{about}</span>
      </button>
    </li>
  );
}
