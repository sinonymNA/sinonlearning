// Front lines: drawn on the map, and drawn again each time they move.
import { PenLine, Plus, Trash2, X } from "lucide-react";
import type { Front, SceneOf } from "../schema";
import { button, CheckField, ColorField, iconButton, note, primary, Section, TextField } from "./fields";
import { YearField } from "./Territories";
import { useStudio } from "./store";

export function FrontsForm({ scene }: { scene: SceneOf<"map"> }) {
  const { setScene, startSketch, sketch } = useStudio();
  const put = (i: number, p: Partial<Front>, key = "") => setScene({ fronts: scene.fronts.map((x, j) => (j === i ? { ...x, ...p } : x)) }, key && `f${i}${key}`);
  return (
    <Section title={`Front lines (${scene.fronts.length})`} open={scene.fronts.length > 0}>
      {scene.fronts.length < 8 && !sketch && <button type="button" className={scene.fronts.length ? button : primary} onClick={() => startSketch("front")}><PenLine size={14} /> Draw a front line</button>}
      {scene.fronts.map((x, i) => (
        <div key={i} className="space-y-2.5 rounded-xl border border-[var(--line)] p-2.5" data-testid={`front-${i}`}>
          <div className="flex items-end gap-1">
            <TextField label={`Front line ${i + 1}`} value={x.label} placeholder="Western Front" onChange={(label) => put(i, { label }, "l")} />
            <YearField label="On this date" hint="Sept 1914" value={x.year} onChange={(year) => put(i, { year }, "y")} />
            <button type="button" className={iconButton} aria-label={`Remove front line ${i + 1}`} onClick={() => setScene({ fronts: scene.fronts.filter((_, j) => j !== i) }, "")}><Trash2 size={15} /></button>
          </div>
          {x.steps.map((s, k) => (
            <div key={k} className="flex items-end gap-1 border-l-2 border-[var(--accent)] pl-2.5">
              <YearField label={`Move ${k + 1}`} hint="6 June 1944" value={s.year} onChange={(year) => put(i, { steps: x.steps.map((y, j) => (j === k ? { ...y, year } : y)) }, `s${k}`)} />
              <button type="button" className={button} onClick={() => startSketch("front", i, k)}><PenLine size={14} /> Redraw</button>
              <button type="button" className={iconButton + " ml-auto"} aria-label={`Remove move ${k + 1}`} onClick={() => put(i, { steps: x.steps.filter((_, j) => j !== k) })}><X size={15} /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {x.steps.length < 24 && <button type="button" className={button} onClick={() => startSketch("front", i, x.steps.length)}><Plus size={14} /> It moves: draw it there</button>}
            <button type="button" className={button} onClick={() => startSketch("front", i, -1)}><PenLine size={14} /> Redraw the start</button>
          </div>
          <CheckField label="Teeth on the other side" checked={x.flip} onChange={(flip) => put(i, { flip })} />
          <CheckField label="Mark the ground it crossed" checked={x.ground} onChange={(ground) => put(i, { ground })} />
          <ColorField label="Colour" value={x.color} onChange={(color) => put(i, { color }, "c")} />
        </div>
      ))}
      {scene.fronts.length > 0 && <p className={note}>The line glides from one position to the next. Between two dates you know, it is a guess: say so if it matters.</p>}
    </Section>
  );
}
