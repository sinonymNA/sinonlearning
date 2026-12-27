// The shelf under Territories: what you kept from other maps, and borders out
// of a file you downloaded. Both stay on this device.
import { useState, useSyncExternalStore } from "react";
import { BookMarked, FileUp, Plus, X } from "lucide-react";
import { readAtlas, withCuts, withPlate, type Plate } from "../atlas";
import { areaFrom, findBorders, readBorders, type Entry } from "../borders";
import { yearName } from "../dates";
import type { Lands } from "../lands";
import type { SceneOf } from "../schema";
import { button, FileButton, iconButton, note, TextField } from "./fields";
import { YearField } from "./Territories";
import { useStudio } from "./store";

const KEY = "studio:atlas", heard = new Set<() => void>();
let had: { text: string | null; list: Plate[] } = { text: null, list: [] };
function atlas(): Plate[] {
  const text = localStorage.getItem(KEY);
  if (text !== had.text) had = { text, list: readAtlas(text) };
  return had.list;
}
const put = (list: Plate[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* full or private: the map itself is safe */ } heard.forEach((f) => f()); };
export const keepPlate = (p: Plate) => put(withPlate(atlas(), p));
const NONE: Plate[] = [], listen = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
// Read once a page: such a file can be a hundred megabytes.
let opened: { name: string; list: Entry[] } | null = null;

export function AtlasShelf({ scene, lands }: { scene: SceneOf<"map">; lands: Lands | null }) {
  const { setScene, say } = useStudio(), kept = useSyncExternalStore(listen, atlas, () => NONE);
  const [file, setFile] = useState(opened), [text, setText] = useState(""), [span, setSpan] = useState<[number | undefined, number | undefined]>([undefined, undefined]);
  const found = file ? findBorders(file.list, text) : [];
  const years = (a?: number, b?: number) => [a, b].filter((x) => x !== undefined).map((x) => yearName(x!)).join(" to ");
  return (
    <div className="space-y-2">
      {kept.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="My atlas">
          <span className={note}><BookMarked size={13} className="mr-1 inline" />My atlas:</span>
          {kept.map((p, i) => (
            <span key={i} className="inline-flex items-center">
              <button type="button" className={button} title={p.area.source} onClick={() => setScene({ areas: [...scene.areas, p.area], cuts: withCuts(scene.cuts, p.cuts) }, "")}><Plus size={13} /> {p.area.label}{p.area.year === undefined ? "" : `, ${yearName(p.area.year)}`}</button>
              <button type="button" className={iconButton} aria-label={`Take ${p.area.label} out of my atlas`} onClick={() => put(kept.filter((_, k) => k !== i))}><X size={14} /></button>
            </span>
          ))}
        </div>
      )}
      <FileButton label="Open a border file" accept=".geojson,.json,application/geo+json,application/json" onFiles={async ([f]) => {
        try {
          const list = readBorders(await f.text());
          if (!list.length) return say("No named borders in that file. It has to be GeoJSON, with a name for each shape.", true);
          setFile((opened = { name: f.name, list }));
        } catch { say("That file is not GeoJSON.", true); }
      }}><FileUp size={14} /> {file ? "Another border file" : "Borders from a file (GeoJSON)"}</FileButton>
      {file && (
        <div className="space-y-2 rounded-xl border border-[var(--line)] p-2.5" data-testid="border-file">
          <p className={note}>{file.name}: {file.list.length.toLocaleString("en-US")} borders. It stays on this device. Check its licence before you use it in a video.</p>
          <TextField label="Find a state" value={text} placeholder="Mongol" onChange={setText} />
          <div className="flex gap-2">
            <YearField label="From" hint="1206" value={span[0]} onChange={(v) => setSpan([v, span[1]])} />
            <YearField label="To" hint="1279" value={span[1]} onChange={(v) => setSpan([span[0], v])} />
          </div>
          {found.map((f) => (
            <button key={f.name} type="button" disabled={!lands} className={button + " w-full !justify-start"} onClick={() => {
              const area = areaFrom(lands!, f, file.name.replace(/\.(geo)?json$/i, ""), [span[0] ?? -9999, span[1] ?? 9999]);
              if (!area) return say("Nothing of it in those years, or it is smaller than any province here.", true);
              setScene({ areas: [...scene.areas, area] }, "");
              say(`${f.name}, with ${area.steps.length} change${area.steps.length === 1 ? "" : "s"}. Check it against a second source.`);
            }}><Plus size={13} /> {f.name} <span className="font-normal text-[var(--ink-2)]">{years(f.from, f.to)}</span></button>
          ))}
          {text.length > 1 && !found.length && <p className={note}>No state by that name in the file.</p>}
        </div>
      )}
    </div>
  );
}
