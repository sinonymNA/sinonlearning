// The inspector: every setting of the selected scene or layer.
import { clockOf, watchUrl } from "../tube";
import { EconSceneForm } from "./econ/SceneForm";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Camera, Copy, Crosshair, Film, Highlighter, ImagePlus, MapPin, PenLine, Play, Plus, Route as RouteIcon, Scissors, Search, Sparkles, SquareScissors, Trash2, Upload } from "lucide-react";
import { effects, halos, transitions, looks, versusLayouts, type Effect, type Layer, type LayerOf, type Pin, type Route, type Scene, type SceneOf } from "../schema";
import { loadPlaces, worldNow } from "../geo";
import { placesLearned, searchPlaces, type CountryInfo } from "../places";
import { readingTime } from "../script";
import { addMedia, isLink, isMissing, itemOf, playable, refOf } from "../media";
import { cutOut } from "../cutout";
import { creditOf, creditsOf } from "../credits";
import { comparable, isNote, wanted } from "../type";
import { SceneStill } from "./Timeline";
import { haloColors } from "../scenes/Layers";
import { moveLayer } from "../actions";
import { button, CheckField, ChoiceField, ColorField, FileButton, iconButton, lime, ListField, note, NumberField, primary, Section, SelectField, SliderField, TextField, warn } from "./fields";
import { BattleForm } from "./Battle";
import { FiguresForm } from "./Figures";
import { FrontsForm } from "./Fronts";
import { TerritoriesForm, YearField } from "./Territories";
import { Trim } from "./Trim";
import { fontPairIds, fontPairs } from "../themes";
import { diveTimes, spotTimes } from "../sound";
import { ReadIt, ReadNotes } from "./Narrator";
import { SceneRecorder, useSceneVoice } from "./Recorder";
import { CameraForm, ScoreForm, TimingForm } from "./Timing";
import { Selfie } from "./Selfie";
import { Words } from "./Words";
import { LineMarker } from "./LineMarker";
import { oldMap, storyAt } from "../era";
import { routeSpan } from "../clock";
import { TableForm } from "./TableForm";
import { PlayForm } from "./PlayForm";
import { keepMakers, useStudio } from "./store";
import { YouLayer } from "./You";

const opt = (v: string) => v || undefined;
const percent = (v: number) => `${Math.round(v * 100)}%`;
const at = <T,>(list: T[], i: number, p: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...p } : x));
const without = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i);
const names = { none: "Original", bw: "Black and white", sepia: "Sepia", green: "Green tint", faded: "Faded", punchy: "Vivid" } as const;
const lookOptions = looks.map((l) => [l, names[l]] as const);
export const transitionNames = { auto: "Surprise me", cut: "Cut", fade: "Fade", wipe: "Stripes", push: "Push", zoom: "Zoom", paper: "Torn paper", iris: "Circle", static: "TV static", film: "Film roll", burn: "Burn through", ink: "Ink blot", flash: "Camera flash", clock: "Clock hand", blinds: "Blinds", curtain: "Theatre curtain", glitch: "Glitch", page: "Page turn", walk: "Walk to the next" } as const;
const enterNames = { pop: "Pop", bounce: "Bounce", toss: "Tossed in", stamp: "Stamp", swing: "Swing in", spin: "Spin in", flip: "Flip", unroll: "Unroll", focus: "Into focus", neon: "Neon flicker", glitch: "Glitch", fade: "Fade", up: "Slide up", down: "Drop down", left: "From left", right: "From right", none: "Already there" } as const;
const exitNames = { none: "With the scene", fade: "Fade", shrink: "Shrink", tear: "Tears in half", burn: "Burns up", spin: "Spins away", focus: "Blurs out", glitch: "Glitch", up: "Flies up", down: "Falls", left: "To the left", right: "To the right" } as const;
const motionNames = { none: "Stays still", stopMotion: "Stop motion", float: "Floats", swing: "Swings", wiggle: "Wiggles", heartbeat: "Heartbeat", pulse: "Pulses", grow: "Grows slowly", shake: "Trembles", spin: "Turns", flicker: "Flickers" } as const;
export const effectNames: Record<Effect, string> = { film: "Old film", vhs: "VHS tape", dust: "Dust", snow: "Snow", rain: "Rain", embers: "Embers", smoke: "Smoke", confetti: "Confetti", money: "Raining money", spotlight: "Spotlight", shake: "Shaky camera" };
const list = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][];

export const countryList = (): CountryInfo[] => [...(worldNow("50m") ?? worldNow("110m"))?.countries.values() ?? []].map(({ name, center, zoom }) => ({ name, center, zoom }));

// Type a city or country, pick it, and it goes on the map.
export function PlaceFinder({ label, onPick, lost = "Not in the list. Drop a pin on the map by hand instead." }: { label: string; lost?: string; onPick: (p: ReturnType<typeof searchPlaces>[number]) => void }) {
  const [text, setText] = useState(""), [ready, setReady] = useState(placesLearned);
  useEffect(() => { let live = true; if (!ready) void loadPlaces().then(() => live && setReady(true), () => {}); return () => { live = false; }; }, [ready]);
  const found = useMemo(() => (text.length > 1 && (ready || text) ? searchPlaces(text, countryList()) : []), [text, ready]);
  return (
    <div>
      <TextField label={label} value={text} placeholder="Osaka, Venice, Mali…" onChange={setText} />
      {text.length > 1 && (
        <ul className="mt-1 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--paper)]">
          {found.map((p) => (
            <li key={p.name + p.coords}>
              <button type="button" className="flex w-full cursor-pointer items-center justify-between px-3 min-h-11 py-1.5 lg:min-h-0 text-left text-[13px] hover:bg-[var(--sunk)]" onClick={() => { onPick(p); setText(""); }}>
                {p.name} <span className="text-xs text-[var(--ink-2)]">{p.country ? "Country" : found.some((o) => o !== p && !o.country && o.name === p.name) ? `City, ${Math.abs(Math.round(p.coords[1]))}°${p.coords[1] < 0 ? "S" : "N"} ${Math.abs(Math.round(p.coords[0]))}°${p.coords[0] < 0 ? "W" : "E"}` : "City"}</span>
              </button>
            </li>
          ))}
          {!found.length && <li className={note + " px-3 py-2"}>{lost}</li>}
        </ul>
      )}
    </div>
  );
}

// Why there is no picture: its file is on another computer, or it is a link
// that has not been, or could not be, copied.
function Missing({ url, name }: { url: string; name?: string }) {
  const { fetching, bringLinks } = useStudio();
  if (!isMissing(url)) return null;
  if (!isLink(url)) return <p className={warn}>{name ?? "This file"} is not in this browser. Add it again.</p>;
  if (fetching) return <p role="status" className={note}>Fetching the picture…</p>;
  return (
    <p className={warn}>
      This picture is still a link. <a href={url} target="_blank" rel="noreferrer" className="font-semibold underline">Open it</a>, save the picture and drop it here, or <button type="button" className="min-h-10 cursor-pointer font-semibold underline lg:min-h-0" onClick={() => bringLinks(true)}>try again</button>.
    </p>
  );
}

