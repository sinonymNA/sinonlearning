// The fields for one scene, by type.
import { useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { palette, type DataCalloutScene, type FramedClipScene, type MapScene, type Scene } from "../schema";
import { addUpload, isMissing } from "../media";
import { button, CheckField, ColorField, FileButton, iconButton, NumberField, SelectField, TextField } from "./fields";

type FormProps<S extends Scene> = { scene: S; onChange: (s: S) => void };

const opt = (v: string) => v || undefined;

function Coords({ name, value, onChange }: { name: string; value: [number, number]; onChange: (v: [number, number]) => void }) {
  return (
    <>
      <NumberField label={name + " longitude"} value={value[0]} min={-180} max={180} step={0.1} onChange={(n) => onChange([n, value[1]])} />
      <NumberField label={name + " latitude"} value={value[1]} min={-90} max={90} step={0.1} onChange={(n) => onChange([value[0], n])} />
    </>
  );
}

function MapForm({ scene, onChange }: FormProps<MapScene>) {
  const set = (p: Partial<MapScene>) => onChange({ ...scene, ...p });
  const at = <T,>(list: T[], i: number, p: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...p } : x));
  const without = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i);
  return (
    <>
      <TextField label="Headline" value={scene.headline ?? ""} onChange={(v) => set({ headline: opt(v) })} />
      <TextField label="Subtitle" value={scene.subtitle ?? ""} onChange={(v) => set({ subtitle: opt(v) })} />
      <div className="flex gap-2">
        <SelectField
          label="Projection"
          value={scene.projection}
          options={[["orthographic", "Globe"], ["naturalEarth1", "Natural Earth"], ["mercator", "Mercator"]]}
          onChange={(projection) => set({ projection })}
        />
        <NumberField label="Zoom" value={scene.zoom} min={0.5} max={40} step={0.5} onChange={(zoom) => set({ zoom })} />
      </div>
      <div className="flex gap-2">
        <Coords name="Focus" value={scene.focusCoords} onChange={(focusCoords) => set({ focusCoords })} />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Pins</legend>
        {scene.pins.map((pin, i) => (
          <div key={i} className="space-y-2 rounded-md border border-slate-700/70 p-2">
            <div className="flex items-end gap-2">
              <TextField label={`Pin ${i + 1} label`} value={pin.label} onChange={(label) => set({ pins: at(scene.pins, i, { label }) })} />
              <ColorField label="Colour" value={pin.color} onChange={(color) => set({ pins: at(scene.pins, i, { color }) })} />
              <button type="button" className={iconButton} aria-label={`Remove pin ${i + 1}`} onClick={() => set({ pins: without(scene.pins, i) })}>
                <Trash2 size={16} />
              </button>
            </div>
            <div className="flex gap-2">
              <Coords name="Pin" value={pin.coords} onChange={(coords) => set({ pins: at(scene.pins, i, { coords }) })} />
            </div>
          </div>
        ))}
        <button type="button" className={button} onClick={() => set({ pins: [...scene.pins, { label: "New pin", coords: scene.focusCoords, color: palette.gold }] })}>
          <Plus size={14} /> Add pin
        </button>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Routes</legend>
        {scene.routes.map((r, i) => (
          <div key={i} className="space-y-2 rounded-md border border-slate-700/70 p-2">
            <div className="flex items-end gap-2">
              <TextField label={`Route ${i + 1} label`} value={r.label ?? ""} onChange={(v) => set({ routes: at(scene.routes, i, { label: opt(v) }) })} />
              <ColorField label="Colour" value={r.color} onChange={(color) => set({ routes: at(scene.routes, i, { color }) })} />
              <button type="button" className={iconButton} aria-label={`Remove route ${i + 1}`} onClick={() => set({ routes: without(scene.routes, i) })}>
                <Trash2 size={16} />
              </button>
            </div>
            <div className="flex gap-2">
              <Coords name="From" value={r.from} onChange={(from) => set({ routes: at(scene.routes, i, { from }) })} />
            </div>
            <div className="flex gap-2">
              <Coords name="To" value={r.to} onChange={(to) => set({ routes: at(scene.routes, i, { to }) })} />
            </div>
          </div>
        ))}
        <button
          type="button"
          className={button}
          onClick={() => {
            const [lon, lat] = scene.focusCoords;
            const from = scene.pins[0]?.coords ?? scene.focusCoords;
            const to: [number, number] = scene.pins[1]?.coords ?? [lon > 170 ? lon - 10 : lon + 10, lat];
            set({ routes: [...scene.routes, { from, to, color: palette.gold }] });
          }}
        >
          <Plus size={14} /> Add route
        </button>
      </fieldset>
    </>
  );
}

