// Territories: which land, in which year, and how it changed.
import { useEffect, useMemo, useState } from "react";
import { MousePointerClick, PenLine, Plus, Search, Trash2, X } from "lucide-react";
import { landsNow, loadLands } from "../geo";
import { held, landIds, landInside, landNames, searchLands, unknown, withLand, type Lands } from "../lands";
import type { Area, SceneOf } from "../schema";
import { readYear, yearName } from "../sound";
import { button, CheckField, ChoiceField, ColorField, iconButton, note, NumberField, primary, Section, TextField } from "./fields";
import { useStudio } from "./store";

export function useLandList(): Lands | null {
  const [lands, setLands] = useState(landsNow);
  useEffect(() => {
    let live = true;
    if (!lands) loadLands().then((l) => live && setLands(l)).catch(() => undefined);
    return () => { live = false; };
  }, [lands]);
  return lands;
}

function YearField({ label, value, onChange }: { label: string; value?: number; onChange: (v: number | undefined) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="w-24 shrink-0" onBlur={() => setDraft(null)}>
      <TextField label={label} value={draft ?? (value === undefined ? "" : yearName(value))} placeholder="44 BCE" onChange={(v) => {
        setDraft(v);
        const y = readYear(v);
        if (y !== null) onChange(y);
      }} />
    </div>
  );
}