// The picture or clip a scene is built around.
export function MainMedia({ scene }: { scene: Extract<Scene, { mediaUrl: string }> }) {
  const { addMain, setScene } = useMain();
  const { setSnipping, player, find, setTubing } = useStudio();
  const ask = "caption" in scene && isNote(scene.caption) ? wanted(scene.caption) : "";
  const has = !!scene.mediaUrl;
  const src = playable(scene.mediaUrl);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--sunk)]">
          {src ? scene.mediaType === "video" ? <video src={src} muted className="size-full object-cover" /> : (
            // eslint-disable-next-line @next/next/no-img-element -- a local object URL
            <img src={src} alt="" className="size-full object-cover" />
          ) : <ImagePlus size={20} className="text-[var(--ink-2)]" />}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <FileButton label="Upload clip or picture" accept="video/*,image/*" onFiles={(f) => void addMain(f[0])}>
            <Upload size={14} /> {has ? "Replace" : "Upload clip or picture"}
          </FileButton>
          {has && <button type="button" className="min-h-10 cursor-pointer lg:min-h-0 text-xs font-semibold text-[var(--act-ink)] underline" onClick={() => setScene({ mediaUrl: "", mediaType: undefined, mediaName: undefined })}>Remove</button>}
          {src && scene.mediaType !== "video" && <button type="button" className={button} onClick={() => { player.current?.pause(); setSnipping({ url: scene.mediaUrl, name: scene.mediaName ?? "Picture", credit: creditOf(scene.mediaUrl) }); }}><SquareScissors size={14} /> Cut someone out</button>}
        </div>
      </div>
      <Missing url={scene.mediaUrl} name={scene.mediaName} />
      {!has && <button type="button" className={button} onClick={() => find(ask)}><Search size={14} /> {ask ? `Find ${ask.length > 26 ? ask.slice(0, 25).trim() + "…" : ask}` : "Find a free picture"}</button>}
      {!has && scene.type === "framedClip" && <button type="button" className={button} onClick={() => setTubing({ sceneId: scene.id })}><Film size={14} /> Use part of a YouTube video</button>}
      {!has && <p className={note}>{ask ? "This note is for you. It is never shown in the video." : "Or drop a file on the video, or paste a picture."}</p>}
    </div>
  );
}
function useMain() {
  const { placeMedia: place, say, setScene } = useStudio();
  return {
    setScene,
    addMain: async (f: File) => {
      try {
        const m = await addMedia(f, f.name);
        if (m.type !== "audio") place({ ...m, type: m.type, url: refOf(m) }, "main");
      } catch (e) {
        say((e as Error).message, true);
      }
    },
  };
}

function Coords({ name, value, onChange }: { name: string; value: [number, number]; onChange: (v: [number, number]) => void }) {
  return (
    <div className="flex gap-2">
      <NumberField label={name + " longitude"} value={value[0]} min={-180} max={180} step={0.1} onChange={(n) => onChange([n, value[1]])} />
      <NumberField label={name + " latitude"} value={value[1]} min={-90} max={90} step={0.1} onChange={(n) => onChange([value[0], n])} />
    </div>
  );
}