function ClipForm({ scene, onChange }: FormProps<FramedClipScene>) {
  const set = (p: Partial<FramedClipScene>) => onChange({ ...scene, ...p });
  const uploaded = scene.mediaUrl.startsWith("blob:");
  const video = scene.mediaType !== "image";
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <FileButton
          label="Upload clip or image"
          accept="video/*,image/*"
          onFile={(f) => set({ mediaUrl: addUpload(f), mediaName: f.name, mediaType: f.type.startsWith("image/") ? "image" : "video", startFromSeconds: 0 })}
        >
          <Upload size={14} /> {scene.mediaUrl ? "Replace clip or image" : "Upload clip or image"}
        </FileButton>
        {uploaded && <span className="min-w-0 truncate text-xs text-slate-400">{scene.mediaName}</span>}
      </div>
      {isMissing(scene.mediaUrl) && (
        <p className="text-xs text-amber-400">Uploads last until the tab closes. Upload {scene.mediaName ?? "this file"} again to use it.</p>
      )}
      {!uploaded && (
        <TextField
          label="Or a web address"
          value={scene.mediaUrl}
          placeholder="https://…/clip.mp4"
          onChange={(mediaUrl) => set({ mediaUrl: mediaUrl.trim(), mediaType: undefined, mediaName: undefined })}
        />
      )}
      <div className="flex gap-2">
        <SelectField
          label="Frame"
          value={scene.frameStyle}
          options={[["evidenceCard", "Evidence card"], ["vintageTV", "Vintage TV"], ["newspaper", "Newspaper"]]}
          onChange={(frameStyle) => set({ frameStyle })}
        />
        <SelectField label="Fit" value={scene.fit} options={[["contain", "Show everything"], ["cover", "Fill the frame"]]} onChange={(fit) => set({ fit })} />
      </div>
      {video && (
        <div className="flex items-end gap-4">
          <NumberField label="Start clip at (seconds)" value={scene.startFromSeconds} min={0} max={36000} step={0.5} onChange={(startFromSeconds) => set({ startFromSeconds })} />
          <div className="flex-1 pb-1.5">
            <CheckField label="Mute clip audio" checked={scene.muted} onChange={(muted) => set({ muted })} />
          </div>
        </div>
      )}
      <TextField label="Source label" value={scene.sourceLabel} onChange={(sourceLabel) => set({ sourceLabel })} />
      <TextField label="Caption" value={scene.caption} onChange={(caption) => set({ caption })} />
      <TextField label="Highlight quote" value={scene.highlightQuote ?? ""} rows={2} onChange={(v) => set({ highlightQuote: opt(v) })} />
    </>
  );
}

function CalloutForm({ scene, onChange }: FormProps<DataCalloutScene>) {
  const set = (p: Partial<DataCalloutScene>) => onChange({ ...scene, ...p });
  return (
    <>
      <TextField label="Headline" value={scene.headline} onChange={(headline) => set({ headline })} />
      <div className="flex items-end gap-2">
        <TextField label="Metric" value={scene.metric ?? ""} placeholder="$4.2 billion" onChange={(v) => set({ metric: opt(v) })} />
        <ColorField label="Accent" value={scene.accentColor ?? palette.gold} onChange={(accentColor) => set({ accentColor })} />
      </div>
      <TextField label="Sublabel" value={scene.sublabel ?? ""} onChange={(v) => set({ sublabel: opt(v) })} />
      <ListField
        key={"points-" + scene.id}
        label="Chart points (separate with commas)"
        separator=", "
        value={scene.chartPoints?.map(String) ?? []}
        onChange={(list) => {
          const nums = list.map(Number);
          if (!nums.every(Number.isFinite)) return null;
          set({ chartPoints: nums.length ? nums : undefined });
          return nums;
        }}
      />
      <TextField label="Chart label or source" value={scene.chartLabel ?? ""} onChange={(v) => set({ chartLabel: opt(v) })} />
      <ListField
        key={"bullets-" + scene.id}
        label="Bullet points (one per line)"
        separator={"\n"}
        value={scene.bulletPoints ?? []}
        onChange={(list) => {
          set({ bulletPoints: list.length ? list : undefined });
          return list;
        }}
      />
    </>
  );
}

// Edits a list as plain text. Half-typed text (a trailing comma, an empty
// line, "-") stays in the box without reaching the storyboard, until the
// storyboard itself changes from somewhere else.
function ListField({ label, separator, value, onChange }: { label: string; separator: string; value: string[]; onChange: (v: string[]) => (string | number)[] | null }) {
  const stored = value.join(separator);
  const [draft, setDraft] = useState({ text: stored, base: stored });
  const shown = draft.base === stored ? draft.text : stored;
  return (
    <TextField
      label={label}
      rows={separator === "\n" ? 3 : 2}
      value={shown}
      onChange={(text) => {
        const list = text.split(separator === "\n" ? "\n" : /[,\s]+/).map((x) => x.trim()).filter(Boolean);
        // The parent answers with the list it accepted (null: it refused).
        setDraft({ text, base: onChange(list)?.join(separator) ?? stored });
      }}
    />
  );
}

export function SceneForm({ scene, onChange }: FormProps<Scene>) {
  return (
    <div className="space-y-3 border-t border-slate-700 p-3">
      <NumberField label="Duration (seconds)" value={scene.durationInSeconds} min={1} max={120} step={0.5} onChange={(durationInSeconds) => onChange({ ...scene, durationInSeconds })} />
      <TextField label="Narration" value={scene.narrationText} rows={3} onChange={(narrationText) => onChange({ ...scene, narrationText })} />
      {scene.type === "map" && <MapForm scene={scene} onChange={onChange} />}
      {scene.type === "framedClip" && <ClipForm scene={scene} onChange={onChange} />}
      {scene.type === "dataCallout" && <CalloutForm scene={scene} onChange={onChange} />}
    </div>
  );
}
