// A photo becomes a thing on the table. This is where the photo is chosen; the
// scissors take over from there.
import { useEffect, useRef } from "react";
import { Camera, X } from "lucide-react";
import { withScene } from "../actions";
import { playable, refOf, useLibrary } from "../media";
import { dropMine, keepMine, useMine } from "../table/mine";
import { changeOwn, isOwn, MOST, ownIn, withThing, type Own } from "../table/own";
import { things, type ThingId } from "../table/things";
import { button, CheckField, FileButton, iconButton, lime, note, SelectField, SliderField, TextField } from "./fields";
import { useStudio } from "./store";

const MAKE = "make", stock = Object.entries(things).map(([id, t]) => [id, t.name] as const).sort((a, b) => a[1].localeCompare(b[1]));

// Every list of things in the studio: the author's own first, and the way to make one.
export function ThingField({ label, value, part, empty }: { label: string; value: string | undefined; part?: number; empty?: string }) {
  const { sb, scene, update, setSnipping, player, say } = useStudio(), kept = useMine();
  if (scene.type !== "tabletop") return null;
  const mine = [...ownIn(sb), ...kept].filter((o, i, all) => all.findIndex((x) => x.id === o.id) === i);
  const pick = (v: string) => {
    if (v !== MAKE) return update((x) => withScene(x, scene.id, (s) => (s.type === "tabletop" ? withThing(s, v || undefined, part, mine.find((o) => o.id === v)) : s) as typeof s));
    if (scene.own.length >= MOST) return say(`There is room for ${MOST} things of your own in one scene.`, true);
    player.current?.pause(); setSnipping({ url: "", name: "", make: { part } });
  };
  return <SelectField label={label} value={value ?? ""} options={[...(empty === undefined ? [] : [["", empty] as const]), [MAKE, "+ Make one from a photo"], ...mine.map((o) => [o.id, `${o.name} (yours)`] as const), ...stock]} onChange={pick} />;
}

// What can be changed about a thing once it is made.
export function OwnThing({ id }: { id: ThingId | undefined }) {
  const { sb, update, say } = useStudio(), kept = useMine(), o = isOwn(id) ? ownIn(sb).find((x) => x.id === id) : undefined;
  if (!o) return null;
  const set = (patch: Partial<Own>, key: string) => { update((x) => changeOwn(x, o.id, patch), `own:${o.id}:${key}`); void keepMine({ ...o, ...patch }).catch(() => {}); };
  return (
    <div className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--sunk)] p-2.5" data-testid="own-thing">
      <TextField label="What it is called" value={o.name} onChange={(name) => set({ name: name.slice(0, 40) }, "name")} />
      <SliderField label="How round it is" value={o.round} min={0} max={1} step={0.05} show={(v) => (v < 0.05 ? "Flat" : v > 0.95 ? "Very round" : `${Math.round(v * 100)}%`)} onChange={(round) => set({ round }, "round")} />
      <CheckField label="On a small wooden base" checked={o.stand} onChange={(stand) => set({ stand }, "stand")} />
      <p className={note}>It is kept for your other films too. A change here is made wherever it stands in this one.{kept.some((x) => x.id === o.id) && <> <button type="button" className="cursor-pointer font-bold underline" onClick={() => { void dropMine(o.id); say(`${o.name} is off your list. It stays in this film.`); }}>Take it off my list</button></>}</p>
    </div>
  );
}

export function Maker() {
  const { snipping, setSnipping, say } = useStudio(), box = useRef<HTMLDialogElement>(null), pictures = useLibrary().filter((m) => m.type === "image").slice(0, 12);
  useEffect(() => box.current?.showModal(), []);
  const start = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|avif|gif)$/i.test(f.name)) return say(`${f.name} is not a picture.`, true);
    setSnipping({ ...snipping!, url: URL.createObjectURL(f), name: f.name.replace(/\.\w+$/, ""), own: true });
  };
  return (
    <dialog ref={box} aria-label="Make a thing from a photo" onClose={() => { if (box.current) setSnipping(null); }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); start(e.dataTransfer.files[0]); }} onPaste={(e) => start([...e.clipboardData.files][0])}
      className="m-auto w-[min(560px,calc(100vw-24px))] rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-2xl backdrop:bg-black/50">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[22px] font-extrabold leading-tight" style={{ fontFamily: "var(--display)" }}>Make a thing from a photo</h2>
        <button type="button" className={iconButton} aria-label="Close" onClick={() => setSnipping(null)}><X size={18} /></button>
      </div>
      <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-2)]">Your sneaker, your lunch, an old coin. Draw round it once and it becomes a solid thing that can be shown, cut into shares, stacked, weighed and sold in any of the six looks.</p>
      <FileButton label="Take or choose a photo" accept="image/*" className={lime + " mt-4 w-full !min-h-12 !text-[15px]"} onFiles={(f) => start(f[0])}><Camera size={18} /> Take or choose a photo</FileButton>
      <p className={note + " mt-2"}>Best: one object, seen from the side, on a plain table or against a plain wall. The photo stays in this browser.</p>
      {pictures.length > 0 && (
        <>
          <h3 className="mb-2 mt-4 text-[13px] font-bold">Or a picture you already added</h3>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {pictures.map((m) => (
              <li key={m.id}>
                <button type="button" aria-label={m.name} title={m.name} className={button + " aspect-square w-full !p-1"} onClick={() => setSnipping({ ...snipping!, url: refOf(m), name: m.name.replace(/\.\w+$/, "").replace(/ cut-out$/, ""), credit: m.credit })}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a picture from this browser */}
                  <img src={playable(refOf(m))} alt="" className="size-full rounded object-contain" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </dialog>
  );
}