function MapForm({ scene }: { scene: SceneOf<"map"> }) {
  const { setScene: set, pinning, setPinning, startSketch, sb } = useStudio();
  const { year } = storyAt(sb, sb.scenes.indexOf(scene));
  const pin = (i: number, p: Partial<Pin>, k = Object.keys(p).join()) => set({ pins: at(scene.pins, i, p) }, `pin${i}${k}`);
  const route = (i: number, p: Partial<Route>, k = Object.keys(p).join()) => set({ routes: at(scene.routes, i, p) }, `route${i}${k}`);
  return (
    <>
      <Section title="Place">
        <PlaceFinder label="Go to" onPick={(p) =>
          set({ focusCoords: p.coords, zoom: p.zoom, headline: scene.headline && scene.headline !== "Where it happened" ? scene.headline : p.name,
            ...(p.country ? { highlights: [...scene.highlights.filter((h) => h.country !== p.country), { country: p.country }] } : { pins: [...scene.pins, { label: p.name, coords: p.coords, style: "dot" }] }) }, "place")} />
        <p className={note}>On the video: drag the map to move it, scroll to zoom, drag a pin to move it.</p>
        <SliderField label="Zoom" min={0.8} max={24} step={0.1} value={scene.zoom} show={(v) => `${v.toFixed(1)}×`} onChange={(zoom) => set({ zoom })} />
        <ChoiceField label="Map" value={scene.projection} options={[["orthographic", "Globe"], ["naturalEarth1", "Flat"], ["mercator", "Mercator"]]} onChange={(projection) => set({ projection })} />
        <ChoiceField label="Camera" value={scene.camera} options={[["fly", "Fly in"], ["push", "Slow push"], ["still", "Still"], ["follow", "Follow the story"]]} onChange={(camera) => set({ camera })} />
        {scene.camera === "follow" && <p className={note}>{scene.areas.length + scene.pins.length + scene.routes.length + scene.fronts.length ? "The camera keeps everything on the map in view, and moves as more of it comes." : "Add a territory, a pin or a route for it to follow."}</p>}
        <CheckField label="Mountains" checked={scene.relief} onChange={(relief) => set({ relief })} />
        <CheckField label="Rivers and lakes" checked={scene.water} onChange={(water) => set({ water })} />
        <ChoiceField label="Borders" value={scene.borders} options={[["auto", "Say they are modern"], ["none", "Leave them off"], ["plain", "Just draw them"]]} onChange={(borders) => set({ borders })} />
        {oldMap(year) && scene.borders !== "none" && <p className={note}>This part of the story is about {year}. The map only knows today’s borders, so it says so in the margin.</p>}
      </Section>
      <Section title="Words">
        <TextField label="Headline" value={scene.headline ?? ""} onChange={(v) => set({ headline: opt(v) })} />
        <TextField label="Subtitle" value={scene.subtitle ?? ""} onChange={(v) => set({ subtitle: opt(v) })} />
      </Section>
      <Section title={`Countries (${scene.highlights.length})`}>
        <PlaceFinder label="Highlight a country" onPick={(p) => p.country && !scene.highlights.some((h) => h.country === p.country) && set({ highlights: [...scene.highlights, { country: p.country, label: p.name }] })} />
        {scene.highlights.map((h, i) => (
          <div key={h.country} className="flex items-end gap-2">
            <TextField label={h.country} value={h.label ?? ""} placeholder="Name on the map" onChange={(v) => set({ highlights: at(scene.highlights, i, { label: opt(v) }) }, `hl${i}`)} />
            <ColorField label="Colour" value={h.color} fallback="#C9A24B" onChange={(color) => set({ highlights: at(scene.highlights, i, { color }) }, `hc${i}`)} />
            <button type="button" className={iconButton} aria-label={`Remove ${h.country}`} onClick={() => set({ highlights: without(scene.highlights, i) }, "")}><Trash2 size={15} /></button>
          </div>
        ))}
        {scene.highlights.length > 0 && <p className={note}>These are today&apos;s borders. Say so if the story is older than they are.</p>}
      </Section>
      <TerritoriesForm scene={scene} />
      <FrontsForm scene={scene} />
      <FiguresForm scene={scene} />
      <Section title={`Pins (${scene.pins.length})`}>
        <button type="button" aria-pressed={pinning} className={button + (pinning ? " !bg-[var(--accent)]" : "")} onClick={() => setPinning(!pinning)}><MapPin size={14} /> {pinning ? "Click the map" : "Drop a pin"}</button>
        {scene.pins.map((p, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-[var(--line)] p-2.5">
            <div className="flex items-end gap-1">
              <TextField label={`Pin ${i + 1}`} value={p.label} onChange={(label) => pin(i, { label })} />
              <YearField label="Date" hint="7 Dec 1941" value={p.year} onChange={(year) => pin(i, { year })} />
              <button type="button" className={iconButton} aria-label={`Remove pin ${i + 1}`} onClick={() => set({ pins: without(scene.pins, i) }, "")}><Trash2 size={15} /></button>
            </div>
            <div className="flex gap-2">
              <SelectField label="Style" value={p.style} options={[["dot", "Pulse"], ["flag", "Flag"], ["city", "City"], ["burst", "Battle"]]} onChange={(style) => pin(i, { style })} />
              <ColorField label="Colour" value={p.color} onChange={(color) => pin(i, { color })} />
            </div>
          </div>
        ))}
      </Section>
      <Section title={`Routes (${scene.routes.length})`}>
        <button type="button" className={primary} onClick={() => startSketch("route")}><PenLine size={14} /> Draw a route</button>
        <button type="button" className={button} onClick={() => {
          const [lon, lat] = scene.focusCoords;
          const from = scene.pins[0]?.coords ?? scene.focusCoords;
          const to: [number, number] = scene.pins[1]?.coords ?? [lon > 170 ? lon - 8 : lon + 8, lat];
          set({ routes: [...scene.routes, { from, to, style: "solid", arrow: true, bend: 0.22, via: [], traveller: "none" }] }, "");
        }}><RouteIcon size={14} /> Pin to pin</button>
        {scene.routes.map((r, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-[var(--line)] p-2.5">
            <div className="flex items-end gap-1">
              <TextField label={`Route ${i + 1}`} value={r.label ?? ""} placeholder="Label" onChange={(v) => route(i, { label: opt(v) })} />
              <YearField label="Date" hint="Aug 1914" value={r.year} onChange={(year) => route(i, { year })} />
              <button type="button" className={iconButton} aria-label={`Remove route ${i + 1}`} onClick={() => set({ routes: without(scene.routes, i) }, "")}><Trash2 size={15} /></button>
            </div>
            {scene.pins.length > 0 && (
              <div className="flex gap-2">
                {(["from", "to"] as const).map((end) => (
                  <SelectField key={end} label={end === "from" ? "From" : "To"} value={String(scene.pins.findIndex((p) => p.coords[0] === r[end][0] && p.coords[1] === r[end][1]))}
                    options={[["-1", "Coordinates"], ...scene.pins.map((p, k) => [String(k), p.label || `Pin ${k + 1}`] as const)]} onChange={(k) => k !== "-1" && route(i, { [end]: scene.pins[Number(k)].coords })} />
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <SelectField label="Travelling" value={r.traveller} options={[["none", "Arrow"], ["ship", "Ship"], ["train", "Train"], ["plane", "Plane"], ["truck", "Truck"], ["coins", "Coins"], ["wheat", "Grain"], ["swords", "Army"], ["scroll", "Ideas"]]} onChange={(traveller) => route(i, { traveller })} />
              <SelectField label="Line" value={r.style} options={[["solid", "Solid"], ["dashed", "Dashed"], ["army", "Army on the march"]]} onChange={(style) => route(i, { style })} />
              <ColorField label="Colour" value={r.color} onChange={(color) => route(i, { color })} />
            </div>
            {r.style === "army" && (
              <>
                <CheckField label="It wastes away on the march" checked={r.left !== undefined} onChange={(on) => route(i, { left: on ? 0.4 : undefined })} />
                {r.left !== undefined && <SliderField label="How much of it arrives" min={0.03} max={1} step={0.01} value={r.left} show={percent} onChange={(left) => route(i, { left })} />}
              </>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={button} onClick={() => startSketch("route", i)}><PenLine size={14} /> Draw it again</button>
              <span className={note}>{r.via.length ? `${r.via.length} stop${r.via.length > 1 ? "s" : ""} on the way.` : "Straight there."}</span>
              {r.via.length > 0 && <button type="button" className={button} onClick={() => route(i, { via: [], smooth: undefined })}>No stops</button>}
            </div>
            {r.via.length > 0 && <CheckField label="Glide past them in one easy curve" checked={!!r.smooth} onChange={(on) => route(i, { smooth: on || undefined })} />}
            <SliderField label="Seconds on the way" min={0.4} max={Math.max(2, Math.floor(scene.durationInSeconds))} step={0.1} value={r.takes ?? Math.round(routeSpan(scene, i) * 10) / 10} show={(v) => `${v.toFixed(1)} s`} onChange={(takes) => route(i, { takes })} />
            <SliderField label="Bend" min={-0.6} max={0.6} step={0.02} value={r.bend} onChange={(bend) => route(i, { bend })} />
            <details>
              <summary className="cursor-pointer text-xs font-semibold text-[var(--ink-2)]">Coordinates</summary>
              <div className="mt-2 space-y-2">
                <Coords name="From" value={r.from} onChange={(from) => route(i, { from })} />
                <Coords name="To" value={r.to} onChange={(to) => route(i, { to })} />
              </div>
            </details>
          </div>
        ))}
      </Section>
    </>
  );
}

function Crop({ value, onChange }: { value: { cropX: number; cropY: number; cropZoom: number }; onChange: (p: object) => void }) {
  return (
    <>
      <SliderField label="Zoom in on it" min={1} max={5} step={0.05} value={value.cropZoom} show={(v) => `${v.toFixed(2)}×`} onChange={(cropZoom) => onChange({ cropZoom })} />
      <div className="flex gap-3">
        <SliderField label="Left to right" min={0} max={1} step={0.01} value={value.cropX} onChange={(cropX) => onChange({ cropX })} />
        <SliderField label="Top to bottom" min={0} max={1} step={0.01} value={value.cropY} onChange={(cropY) => onChange({ cropY })} />
      </div>
    </>
  );
}

function TubeFields({ scene }: { scene: SceneOf<"framedClip"> }) {
  const { setScene: set, setTubing } = useStudio();
  const tube = scene.tube!;
  return (
    <Section title="YouTube clip">
      <p className={note}>{clockOf(scene.startFromSeconds)} to {clockOf(scene.startFromSeconds + scene.durationInSeconds)} of <a className="underline" href={watchUrl(tube.id, scene.startFromSeconds)} target="_blank" rel="noreferrer">this video</a>. The scene&apos;s length is the clip&apos;s length.</p>
      <button type="button" className={button} onClick={() => setTubing({ sceneId: scene.id })}>Choose the times again</button>
      <TextField label="Name on the card" value={tube.title} onChange={(title) => set({ tube: { ...tube, title: title.slice(0, 200) } })} />
      <CheckField label="Mute the clip" checked={scene.muted} onChange={(muted) => set({ muted })} />
      {!scene.muted && <SliderField label="Clip volume" min={0} max={1} step={0.05} value={scene.volume} show={percent} onChange={(volume) => set({ volume })} />}
      <button type="button" className="min-h-10 cursor-pointer text-xs font-semibold text-[var(--act-ink)] underline lg:min-h-0" onClick={() => set({ tube: undefined, startFromSeconds: 0 })}>Remove the clip</button>
      <p className={note}>It plays here and full screen. A downloaded video file shows a card with the link instead.</p>
    </Section>
  );
}

function ClipForm({ scene }: { scene: SceneOf<"framedClip"> }) {
  const { setScene: set } = useStudio();
  const video = scene.mediaType === "video";
  return (
    <>
      {scene.tube ? <TubeFields scene={scene} /> : <><Section title="Clip or picture">
        <MainMedia scene={scene} />
        <ChoiceField label="Frame" value={scene.frameStyle} options={[["evidenceCard", "Taped print"], ["torn", "Torn paper"], ["fullBleed", "Full screen"], ["polaroid", "Polaroid"], ["newspaper", "Newspaper"], ["vintageTV", "Old TV"]]} onChange={(frameStyle) => set({ frameStyle })} />
        <ChoiceField label="Movement" value={scene.move} options={[["in", "Push in"], ["out", "Pull out"], ["left", "Pan left"], ["right", "Pan right"], ["still", "Still"]]} onChange={(move) => set({ move })} />
        <SelectField label="Colour" value={scene.look} options={lookOptions} onChange={(look) => set({ look })} />
        {scene.frameStyle !== "fullBleed" && <ChoiceField label="Fit" value={scene.fit} options={[["contain", "Show all of it"], ["cover", "Fill the frame"]]} onChange={(fit) => set({ fit })} />}
      </Section>
      {video && (
        <Section title="Video">
          <Trim key={scene.mediaUrl} url={scene.mediaUrl} start={scene.startFromSeconds} uses={scene.durationInSeconds * scene.speed} onChange={(startFromSeconds) => set({ startFromSeconds })} />
          <NumberField label="Speed" min={0.25} max={4} step={0.25} value={scene.speed} onChange={(speed) => set({ speed })} />
          <CheckField label="Mute the clip" checked={scene.muted} onChange={(muted) => set({ muted })} />
          {!scene.muted && <SliderField label="Clip volume" min={0} max={1} step={0.05} value={scene.volume} show={percent} onChange={(volume) => set({ volume })} />}
        </Section>
      )}
      </>}
      <Section title="Words">
        <TextField label="Caption" value={scene.caption} onChange={(caption) => set({ caption })} />
        <TextField label="Source" value={scene.sourceLabel} placeholder="Archive, year, licence" onChange={(sourceLabel) => set({ sourceLabel })} />
        <TextField label="Pull quote" rows={2} value={scene.highlightQuote ?? ""} placeholder="*Star* words to highlight them" onChange={(v) => set({ highlightQuote: opt(v) })} />
      </Section>
      {!scene.tube && <Section title="Crop" open={false}><Crop value={scene} onChange={set} /></Section>}
    </>
  );
}

const screenLabels = { tv: "CH 3", computer: "PLAY 1969.AVI", cinema: "Picture start", painting: "" } as const;
function DiveForm({ scene }: { scene: SceneOf<"dive"> }) {
  const { setScene: set, peek } = useStudio();
  const video = scene.mediaType === "video", d = diveTimes(scene);
  const plain = !scene.label || Object.values(screenLabels).some((l) => l === scene.label);
  return (
    <>
      <Section title="What plays inside">
        <MainMedia scene={scene} />
        {video && (
          <>
            <Trim key={scene.mediaUrl} url={scene.mediaUrl} start={scene.startFromSeconds} uses={Math.max(0.5, scene.durationInSeconds - (scene.screen === "painting" ? 0 : d.clear)) * scene.speed} onChange={(startFromSeconds) => set({ startFromSeconds })} />
            <CheckField label="Mute the clip" checked={scene.muted} onChange={(muted) => set({ muted })} />
            {!scene.muted && <SliderField label="Clip volume" min={0} max={1} step={0.05} value={scene.volume} show={percent} onChange={(volume) => set({ volume })} />}
          </>
        )}
      </Section>
      <Section title="The screen">
        <ChoiceField label="Dive into" value={scene.screen} options={[["tv", "Old TV"], ["computer", "90s computer"], ["cinema", "Cinema"], ["painting", "Painting"]]} onChange={(screen) => { set({ screen, ...(plain ? { label: screenLabels[screen] } : {}) }); peek(0, d.clear + 1.5); }} />
        <TextField label={{ tv: "Channel", computer: "Typed command", cinema: "Before the countdown", painting: "Brass plaque" }[scene.screen]} value={scene.label} placeholder={screenLabels[scene.screen] || "Title, artist, year"} onChange={(label) => set({ label })} />
        <SliderField label="Dive in after" min={0.6} max={6} step={0.1} value={scene.diveAt} show={(v) => `${v.toFixed(1)} s`} onChange={(diveAt) => set({ diveAt })} />
        <ChoiceField label="At the end" value={scene.ending} options={[["stay", "Stay inside"], ["back", "Pull back out"], ["off", "Switch it off"]]} onChange={(ending) => { set({ ending }); if (ending !== "stay") peek(Math.max(0, scene.durationInSeconds - 2.4), scene.durationInSeconds - 0.1); }} />
        <button type="button" className={button} onClick={() => peek(0, d.clear + 1.5)}><Play size={14} /> Watch the dive</button>
      </Section>
      <Section title="Look">
        <SelectField label="Colour" value={scene.look} options={lookOptions} onChange={(look) => set({ look })} />
        <ChoiceField label="Once you are inside" value={scene.fit} options={[["cover", "Fill the picture"], ["contain", "Show all of it"]]} onChange={(fit) => set({ fit })} />
        {scene.screen !== "painting" && <CheckField label={scene.screen === "cinema" ? "Scratches and dust" : "Curved glass and scan lines"} checked={scene.overlay} onChange={(overlay) => set({ overlay })} />}
        <TextField label="Caption" value={scene.caption} onChange={(caption) => set({ caption })} />
        <TextField label="Source" value={scene.sourceLabel} placeholder="Archive, year, licence" onChange={(sourceLabel) => set({ sourceLabel })} />
      </Section>
      <Section title="Crop" open={false}><Crop value={scene} onChange={set} /></Section>
    </>
  );
}

function PhotosForm({ scene }: { scene: SceneOf<"photos"> }) {
  const { setScene: set, addFiles, peek } = useStudio();
  const { items } = scene;
  return (
    <>
      <Section title={`Pictures and clips (${items.length} of 12)`}>
        <FileButton label="Add pictures and clips to this scene" accept="image/*,video/*" multiple onFiles={(f) => void addFiles(f)}><Upload size={14} /> Add pictures and clips</FileButton>
        {!items.length && <p className={note}>Choose several at once, drop them on the video, or pick them under Media.</p>}
        <ol className="space-y-2">
          {items.map((p, i) => (
            <li key={i} className="flex items-end gap-1.5 rounded-xl border border-[var(--line)] p-2">
              <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-[var(--sunk)]">
                {playable(p.mediaUrl) && (p.mediaType === "video" ? <video src={playable(p.mediaUrl)} muted className="size-full object-cover" /> : (
                  // eslint-disable-next-line @next/next/no-img-element -- a local object URL
                  <img src={playable(p.mediaUrl)} alt="" className="size-full object-cover" />
                ))}
              </div>
              <TextField label={`Caption ${i + 1}`} value={p.caption} onChange={(caption) => set({ items: at(items, i, { caption }) }, `cap${i}`)} />
              <button type="button" className={iconButton} aria-label={`Move picture ${i + 1} earlier`} disabled={i === 0} onClick={() => { const l = [...items]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set({ items: l }, ""); }}><ArrowUp size={15} /></button>
              <button type="button" className={iconButton} aria-label={`Remove picture ${i + 1}`} onClick={() => set({ items: without(items, i) }, "")}><Trash2 size={15} /></button>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="Layout">
        <ChoiceField label="Shown as" value={scene.layout} options={[["pile", "Thrown on a pile"], ["board", "Evidence board"], ["reel", "Film strip"]]} onChange={(layout) => { set({ layout }); peek(0, scene.durationInSeconds - 0.1); }} />
        <TextField label="Headline" value={scene.headline ?? ""} onChange={(v) => set({ headline: opt(v) })} />
      </Section>
    </>
  );
}

function Atmosphere({ scene }: { scene: Scene }) {
  const { setScene: set } = useStudio();
  return (
    <Section title="Atmosphere" open={scene.effects.length > 0}>
      <div role="group" aria-label="Atmosphere" className="flex flex-wrap gap-1">
        {effects.map((e) => {
          const on = scene.effects.includes(e);
          return (
            <button key={e} type="button" aria-pressed={on} onClick={() => set({ effects: on ? scene.effects.filter((x) => x !== e) : [...scene.effects, e] }, "")}
              className={`min-h-10 cursor-pointer rounded-lg border px-3 py-1 text-[13px] lg:min-h-0 lg:px-2.5 lg:text-xs font-semibold ${on ? "border-[var(--strong)] bg-[var(--strong)] text-white" : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--sunk)]"}`}>{effectNames[e]}</button>
          );
        })}
      </div>
      <p className={note}>Combine them: old film with dust, or smoke with embers.</p>
    </Section>
  );
}

function CalloutForm({ scene }: { scene: SceneOf<"dataCallout"> }) {
  const { setScene: set } = useStudio();
  return (
    <>
      <Section title="Number">
        <TextField label="Headline" value={scene.headline} onChange={(headline) => set({ headline })} />
        <div className="flex items-end gap-2">
          <TextField label="Big number" value={scene.metric ?? ""} placeholder="$4.2 billion" onChange={(v) => set({ metric: opt(v) })} />
          <ColorField label="Colour" value={scene.accentColor} onChange={(accentColor) => set({ accentColor })} />
        </div>
        <TextField label="Underneath" value={scene.sublabel ?? ""} onChange={(v) => set({ sublabel: opt(v) })} />
      </Section>
      <Section title="Chart">
        <ChoiceField label="Kind" value={scene.chartType} options={[["line", "Line"], ["bar", "Bars"]]} onChange={(chartType) => set({ chartType })} />
        <ListField key={"p" + scene.id} label="Values" separator=", " placeholder="42, 47, 55" value={scene.chartPoints?.map(String) ?? []} onChange={(list) => {
          const nums = list.map(Number);
          if (!nums.every(Number.isFinite)) return null;
          set({ chartPoints: nums.length ? nums : undefined });
          return nums;
        }} />
        <ListField key={"n" + scene.id} label="Names under them" separator=", " placeholder="1700, 1710, 1720" value={scene.chartNames ?? []} onChange={(list) => { set({ chartNames: list.length ? list : undefined }); return list; }} />
        <TextField label="Where the numbers come from" value={scene.chartLabel ?? ""} onChange={(v) => set({ chartLabel: opt(v) })} />
        {scene.chartPoints && !scene.chartLabel && <p className={warn}>Name a source, or say the figures are illustrative.</p>}
      </Section>
      <Section title="Points" open={!!scene.bulletPoints}>
        <ListField key={"b" + scene.id} label="One per line" separator={"\n"} value={scene.bulletPoints ?? []} onChange={(list) => { set({ bulletPoints: list.length ? list : undefined }); return list; }} />
      </Section>
    </>
  );
}

const layoutNames = { split: "Split screen", pair: "Two exhibits", scale: "On the scales", bars: "To scale", tape: "Tale of the tape", myth: "Myth and fact", reveal: "Then and now", accounts: "Two witnesses" } as const;
const sideNames: Partial<Record<SceneOf<"versus">["layout"], [string, string]>> = { myth: ["What people say", "What is true"], reveal: ["Then", "Now"], accounts: ["First witness", "Second witness"] };
// Every arrangement, drawn with this scene's own words and pictures.
function VersusPicker({ scene }: { scene: SceneOf<"versus"> }) {
  const { sb, setScene, peek } = useStudio();
  const shown = useDeferredValue(scene);
  const width = sb.meta.width > sb.meta.height ? 128 : sb.meta.width === sb.meta.height ? 104 : 78;
  return (
    <div role="group" aria-label="Arrangement" className={`grid gap-2 ${width > 100 ? "grid-cols-2" : "grid-cols-3"}`}>
      {versusLayouts.map((layout) => (
        <button key={layout} type="button" aria-pressed={scene.layout === layout} aria-label={layoutNames[layout]} onClick={() => { setScene({ layout }, ""); peek(0, Math.min(4, scene.durationInSeconds - 0.2)); }}
          className={`flex cursor-pointer flex-col items-center overflow-hidden rounded-xl border-2 p-1 focus-visible:outline-2 focus-visible:outline-[var(--act)] ${scene.layout === layout ? "border-[var(--act)] bg-[var(--sunk)]" : "border-[var(--line)] hover:border-[var(--act)]"}`}>
          <LayoutStill scene={shown} layout={layout} width={width} />
          <span className="mt-1 text-center text-[11px] font-bold leading-tight">{layoutNames[layout]}</span>
          {layout === "bars" && !comparable(scene.left.value, scene.right.value) && <span className="text-center text-[10px] leading-tight text-[var(--ink-2)]">needs two numbers</span>}
        </button>
      ))}
    </div>
  );
}
function LayoutStill({ scene, layout, width }: { scene: SceneOf<"versus">; layout: SceneOf<"versus">["layout"]; width: number }) {
  const { sb } = useStudio();
  const own = useMemo(() => ({ ...scene, layout, layers: [], effects: [] }), [scene, layout]);
  return <span className="block overflow-hidden rounded-lg text-left"><SceneStill scene={own} meta={sb.meta} width={width} /></span>;
}

function DocumentForm({ scene }: { scene: SceneOf<"document"> }) {
  const { setScene: set, peek, player } = useStudio();
  const [marking, setMarking] = useState<number | null>(null); // which line, or -1 for a new one
  const times = spotTimes(scene);
  const line = (i: number, p: object, key: string) => set({ spots: at(scene.spots, i, p) }, key + i);
  return (
    <>
      <Section title="The document">
        <MainMedia scene={scene} />
        <TextField label="What it is" value={scene.caption} placeholder="Jackson’s veto message, 1832" onChange={(caption) => set({ caption })} />
        <TextField label="Source" value={scene.sourceLabel} placeholder="Archive, year, licence" onChange={(sourceLabel) => set({ sourceLabel })} />
      </Section>
      <Section title={`Marked lines (${scene.spots.length})`}>
        <button type="button" className={button} disabled={!playable(scene.mediaUrl) || scene.spots.length >= 8} onClick={() => { player.current?.pause(); setMarking(-1); }}><Highlighter size={14} /> Mark a line</button>
        <p className={note}>The camera closes in on each line in turn. Give the words as written, then say them your way or in English.</p>
        {scene.spots.map((s, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-[var(--line)] p-2.5">
            <TextField label={`Line ${i + 1}, as written`} rows={2} value={s.words} placeholder="*Star* words to highlight them" onChange={(words) => line(i, { words }, "sw")} />
            <TextField label="In plain English" rows={2} value={s.plain} onChange={(plain) => line(i, { plain }, "sp")} />
            <div className="flex gap-1">
              <button type="button" className={button} onClick={() => setMarking(i)}>Mark again</button>
              <button type="button" className={iconButton} aria-label={`Play line ${i + 1}`} onClick={() => peek(times[i] - 0.3, 3.4)}><Play size={14} /></button>
              <button type="button" className={iconButton} aria-label={`Remove line ${i + 1}`} onClick={() => set({ spots: without(scene.spots, i) }, "")}><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
      </Section>
      {marking !== null && <LineMarker scene={scene} at={marking} onClose={() => setMarking(null)} onDone={(box) => {
        setMarking(null);
        const n = marking < 0 ? scene.spots.length + 1 : scene.spots.length;
        set({ spots: marking < 0 ? [...scene.spots, { ...box, words: "", plain: "" }] : at(scene.spots, marking, box), durationInSeconds: Math.max(scene.durationInSeconds, 2 + n * 3) }, "");
      }} />}
    </>
  );
}

function QuestionForm({ scene }: { scene: SceneOf<"question"> }) {
  const { setScene: set } = useStudio();
  return (
    <Section title="Question">
      <TextField label="What do you ask them?" rows={3} value={scene.question} placeholder="*Star* words to highlight them" onChange={(question) => set({ question })} />
      <ListField label="Choices, one per line (up to four, or none)" separator={"\n"} value={scene.choices} onChange={(v) => { const choices = v.slice(0, 4); set({ choices }); return choices; }} />
      {scene.choices.length > 0 && <SelectField label="The right one" value={scene.choices.includes(scene.answer) ? scene.answer : ""} options={[["", "Do not say"], ...scene.choices.map((c) => [c, c] as const)]} onChange={(answer) => set({ answer })} />}
      {!scene.choices.length && <TextField label="Answer, shown when the time is up" value={scene.answer} placeholder="Leave empty to let the class decide" onChange={(answer) => set({ answer })} />}
      <TextField label="Above it" value={scene.kicker} onChange={(kicker) => set({ kicker })} />
      <p className={note}>The time to think is the length of the scene.</p>
    </Section>
  );
}

function StoryForm({ scene }: { scene: SceneOf<"title"> | SceneOf<"quote"> | SceneOf<"timeline"> | SceneOf<"versus"> | SceneOf<"canvas"> }) {
  const { setScene: set, say } = useStudio();
  const upload = async (f: File, done: (url: string, type: "image" | "video") => void) => {
    try {
      const m = await addMedia(f, f.name);
      if (m.type !== "audio") done(refOf(m), m.type);
    } catch (e) {
      say((e as Error).message, true);
    }
  };
  if (scene.type === "title")
    return (
      <>
        <Section title="Words">
          <TextField label="Title" rows={2} value={scene.title} placeholder="*Star* words to highlight them" onChange={(title) => set({ title })} />
          <TextField label="Above it" value={scene.kicker ?? ""} placeholder="Place, year" onChange={(v) => set({ kicker: opt(v) })} />
          <TextField label="Below it" value={scene.subtitle ?? ""} onChange={(v) => set({ subtitle: opt(v) })} />
          <ChoiceField label="Position" value={scene.align} options={[["left", "Left"], ["center", "Centre"]]} onChange={(align) => set({ align })} />
        </Section>
        <Section title="Background">
          <ChoiceField label="Behind the title" value={scene.backdrop} options={[["map", "Globe"], ["contours", "Contours"], ["picture", "Picture"]]} onChange={(backdrop) => set({ backdrop })} />
          {scene.backdrop === "picture" && <MainMedia scene={scene} />}
          {scene.backdrop === "map" && <PlaceFinder label="The globe turns to" onPick={(p) => set({ globe: p.coords }, "")} />}
          {scene.backdrop === "map" && <p className={note}>{scene.globe ? <>Turning to the place you chose. <button type="button" className="min-h-10 cursor-pointer font-bold underline lg:min-h-0" onClick={() => set({ globe: undefined })}>Follow the story instead</button></> : "It turns to the first place on your maps."}</p>}
        </Section>
      </>
    );
  if (scene.type === "quote")
    return (
      <Section title="Quotation">
        <TextField label="Quote" rows={4} value={scene.quote} placeholder="*Star* words to highlight them" onChange={(quote) => set({ quote })} />
        <TextField label="Who said it" value={scene.speaker} onChange={(speaker) => set({ speaker })} />
        <TextField label="Who they were" value={scene.role ?? ""} onChange={(v) => set({ role: opt(v) })} />
        <MainMedia scene={scene} />
      </Section>
    );
  if (scene.type === "canvas")
    return (
      <Section title="Background">
        <ChoiceField label="Stage" value={scene.backdrop} options={[["contours", "Contours"], ["map", "Map"], ["paper", "White paper"], ["picture", "Picture"]]} onChange={(backdrop) => set({ backdrop })} />
        {scene.backdrop === "picture" && <MainMedia scene={scene} />}
        <p className={note}>Fill it from Add and Media on the left.</p>
      </Section>
    );
  if (scene.type === "timeline")
    return (
      <Section title="Events">
        <TextField label="Headline" value={scene.headline ?? ""} onChange={(v) => set({ headline: opt(v) })} />
        {scene.events.map((e, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-[var(--line)] p-2.5">
            <div className="flex items-end gap-1">
              <TextField label={`Date ${i + 1}`} value={e.date} onChange={(date) => set({ events: at(scene.events, i, { date }) }, `d${i}`)} />
              <button type="button" className={iconButton} aria-label={`Move event ${i + 1} up`} disabled={i === 0} onClick={() => { const l = [...scene.events]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set({ events: l }, ""); }}><ArrowUp size={15} /></button>
              <button type="button" className={iconButton} aria-label={`Remove event ${i + 1}`} disabled={scene.events.length < 2} onClick={() => set({ events: without(scene.events, i) }, "")}><Trash2 size={15} /></button>
            </div>
            <TextField label="What happened" value={e.label} onChange={(label) => set({ events: at(scene.events, i, { label }) }, `l${i}`)} />
            <FileButton label={`Picture for event ${i + 1}`} accept="image/*" onFiles={(f) => void upload(f[0], (mediaUrl) => set({ events: at(scene.events, i, { mediaUrl }) }, ""))}><Upload size={14} /> {e.mediaUrl ? "Change picture" : "Add picture"}</FileButton>
          </div>
        ))}
        <button type="button" className={button} disabled={scene.events.length >= 12} onClick={() => set({ events: [...scene.events, { date: "Date", label: "What happened" }] }, "")}><Plus size={14} /> Add event</button>
      </Section>
    );
  return (
    <>
      <Section title="Head to head">
        <VersusPicker scene={scene} />
        {scene.layout === "bars" && !comparable(scene.left.value, scene.right.value) && <p className={warn}>To draw these to scale, give both sides a number of the same thing, like 40 ships and 12 ships.</p>}
        <TextField label="Headline" value={scene.headline ?? ""} onChange={(v) => set({ headline: opt(v) })} />
        {scene.layout === "accounts" && <TextField label="What we can say for sure" rows={2} value={scene.verdict} placeholder="Both say the soldiers fired. Only one says who shouted first." onChange={(verdict) => set({ verdict })} />}
        {scene.layout !== "myth" && scene.layout !== "reveal" && scene.layout !== "accounts" && <ChoiceField label="Winner" value={scene.winner} options={[["none", "No winner"], ["left", "Left"], ["right", "Right"]]} onChange={(winner) => set({ winner })} />}
      </Section>
      {scene.layout === "tape" && (
        <Section title="Rows">
          {scene.rows.map((row, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-[var(--line)] p-2.5">
              <div className="flex items-end gap-1">
                <TextField label={`Compare ${i + 1}`} value={row.label} placeholder="Population" onChange={(label) => set({ rows: at(scene.rows, i, { label }) }, `rl${i}`)} />
                <button type="button" className={iconButton} aria-label={`Remove row ${i + 1}`} onClick={() => set({ rows: without(scene.rows, i) }, "")}><Trash2 size={15} /></button>
              </div>
              <div className="flex gap-2">
                <TextField label="Left" value={row.left} onChange={(left) => set({ rows: at(scene.rows, i, { left }) }, `ra${i}`)} />
                <TextField label="Right" value={row.right} onChange={(right) => set({ rows: at(scene.rows, i, { right }) }, `rb${i}`)} />
              </div>
            </div>
          ))}
          <button type="button" className={button} disabled={scene.rows.length >= 5} onClick={() => set({ rows: [...scene.rows, { label: "Population", left: "", right: "" }] }, "")}><Plus size={14} /> Add a row</button>
        </Section>
      )}
      {(["left", "right"] as const).map((k) => (
        <Section key={k} title={sideNames[scene.layout]?.[k === "left" ? 0 : 1] ?? (k === "left" ? "Left side" : "Right side")}>
          <TextField label={scene.layout === "myth" ? "Words" : "Name"} rows={scene.layout === "myth" ? 2 : undefined} value={scene[k].label} onChange={(label) => set({ [k]: { ...scene[k], label } }, k + "l")} />
          <TextField label={scene.layout === "myth" ? "Stamp" : scene.layout === "reveal" ? "Year" : scene.layout === "accounts" ? "Who they were, and when" : "Number"} value={scene[k].value ?? ""} placeholder={scene.layout === "myth" ? (k === "left" ? "Myth" : "Fact") : undefined} onChange={(v) => set({ [k]: { ...scene[k], value: opt(v) } }, k + "v")} />
          <TextField label={scene.layout === "accounts" ? "Their words" : "Note"} rows={scene.layout === "accounts" ? 3 : undefined} value={scene[k].note ?? ""} onChange={(v) => set({ [k]: { ...scene[k], note: opt(v) } }, k + "n")} />
          <FileButton label={`Picture for the ${k} side`} accept="image/*,video/*" onFiles={(f) => void upload(f[0], (mediaUrl, mediaType) => set({ [k]: { ...scene[k], mediaUrl, mediaType } }, ""))}><Upload size={14} /> {scene[k].mediaUrl ? "Change picture" : "Add picture"}</FileButton>
        </Section>
      ))}
    </>
  );
}

function CreditsForm({ scene }: { scene: SceneOf<"credits"> }) {
  const { sb, setScene: set } = useStudio();
  const own = creditsOf(sb), fresh = own.filter((s) => !scene.sources.includes(s));
  const people = (list: typeof scene.people, key = "") => {
    keepMakers(list);
    set({ people: list }, key);
  };
  return (
    <>
      <Section title="Made by">
        <TextField label="Heading" value={scene.headline} onChange={(headline) => set({ headline })} />
        {scene.people.map((p, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-[var(--line)] p-2.5">
            <div className="flex items-end gap-1">
              <TextField label="What they did" value={p.role} placeholder="Researched, written and told by" onChange={(role) => people(at(scene.people, i, { role }), `r${i}`)} />
              <button type="button" className={iconButton} aria-label={`Remove person ${i + 1}`} disabled={scene.people.length < 2} onClick={() => people(without(scene.people, i))}><Trash2 size={15} /></button>
            </div>
            <TextField label="Name" value={p.name} placeholder="Your name" onChange={(name) => people(at(scene.people, i, { name }), `n${i}`)} />
          </div>
        ))}
        <button type="button" className={button} disabled={scene.people.length >= 6} onClick={() => people([...scene.people, { role: "With thanks to", name: "" }])}><Plus size={14} /> Add a person</button>
        <p className={note}>Say only what is true: researched, written, narrated, edited. Your names are remembered for next time.</p>
      </Section>
      <Section title="Sources">
        {fresh.length > 0 && <button type="button" className={primary + " w-full"} onClick={() => set({ sources: [...scene.sources, ...fresh].slice(0, 24) }, "")}><Plus size={14} /> Add {fresh.length} from this episode</button>}
        <TextField label="Heading for the list" value={scene.sourcesTitle} onChange={(sourcesTitle) => set({ sourcesTitle })} />
        <ListField key={"s" + scene.id + scene.sources.length} label="One per line" separator={"\n"} placeholder="Book, archive or website" value={scene.sources} onChange={(list) => { set({ sources: list.slice(0, 24) }); return list; }} />
      </Section>
    </>
  );
}

function VoiceForm({ scene }: { scene: Scene }) {
  const { setScene: set, sb, peek, player } = useStudio();
  const [filming, setFilming] = useState(false);
  const save = useSceneVoice();
  const needs = readingTime(scene.narrationText);
  const rushed = !scene.voiceUrl && scene.narrationText.trim() && needs > scene.durationInSeconds + 0.5;
  return (
    <Section title="Narration">
      <TextField label="What the narrator says" rows={4} value={scene.narrationText} onChange={(narrationText) => set({ narrationText })} />
      <div className="flex flex-wrap gap-2">
        {filming && <Selfie scene={scene} onClose={() => setFilming(false)} />}
        <SceneRecorder key={scene.id} />
        <ReadIt scene={scene} />
        <button type="button" className={button} onClick={() => { player.current?.pause(); setFilming(true); }}><Camera size={14} /> Film yourself</button>
        <FileButton label="Upload voice for this scene" accept="audio/*" onFiles={(f) => void save(scene.id, f[0], f[0].name)}><Upload size={14} /> Upload</FileButton>
        {scene.voiceUrl && <button type="button" className={button} onClick={() => set({ voiceUrl: undefined, voiceSeconds: undefined, speech: undefined, voiceBy: undefined })}><Trash2 size={14} /> Remove</button>}
      </div>
      {isMissing(scene.voiceUrl) && <p className={warn}>This recording is not in this browser. Record it again.</p>}
      {playable(scene.voiceUrl) && <audio controls src={playable(scene.voiceUrl)} className="h-9 w-full" />}
      <ReadNotes scene={scene} />
      {rushed && (
        <p className={warn}>
          Reading this takes about {needs} s.{" "}
          <button type="button" className="min-h-10 cursor-pointer lg:min-h-0 font-bold underline" onClick={() => set({ durationInSeconds: needs })}>Make the scene fit</button>
        </p>
      )}
      <div className="flex gap-2">
        <NumberField label="Length (seconds)" min={1} max={120} step={0.5} value={scene.durationInSeconds} onChange={(durationInSeconds) => set({ durationInSeconds })} />
        {sb.scenes[0].id !== scene.id && (
          <SelectField label="Arrives with" value={scene.transition ?? ("default" as string)} options={[["default", `Default (${transitionNames[sb.meta.transition].toLowerCase()})`], ...transitions.map((t) => [t, transitionNames[t]] as const)]} onChange={(v) => { set({ transition: v === "default" ? undefined : v }); peek(-0.5, 1.6); }} />
        )}
      </div>
      <CheckField label="Only in the class version" checked={scene.audience === "class"} onChange={(on) => set({ audience: on ? "class" : "all" })} />
    </Section>
  );
}

export function SceneInspector() {
  const { scene } = useStudio();
  return (
    <>
      {scene.type === "map" ? <MapForm scene={scene} /> : scene.type === "battle" ? <BattleForm scene={scene} /> : scene.type === "framedClip" ? <ClipForm scene={scene} /> : scene.type === "dive" ? <DiveForm scene={scene} /> : scene.type === "photos" ? <PhotosForm scene={scene} /> : scene.type === "question" ? <QuestionForm scene={scene} /> : scene.type === "document" ? <DocumentForm scene={scene} /> : scene.type === "dataCallout" ? <CalloutForm scene={scene} /> : scene.type === "credits" ? <CreditsForm scene={scene} /> : scene.type === "econ" ? <EconSceneForm scene={scene} /> : scene.type === "play" ? <PlayForm scene={scene} /> : scene.type === "tabletop" ? <TableForm scene={scene} /> : <StoryForm scene={scene} />}
      <VoiceForm scene={scene} />
      {scene.narrationText.trim() && <Section title="Cut it by the words" open={false}><Words key={scene.id} scene={scene} /></Section>}
      <TimingForm key={scene.id} scene={scene} />
      <CameraForm scene={scene} />
      <ScoreForm scene={scene} />
      <Atmosphere scene={scene} />
    </>
  );
}

function PopIt({ l }: { l: LayerOf<"image"> }) {
  const { setLayer: set, pop } = useStudio();
  return (
    <Section title="Pop it">
      <button type="button" className={lime + " w-full"} onClick={pop}><Sparkles size={15} /> {l.halo === "none" ? "Pop it" : "Another colour"}</button>
      {l.halo === "none" ? <p className={note}>Adds a printed circle, a dash of colour and a springy entrance. Best on a cut-out.</p> : (
        <>
          <div role="group" aria-label="Circle colour" className="flex flex-wrap gap-2">
            {halos.map((h) => (
              <button key={h} type="button" aria-label={h === "none" ? "No circle" : `${h[0].toUpperCase()}${h.slice(1)} circle`} aria-pressed={l.halo === h} onClick={() => set(h === "none" ? { halo: h, sparks: false } : { halo: h })}
                className={`flex size-10 cursor-pointer items-center justify-center rounded-full border-2 text-lg lg:size-8 ${l.halo === h ? "border-[var(--strong)]" : "border-[var(--line)]"}`} style={{ backgroundColor: h === "none" ? "#FFFFFF" : haloColors[h] }}>
                {h === "none" && "×"}
              </button>
            ))}
          </div>
          <CheckField label="Dashes beside it" checked={l.sparks} onChange={(sparks) => set({ sparks })} />
        </>
      )}
    </Section>
  );
}

function CutOut({ l }: { l: LayerOf<"image"> }) {
  const { setLayer: set, say, setSnipping, player } = useStudio();
  const [tolerance, setTolerance] = useState(28);
  const [busy, setBusy] = useState(false);
  const from = l.originalUrl ?? l.mediaUrl;
  async function run(outline: boolean) {
    setBusy(true);
    try {
      const blob = itemOf(from)?.blob ?? (await (await fetch(playable(from))).blob());
      const out = await cutOut(blob, tolerance, outline);
      if (out.cleared < 0.02) return say("No plain background was found. Raise the strength, or crop closer to the subject first.");
      const m = await addMedia(out.blob, `${(l.mediaName ?? "Picture").replace(/\.\w+$/, "")} cut-out.png`, { credit: creditOf(from) });
      set({ mediaUrl: refOf(m), originalUrl: from, aspect: out.aspect, style: "plain", cropX: 0.5, cropY: 0.5, cropZoom: 1 }, "");
    } catch {
      say("This picture could not be cut out. Save it to your computer and upload it first.", true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section title="Cut out">
      <button type="button" className={primary + " w-full"} disabled={!playable(from)} onClick={() => { player.current?.pause(); setSnipping({ url: from, name: l.mediaName ?? "Picture", credit: creditOf(from), layer: l.id }); }}><SquareScissors size={15} /> Cut someone out</button>
      <p className={note}>Draw round a person or a thing. For a picture on a plain background, let the page do it:</p>
      <SliderField label="Strength" min={6} max={90} step={2} value={tolerance} onChange={setTolerance} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={busy || !playable(from)} onClick={() => void run(true)}><Scissors size={14} /> {busy ? "Cutting…" : "Sticker edge"}</button>
        <button type="button" className={button} disabled={busy || !playable(from)} onClick={() => void run(false)}><Scissors size={14} /> No edge</button>
        {l.originalUrl && <button type="button" className={button} onClick={() => set({ mediaUrl: l.originalUrl, originalUrl: undefined, aspect: itemOf(l.originalUrl)?.aspect ?? l.aspect }, "")}>Undo cut-out</button>}
      </div>
    </Section>
  );
}

export function LayerInspector({ layer: l }: { layer: Layer }) {
  const { setLayer: set, scene, update, duplicate, remove, peek } = useStudio();
  const i = scene.layers.indexOf(l);
  const max = scene.durationInSeconds;
  return (
    <>
      <div className="flex items-center gap-1 pb-3">
        <button type="button" className={iconButton} aria-label="Bring forward" title="Bring forward" disabled={i === scene.layers.length - 1} onClick={() => update((x) => moveLayer(x, scene.id, l.id, 1))}><ArrowUp size={16} /></button>
        <button type="button" className={iconButton} aria-label="Send back" title="Send back" disabled={i === 0} onClick={() => update((x) => moveLayer(x, scene.id, l.id, -1))}><ArrowDown size={16} /></button>
        <button type="button" className={iconButton} aria-label="Centre it" title="Centre it" onClick={() => set({ x: 0.5, y: 0.5 }, "")}><Crosshair size={16} /></button>
        <button type="button" className={iconButton} aria-label="Duplicate layer" title="Duplicate" onClick={duplicate}><Copy size={16} /></button>
        <button type="button" className={iconButton} aria-label="Delete layer" title="Delete" onClick={remove}><Trash2 size={16} /></button>
      </div>
      {l.kind === "text" && (
        <Section title="Text">
          <TextField label="Words" rows={2} value={l.text} onChange={(text) => set({ text })} />
          <SelectField label="Font" value={l.font} options={[["display", "Headline (the episode's)"], ["text", "Plain"], ["hand", "Handwritten"], ...fontPairIds.map((id) => [id, fontPairs[id].name + ("era" in fontPairs[id] ? `, ${(fontPairs[id] as { era: string }).era}` : "")] as const)]} onChange={(font) => set({ font })} />
          <ChoiceField label="Style" value={l.fill} options={[["none", "None"], ["label", "Label"], ["highlight", "Highlighter"], ["tape", "Tape"], ["outline", "Outline"]]} onChange={(fill) => set({ fill })} />
          <SliderField label="Size" min={0.02} max={0.4} step={0.005} value={l.size} onChange={(size) => set({ size })} />
          <div className="flex gap-2">
            <ColorField label="Text colour" value={l.color} fallback="#FFFFFF" onChange={(color) => set({ color })} />
            {l.fill !== "none" && <ColorField label="Behind" value={l.fillColor} onChange={(fillColor) => set({ fillColor })} />}
          </div>
          <ChoiceField label="Align" value={l.align} options={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(align) => set({ align })} />
        </Section>
      )}
      {l.kind === "image" && (
        <>
          <Section title="Picture">
            <Missing url={l.mediaUrl} name={l.mediaName} />
            <ChoiceField label="Frame" value={l.style} options={[["plain", "None"], ["print", "Taped print"], ["polaroid", "Polaroid"], ["torn", "Torn paper"], ["frame", "Hung or pinned up"], ["circle", "Circle"]]} onChange={(style) => set({ style, ...(style === "circle" ? { aspect: 1 } : {}) })} />
            <SelectField label="Colour" value={l.look} options={lookOptions} onChange={(look) => set({ look })} />
            <div className="flex gap-4">
              <CheckField label="Flip" checked={l.flip} onChange={(flip) => set({ flip })} />
              <CheckField label="Shadow" checked={l.shadow} onChange={(shadow) => set({ shadow })} />
              {l.mediaType === "video" && <CheckField label="Mute" checked={l.muted} onChange={(muted) => set({ muted })} />}
            </div>
            {l.mediaType === "video" && <Trim key={l.mediaUrl} url={l.mediaUrl} start={l.startFromSeconds} uses={max} onChange={(startFromSeconds) => set({ startFromSeconds })} />}
          </Section>
          <PopIt l={l} />
          {l.mediaType !== "video" && <CutOut key={l.id} l={l} />}
          <Section title="Crop" open={false}>
            <SliderField label="Shape" min={0.4} max={2.5} step={0.05} value={Math.min(2.5, Math.max(0.4, l.aspect))} show={(v) => (v > 1.05 ? "wide" : v < 0.95 ? "tall" : "square")} onChange={(aspect) => set({ aspect })} />
            <Crop value={l} onChange={set} />
          </Section>
        </>
      )}
      {l.kind === "mark" && (
        <Section title="Mark">
          <div className="flex gap-2">
            <ColorField label="Colour" value={l.color} fallback="#FF5A4E" onChange={(color) => set({ color })} />
            <NumberField label="Thickness" min={1} max={40} value={l.thickness} onChange={(thickness) => set({ thickness })} />
          </div>
          <SliderField label="Shape" min={0.4} max={12} step={0.1} value={l.aspect} show={(v) => (v > 1.1 ? "wide" : v < 0.9 ? "tall" : "even")} onChange={(aspect) => set({ aspect })} />
        </Section>
      )}
      {l.kind === "icon" && (
        <Section title="Icon">
          <CheckField label="On a badge" checked={l.badge} onChange={(badge) => set({ badge })} />
          <ColorField label="Colour" value={l.color} onChange={(color) => set({ color })} />
        </Section>
      )}
      {l.kind === "host" && <YouLayer l={l} set={set} />}
      <Section title="Animation">
        <ChoiceField label="Comes in" value={l.enter} options={[...(l.kind === "mark" ? [["draw", "Draw it"] as const] : []), ...(l.kind === "text" ? [["type", "Type it"], ["letters", "Letter by letter"]] as const : []), ...list(enterNames)]} onChange={(enter) => { set({ enter }); peek(l.start - 0.15, l.start + 1.5); }} />
        <ChoiceField label="Then it" value={l.motion} options={list(motionNames)} onChange={(motion) => { set({ motion }); if (motion !== "none") peek(l.start + 0.6, Math.min(max - 0.05, l.start + 3)); }} />
        <ChoiceField label="Goes out" value={l.exit} options={list(exitNames)} onChange={(exit) => { set({ exit }); if (exit !== "none") peek((l.end ?? max) - 1.3, (l.end ?? max) - 0.04); }} />
        <div className="flex gap-2">
          <NumberField label="Appears at (seconds)" min={0} max={max} step={0.1} value={l.start} onChange={(start) => set({ start })} />
          <NumberField label="Until" min={0.2} max={max} step={0.1} value={l.end ?? max} onChange={(end) => set({ end: end >= max ? undefined : end })} />
        </div>
        <CheckField label="Glide to a second position" checked={!!l.moveTo} onChange={(on) => set({ moveTo: on ? { x: Math.min(1, l.x + 0.2), y: l.y, scale: 1, rotation: l.rotation } : undefined })} />
        {l.moveTo && (
          <>
            <p className={note}>Drag the dashed box on the video to where it should end.</p>
            <SliderField label="Size at the end" min={0.3} max={3} step={0.05} value={l.moveTo.scale} show={percent} onChange={(scale) => set({ moveTo: { ...l.moveTo!, scale } })} />
          </>
        )}
      </Section>
      <Section title="Position" open={false}>
        <div className="flex gap-2">
          <NumberField label="Width %" min={1} max={300} value={l.w * 100} onChange={(v) => set({ w: v / 100 })} />
          <NumberField label="Turn °" min={-360} max={360} value={l.rotation} onChange={(rotation) => set({ rotation })} />
        </div>
        <SliderField label="See-through" min={0} max={1} step={0.05} value={l.opacity} show={percent} onChange={(opacity) => set({ opacity })} />
      </Section>
    </>
  );
}
