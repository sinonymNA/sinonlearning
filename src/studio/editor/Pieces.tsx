// The author's own library: things and scenes kept to use again in any film.
import { useEffect, useState, useSyncExternalStore } from "react";
import { BookmarkPlus, Download, Trash2, Upload } from "lucide-react";
import { blankScene, newId, type Scene } from "../schema";
import { dropPiece, listPieces, pieceOf, pieceSchema, placePiece, savePiece, type Piece } from "../kit";
import { isEcon } from "../econ/edit";
import { thingName } from "../econ/names";
import { button, FileButton, iconButton, note, Section, tile } from "./fields";
import { SceneStill, titleOf } from "./Timeline";
import { useStudio } from "./store";

let pieces: Piece[] = [], asked = false;
const seen = new Set<() => void>(), tell = (next: Piece[]) => { pieces = next; seen.forEach((f) => f()); };
const watch = (f: () => void) => { seen.add(f); return () => void seen.delete(f); };
const nobody: Piece[] = [];
export const usePieces = () => { useEffect(() => { if (!asked) { asked = true; void listPieces().then(tell, () => {}); } }, []); return useSyncExternalStore(watch, () => pieces, () => nobody); };

export function KeepButton({ scene, ids }: { scene: Scene; ids: string[] }) {
  const { sb, say } = useStudio(), [name, setName] = useState<string | null>(null);
  const usual = ids.length === 1 && isEcon(scene) ? thingName(scene.objects.find((o) => o.id === ids[0])!) : ids.length ? `${ids.length} things` : titleOf(scene) || "A scene";
  if (name === null) return <button type="button" className={button} onClick={() => setName(usual.slice(0, 80))}><BookmarkPlus size={14} /> {ids.length ? "Keep to use again" : "Keep this scene to use again"}</button>;
  return (
    <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const p = pieceOf(sb, scene, ids, name.trim() || usual, newId("piece"), Date.now()); void savePiece(p).then(() => { tell([p, ...pieces]); say(`“${p.name}” is under Yours, in the Add panel, with the numbers it needs. It is there in every film.`); setName(null); }, (x) => say(`That could not be kept. ${(x as Error).message}`, true)); }}>
      <input autoFocus aria-label="A name for it" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setName(null); } }} className="min-w-0 flex-1 rounded-lg border border-[var(--line)] px-2 text-base focus:border-[var(--act)] focus:outline-none lg:text-[13px]" />
      <button type="submit" className={button}>Keep</button>
    </form>
  );
}

const blankEcon = blankScene("econ", { id: "kept", basis: "off" });
function Shown({ p }: { p: Piece }) {
  const { sb } = useStudio();
  if (p.scene) return <SceneStill scene={p.scene} econ={p.econ} meta={{ ...sb.meta, width: 1920, height: 1080 }} width={118} />;
  const bare = { meta: { ...sb.meta, width: 1920, height: 1080, aspectRatio: "16:9" as const }, scenes: [blankEcon] }, [board, id] = placePiece(bare, blankEcon.id, p);
  return <SceneStill scene={board.scenes.find((s) => s.id === id)!} econ={board.econ} meta={board.meta} width={118} />;
}
export function YourPieces() {
  const list = usePieces(), { place, say } = useStudio();
  async function open(f: File) {
    const got = pieceSchema.safeParse(await f.text().then(JSON.parse).catch(() => null));
    if (!got.success) return say(`${f.name} is not a saved piece.`, true);
    const p = { ...got.data, id: newId("piece"), made: Date.now() };
    await savePiece(p).then(() => { tell([p, ...pieces]); say(`“${p.name}” is in your library.`); }, (x) => say((x as Error).message, true));
  }
  return (
    <Section title="Yours" open={list.length > 0}>
      {!list.length && <p className={note}>Pick something you made and press “Keep to use again”. It waits here for every film, with its numbers.</p>}
      <div className="grid grid-cols-2 gap-2">
        {list.map((p) => (
          <div key={p.id} className="relative">
            <button type="button" aria-label={`Add ${p.name}`} title={p.scene ? "A scene" : "Onto this scene"} className={tile + " w-full overflow-hidden p-1"} onClick={() => place(p)}>
              <span className="block h-[67px] overflow-hidden rounded-md"><Shown p={p} /></span>
              <span className="mt-1 block truncate px-0.5 pr-12 text-xs font-bold text-[var(--ink)]">{p.name}</span>
            </button>
            <span className="absolute bottom-0 right-0 flex">
              <button type="button" className={iconButton + " !size-6"} aria-label={`Save ${p.name} as a file`} title="Save as a file" onClick={() => { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: "application/json" })); a.href = url; a.download = `${p.name.replace(/[^\w ]+/g, "").trim() || "piece"}.piece.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }}><Download size={12} /></button>
              <button type="button" className={iconButton + " !size-6"} aria-label={`Remove ${p.name} from your library`} title="Remove" onClick={() => void dropPiece(p.id).then(() => { tell(pieces.filter((x) => x !== p)); say(`“${p.name}” was removed from your library. Films that use it keep it.`); })}><Trash2 size={12} /></button>
            </span>
          </div>
        ))}
      </div>
      <FileButton label="Open a saved piece" accept=".json,application/json" onFiles={(f) => void open(f[0])}><Upload size={14} /> Open one from a file</FileButton>
    </Section>
  );
}