function LandFinder({ lands, label, onPick }: { lands: Lands | null; label: string; onPick: (token: string) => void }) {
  const [text, setText] = useState("");
  const found = useMemo(() => (lands ? searchLands(lands, text) : []), [lands, text]);
  return (
    <div>
      <TextField label={label} value={text} placeholder="France, Virginia, Scotland…" onChange={setText} />
      {text.trim().length > 1 && (
        <ul className="mt-1 overflow-hidden rounded-lg border border-[#D8CEBC] bg-white">
          {found.map((x) => (
            <li key={x.token}>
              <button type="button" className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-[#F6F1E7] lg:min-h-0" onClick={() => { onPick(x.token); setText(""); }}>
                {x.name} <span className="shrink-0 text-xs text-[#7A6D5C]">{x.where}</span>
              </button>
            </li>
          ))}
          {!found.length && <li className={note + " px-3 py-2"}>{lands ? <><Search size={12} className="inline" /> No land by that name today. Pick it on the map.</> : "Loading the land…"}</li>}
        </ul>
      )}
    </div>
  );
}

const short = (names: string[]) => {
  const said = names.slice(0, 3).map((n) => n.replace(/, [^,]+$/, ""));
  return names.length > 3 ? `${said.join(", ")} and ${names.length - 3} more` : said.join(", ");
};

function Territory({ scene, a, i, lands }: { scene: SceneOf<"map">; a: Area; i: number; lands: Lands | null }) {
  const { setScene, picking, startPicking, stopPicking } = useStudio();
  const put = (p: Partial<Area>, key = "") => setScene({ areas: scene.areas.map((x, j) => (j === i ? { ...x, ...p } : x)) }, key && `a${i}${key}`);
  const on = picking?.scene === scene.id && picking.i === i ? picking.step : null;
  const sets = lands ? held(lands, a) : null;
  const add = (step: number, token: string) => lands && put(withLand(lands, a, step, landIds(lands, [token]), true));
  const pick = (step: number) => (
    <button type="button" aria-pressed={on === step} className={button + (on === step ? " !bg-[#F0BE4E]" : "")} onClick={() => (on === step ? stopPicking() : startPicking(i, step))}><MousePointerClick size={14} /> {on === step ? "Done" : "Pick land"}</button>
  );
  const lost = lands ? unknown(lands, [a.lands, ...a.steps.flatMap((s) => [s.add, s.drop])].flat()) : [];
  const byHand = a.points.length > 2 && !a.lands.length;
  return (
    <div className="space-y-2.5 rounded-xl border border-[#E2DACB] p-2.5">
      <div className="flex items-end gap-1">
        <TextField label={`Territory ${i + 1}`} value={a.label} placeholder="New France" onChange={(label) => put({ label }, "l")} />
        <YearField label="In the year" value={a.year} onChange={(year) => put({ year }, "y")} />
        <button type="button" className={iconButton} aria-label={`Remove territory ${i + 1}`} onClick={() => { stopPicking(); setScene({ areas: scene.areas.filter((_, j) => j !== i) }, ""); }}><Trash2 size={15} /></button>
      </div>
      {byHand ? (
        <>
          <p className={note}>Drawn by hand.</p>
          {lands && <button type="button" className={button} onClick={() => { const ids = landInside(lands, a.points); if (ids.length) put({ lands: landNames(lands, ids), points: [] }); }}>Follow the real land</button>}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2"><p className={note + " min-w-0"} data-testid={`land-${i}`}>{a.lands.length ? short(a.lands) : "No land yet."}</p>{pick(-1)}</div>
          <LandFinder lands={lands} label="Add land by name" onPick={(t) => add(-1, t)} />
        </>
      )}
      {lost.length > 0 && <p className={note + " !text-[#9A3B26]"}>Not on the map: {lost.slice(0, 6).join(", ")}. Use today&apos;s name for it.</p>}
      {a.steps.length > 0 && <p className="pt-1 text-xs font-semibold text-[#6B5F50]">Then it changes</p>}
      {a.steps.map((s, k) => (
        <div key={k} className="space-y-2 border-l-2 border-[#F0BE4E] pl-2.5" data-testid={`step-${i}-${k}`}>
          <div className="flex items-end gap-1">
            <YearField label={`Change ${k + 1}`} value={s.year} onChange={(year) => put({ steps: a.steps.map((x, j) => (j === k ? { ...x, year } : x)) }, `s${k}`)} />
            {pick(k)}
            <button type="button" className={iconButton + " ml-auto"} aria-label={`Remove change ${k + 1}`} onClick={() => { stopPicking(); put({ steps: a.steps.filter((_, j) => j !== k) }); }}><X size={15} /></button>
          </div>
          <p className={note}>{[s.add.length && `Gains ${short(s.add)}`, s.drop.length && `Loses ${short(s.drop)}`].filter(Boolean).join(". ") || "Pick the land it wins or loses."}</p>
          {on === k && <LandFinder lands={lands} label="Add land by name" onPick={(t) => add(k, t)} />}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {!byHand && (a.lands.length > 0 || a.steps.length > 0) && a.steps.length < 24 && (
          <button type="button" className={button} onClick={() => {
            const last = [a.year, ...a.steps.map((s) => s.year)].findLast((y) => y !== undefined);
            // Land that moves is best watched by a camera that moves with it.
            setScene({ areas: scene.areas.map((x, j) => (j === i ? { ...x, steps: [...x.steps, { year: last === undefined ? undefined : last + 10, add: [], drop: [] }] } : x)), ...(!a.steps.length && scene.camera === "fly" ? { camera: "follow" as const } : {}) }, "");
            startPicking(i, a.steps.length);
          }}><Plus size={14} /> It grows or shrinks</button>
        )}
      </div>
      <ChoiceField label="Drawn as" value={a.style} options={[["held", "Held"], ["occupied", "Occupied"], ["claimed", "Claimed"]]} onChange={(style) => put({ style })} />
      <div className="flex gap-2">
        <ColorField label="Colour" value={a.color} onChange={(color) => put({ color }, "c")} />
        <NumberField label="Gone after (seconds)" min={0} max={120} step={0.5} value={a.until ?? scene.durationInSeconds} onChange={(v) => put({ until: v >= scene.durationInSeconds ? undefined : v }, "u")} />
      </div>
      {byHand && <CheckField label="Colour the sea too" checked={a.overSea} onChange={(overSea) => put({ overSea })} />}
      {sets && a.steps.length > 0 && <p className={note}>{sets[0].length} land{sets[0].length === 1 ? "" : "s"} at the start, {sets.at(-1)!.length} at the end. Set the moment of each change under Timing.</p>}
    </div>
  );
}

export function TerritoriesForm({ scene }: { scene: SceneOf<"map"> }) {
  const { startPicking, picking, setScene } = useStudio(), lands = useLandList();
  const full = scene.areas.length >= 12, dated = scene.areas.some((a) => a.year !== undefined || a.steps.some((s) => s.year !== undefined));
  return (
    <Section title={`Territories (${scene.areas.length})`} open={scene.areas.length > 0}>
      {!picking && !full && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} onClick={() => startPicking(null)}><MousePointerClick size={14} /> New territory</button>
          <button type="button" className={button} onClick={() => startPicking(null, -1, true)}><PenLine size={14} /> Draw round it</button>
        </div>
      )}
      <p className={note}>Borders as they were, built from real provinces. They are today&apos;s provinces, so an old border is close, not exact. What belonged to whom is your research: name the source in the credits.</p>
      {scene.areas.map((a, i) => <Territory key={i} scene={scene} a={a} i={i} lands={lands} />)}
      {dated && <CheckField label="Show the year on the map" checked={scene.clock} onChange={(clock) => setScene({ clock })} />}
    </Section>
  );
}
