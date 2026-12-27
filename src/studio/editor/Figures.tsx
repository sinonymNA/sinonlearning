// Numbers on land: paste a table, say what it counts and who counted it.
import { useState } from "react";
import { figureName, readFigures } from "../figures";
import { unknown } from "../lands";
import type { SceneOf } from "../schema";
import { button, ChoiceField, ColorField, note, Section, TextField, warn } from "./fields";
import { useStudio } from "./store";
import { useLandList } from "./Territories";

const written = (f: SceneOf<"map">["figures"]) => (f?.items ?? []).map((x) => `${x.land}, ${x.value}`).join("\n");
export function FiguresForm({ scene }: { scene: SceneOf<"map"> }) {
  const { setScene } = useStudio(), lands = useLandList(scene.cuts), f = scene.figures, stored = written(f);
  const [draft, setDraft] = useState({ text: stored, base: stored }), text = draft.base === stored ? draft.text : stored;
  const lost = lands && f ? unknown(lands, f.items.map((x) => x.land)) : [];
  const put = (p: Partial<NonNullable<typeof f>>, key = "") => f && setScene({ figures: { ...f, ...p } }, key && `fig${key}`);
  return (
    <Section title={`Numbers on land (${f?.items.length ?? 0})`} open={!!f}>
      <TextField label="Paste a table: a land and its number on each line" rows={4} value={text} placeholder={"France, 38,000\nGermany, 51,000"} onChange={(v) => {
        const { items, unit } = readFigures(v), figures = items.length ? { as: "tint" as const, label: "", source: "", ...f, items: items.slice(0, 250), unit: unit || f?.unit || "" } : undefined;
        setDraft({ text: v, base: written(figures) });
        setScene({ figures }, "figtable");
      }} />
      {lost.length > 0 && <p className={warn}>Not on this map: {lost.join(", ")}. Use the name of a country or province of today.</p>}
      {f && (
        <>
          <ChoiceField label="Shown as" value={f.as} options={[["tint", "Shades"], ["circles", "Circles"]]} onChange={(as) => put({ as })} />
          <p className={note}>{f.as === "tint" ? "Shades suit rates and shares: per person, per cent. A big country looks like more than it is." : "Circles suit totals: people, tonnes, soldiers."} The largest here is {figureName(Math.max(...f.items.map((x) => x.value)), f.unit)}.</p>
          <TextField label="What it counts, and when" value={f.label} placeholder="Railway track in 1900, km" onChange={(label) => put({ label }, "l")} />
          <TextField label="Who counted it" value={f.source} placeholder="Book, archive or data set" onChange={(source) => put({ source }, "s")} />
          {!f.source.trim() && <p className={warn}>A number without a source is a rumour.</p>}
          <div className="flex items-end gap-2">
            <ColorField label="Colour" value={f.color} onChange={(color) => put({ color }, "c")} />
            <button type="button" className={button} onClick={() => setScene({ figures: undefined }, "")}>Remove the numbers</button>
          </div>
        </>
      )}
    </Section>
  );
}
