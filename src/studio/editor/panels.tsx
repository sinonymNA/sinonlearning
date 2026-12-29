// The panels on the left: add things, write the script, find pictures, and set
// the look and sound of the whole episode.
import { isScreenplay } from "../play/script";
import { reviewPrompt } from "../play/prompt";
import { useEffect, useRef, useState } from "react";
import { ClipboardCopy, Clock, Film, Images, Mic, Music, Palette, Pause, Play, Search, Sparkles, Trash2, Upload } from "lucide-react";
import { iconNames, marks, newLayer, readStoryboard, transitions, withAspect, aspects, type Scene, type SceneType, type Storyboard } from "../schema";
import { fontPairIds, fontPairs, themes, type Theme, type ThemeId } from "../themes";
import { icons } from "../icons";
import { addMedia, isMissing, itemOf, playable, refOf, removeMedia, useLibrary } from "../media";
import { fetchPicture, searchCommons, whereIs, type FreePicture } from "../commons";
import { searchMuseums } from "../museum";
import { pack, packGroups, packUrl } from "../pack";
import { notesFor } from "../notes";
import { tidyBoard } from "../tidy";
import { hasMusic } from "../music";
import { keepMusic, myMusic } from "./MyMusic";
import { trackIds, tracks, type TrackId } from "../tracks";
import { layoutPrompt, partnerPrompt, picturesFor, planFor, type Subject } from "../prompt";
import { linkIn, linksOf, picturesIn } from "../links";
import { searchIn } from "../search";
import { loadLands, loadPlaces, loadWorld } from "../geo";
import { readAnswer } from "../mend";
import { withLook, withOwnLook } from "../actions";
import { lookFrom, themeOf } from "../look";
import { pixelsOf } from "./pixels";
import { readingTime, scriptToScenes } from "../script";
import { strokes } from "../scenes/Layers";
import { button, CheckField, ChoiceField, ColorField, FileButton, iconButton, note, primary, Section, SelectField, SliderField, NumberField, TextField, tile, warn } from "./fields";
import { countryList, transitionNames } from "./forms";
import { kinds, titleOf } from "./Timeline";
import { EconLibrary } from "./econ/Library";
import { CaptionsSection, MixSection, SoundsSection } from "./Along";
import { YourPieces } from "./Pieces";
import { NarratorButton } from "./Narrator";
import { Teleprompter } from "./Recorder";
import { useStudio } from "./store";
import { AddYou, YouInFilm } from "./You";

export const markNames = { circle: "Circle", underline: "Underline", arrow: "Arrow", curve: "Curved arrow", highlight: "Highlight", cross: "Cross", box: "Box", scribble: "Scribble" };
export const markShape = { circle: 1.5, underline: 5, arrow: 2.6, curve: 1.3, highlight: 6, cross: 1, box: 1.5, scribble: 2.4 };
const stickers = [["rice-bale", "Rice bale", 1.625], ["gold-koban", "Gold coin", 0.64], ["rice-ticket", "Rice ticket", 0.655], ["kura-warehouse", "Warehouse", 1.19], ["trading-ship", "Trading ship", 1.1875]] as const;

// Ready-made cut-outs. One tap puts one on the scene.
function Pack() {
  const { placeMedia: place } = useStudio();
  const [group, setGroup] = useState<(typeof packGroups)[number]>("People");
  return (
    <Section title="Cut-outs">
      <ChoiceField label="Real pictures from the Smithsonian, free to use" value={group} options={packGroups.map((g) => [g, g] as const)} onChange={setGroup} />
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-3">
        {pack.filter((c) => c.group === group).map((c) => {
          const m = { url: packUrl(c), type: "image" as const, name: c.name, aspect: c.aspect };
          return (
            <button key={c.id} type="button" aria-label={`Add ${c.name}`} title={c.name} draggable className={tile + " flex h-24 flex-col items-center justify-end gap-1 !bg-[var(--sunk-2)] p-1.5"} onClick={() => place(m, "layer")}
              onDragStart={(e) => e.dataTransfer.setData("application/x-studio", JSON.stringify(m))}>
              {/* eslint-disable-next-line @next/next/no-img-element -- small local pictures */}
              <img src={`/studio/pack/t/${c.id}.webp`} alt="" loading="lazy" draggable={false} className="min-h-0 max-w-full flex-1 object-contain" />
              <span className="w-full truncate text-center text-[11px] font-semibold text-[var(--ink-2)]">{c.name}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

export function AddPanel() {
  const { scene, addScene, addLayer, placeMedia: place, addFiles } = useStudio();
  return (
    <>
      {scene.type === "econ" ? <EconLibrary /> : <YourPieces />}
      <Section title="Scene">
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-2">
          {(Object.keys(kinds) as SceneType[]).map((k) => {
            const { icon: Icon, name, about } = kinds[k];
            return (
              <button key={k} type="button" aria-label={`Add ${name} scene`} className={tile + " p-2.5"} onClick={() => addScene(k)}>
                <Icon size={20} className="text-[var(--act-ink)]" />
                <span className="mt-1.5 block text-[13px] font-bold text-[var(--ink)]">{name}</span>
                <span className="block text-[11px] leading-snug text-[var(--ink-2)]">{about}</span>
              </button>
            );
          })}
        </div>
      </Section>
      <Pack />
      <Section title="On this scene">
        <FileButton label="Add a picture or clip on top" accept="image/*,video/*" multiple className={primary + " w-full"} onFiles={(f) => void addFiles(f, { x: 0.5, y: 0.45 })}><Upload size={15} /> Picture or clip</FileButton>
        <div className="grid grid-cols-3 gap-2">
          {([
            ["Headline", "BIG", { text: "Big words", font: "display", size: 0.11, w: 0.6 }, '"Studio Dela"'],
            ["Label", "Label", { text: "A label", font: "text", size: 0.045, w: 0.3, fill: "label", enter: "left" }, '"Studio Hanken"'],
            ["Handwritten", "note", { text: "look at this!", font: "hand", size: 0.075, w: 0.35, rotation: -5, enter: "type" }, '"Studio Hand"'],
          ] as const).map(([name, shown, more, face]) => (
            <button key={name} type="button" aria-label={`Add ${name.toLowerCase()} text`} className={tile + " flex flex-col items-center gap-1 px-1 py-2"} onClick={() => addLayer(newLayer("text", { x: 0.5, y: 0.45, ...more }))}>
              <span style={{ fontFamily: face }} className="flex h-7 items-center text-lg text-[var(--ink)]">{shown}</span>
              <span className="text-[11px] font-semibold text-[var(--ink-2)]">{name}</span>
            </button>
          ))}
        </div>
      </Section>
      <AddYou />
      <Section title="Hand-drawn marks">
        <div className="grid grid-cols-4 gap-2">
          {marks.map((m) => (
            <button key={m} type="button" aria-label={`Add ${markNames[m].toLowerCase()}`} title={markNames[m]} className={tile + " flex h-14 items-center justify-center"}
              onClick={() => addLayer(newLayer("mark", { shape: m, aspect: markShape[m], enter: "draw", x: 0.5, y: 0.45, w: 0.2 }))}>
              <svg width={42} height={30} viewBox="-4 -4 50 38">
                {strokes(m, 42, m === "underline" ? 14 : 30).map((d, i) => <path key={i} d={d} fill="none" stroke="#E5383B" strokeOpacity={m === "highlight" ? 0.45 : 1} strokeWidth={m === "highlight" ? 14 : 3} strokeLinecap="round" strokeLinejoin="round" />)}
              </svg>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Icons">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1 lg:grid-cols-7">
          {iconNames.map((n) => {
            const Icon = icons[n];
            return <button key={n} type="button" aria-label={`Add ${n} icon`} title={n} className={iconButton} onClick={() => addLayer(newLayer("icon", { icon: n, x: 0.5, y: 0.45, w: 0.09 }))}><Icon size={18} /></button>;
          })}
        </div>
      </Section>
      <Section title="Stickers">
        <div className="grid grid-cols-3 gap-2">
          {stickers.map(([file, name, aspect]) => (
            // eslint-disable-next-line @next/next/no-img-element -- small local drawings
            <button key={file} type="button" aria-label={`Add ${name}`} className={tile + " flex h-20 items-center justify-center p-2"} onClick={() => place({ url: `/studio/stickers/${file}.svg`, type: "image", name, aspect }, "layer")}><img src={`/studio/stickers/${file}.svg`} alt="" className="max-h-full max-w-full" /></button>
          ))}
        </div>
      </Section>
    </>
  );
}

// A chatbot can look at the film as well: every shot in one picture, and the
// story as the plain lines it was made from. Its answer goes in the box above.
function Better() {
  const { sb, say } = useStudio(), [busy, setBusy] = useState("");
  const picture = async () => {
    setBusy("Drawing every shot…");
    try { const { shotSheet, download } = await import("../exportVideo"); download(await shotSheet(sb, (i, n) => setBusy(`Drawing shot ${i} of ${n}…`)), "every-shot.jpg"); } catch (e) { say((e as Error).message, true); }
    setBusy("");
  };
  return (
    <Section title="Make this story better">
      <p className={note}>Save the picture of every shot, give it to a chatbot together with the words, and paste its answer above.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={!!busy} onClick={() => void picture()}>{busy || "1. Save the picture of every shot"}</button>
        <Copy label="2. Copy what to ask" text={reviewPrompt(sb)} />
      </div>
    </Section>
  );
}

// Turns pasted text into an episode. A chatbot's answer arrives as a
// storyboard, which this recognises too. The world comes along, so that places
// can be found, ships can sail round the land and empires get their borders.
export async function readScript(text: string): Promise<{ board?: Storyboard; title: string; scenes: Storyboard["scenes"]; error?: string; word?: string }> {
  if (isScreenplay(text) || /[“”"]\s*scenes\s*[“”"]\s*:/.test(text) || /^\s*(```|\{)/.test(text)) {
    const [map, lands] = await Promise.all([loadWorld("50m").catch(() => null), loadLands().catch(() => undefined), loadPlaces().catch(() => undefined)]), world = { countries: countryList(), land: map?.land, lands };
    let res = readAnswer(text, world);
    // Islands, passes and battlefields that are on no list of cities.
    if (res.ok && res.lost.length) {
      const signal = AbortSignal.timeout(6000), places = await whereIs(res.lost, signal).catch(() => ({}));
      if (Object.keys(places).length) res = readAnswer(text, { ...world, places });
    }
    if (!res.ok) return { title: "", scenes: [], error: res.error };
    const { lost, missed = [] } = res;
    const { storyboard: board, mended } = res, links = linksOf(board), looks = links.filter((l) => searchIn(l)).length;
    const word = [links.length > 0 && `${looks ? "Looking for" : "Fetching"} ${links.length} picture${links.length > 1 ? "s" : ""}…`, mended && `${mended} small mistake${mended > 1 ? "s" : ""} in the chatbot's file ${mended > 1 ? "were" : "was"} put right.`, missed.length > 0 && `Movy could not act out ${missed.length > 1 ? `${missed.length} lines` : "a line"}: “${missed.slice(0, 2).join("”, “")}”${missed.length > 2 ? " and more" : ""}. Click that scene to say it another way.`, lost.length > 0 && `Movy does not know where ${lost.slice(0, 4).join(", ")}${lost.length > 4 ? ` and ${lost.length - 4} more` : ""} ${lost.length > 1 ? "are, so they are" : "is, so it is"} not on the map. Open that scene to put ${lost.length > 1 ? "them" : "it"} there.`].filter(Boolean).join(" ");
    return { board, title: board.meta.title, scenes: board.scenes, word: word || undefined };
  }
  const { title, scenes } = scriptToScenes(text, countryList());
  return scenes.length ? { title, scenes } : { title: "", scenes: [], error: "Write or paste a few sentences first." };
}

export function Copy({ label, text, className = button }: { label: string; text: string; className?: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(text), () => setManual(true))}><ClipboardCopy size={14} /> {copied === text ? "Copied" : label}</button>
      {manual && <textarea readOnly rows={5} aria-label="Prompt" className="w-full rounded-lg border border-[var(--line)] p-2 text-xs" value={text} onFocus={(e) => e.target.select()} />}
    </>
  );
}
// The way from what somebody knows to an episode, with a chatbot for the legwork.
const way = ["You say what you already know", "It writes a reading that fills your gaps", "You tell the story out loud, like in class", "It asks what you want, and you send picture links", "You get your script as a file to paste here"];
export function PartnerPrompt({ subject: start = "history" }: { subject?: Subject }) {
  const [topic, setTopic] = useState("");
  const [minutes, setMinutes] = useState(4);
  const [subject, setSubject] = useState<Subject>(start), plan = planFor(minutes), money = subject === "money";
  return (
    <div className="space-y-2.5">
      <ol className="space-y-1">
        {way.map((w, i) => (
          <li key={w} className="flex items-start gap-2 text-[13px] leading-snug"><span aria-hidden className="mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--sunk-2)] text-[11px] font-bold">{i + 1}</span>{w}</li>
        ))}
      </ol>
      <ChoiceField label="What kind of video" value={subject} options={[["history", "History"], ["money", "Economics and money"]]} onChange={setSubject} />
      <TextField label="Topic" value={topic} placeholder={money ? "Why eggs got so expensive" : "Why the Mongols loved paper money"} onChange={setTopic} />
      <NumberField label="Length of the video, in minutes" value={minutes} min={0.5} max={20} step={0.5} onChange={setMinutes} />
      <Copy label="Copy the chatbot prompt" text={partnerPrompt(topic, minutes, subject)} />
      <p className={note}>Paste it into any chatbot. For {plan.length} you tell about {plan.words.toLocaleString("en-US")} words of story and pick about {picturesFor(minutes)} pictures. The words stay yours: it only tidies them.</p>
    </div>
  );
}

// The worlds come first: they change how the whole video is staged.
const money: ThemeId[] = ["everyday", "wallstreet", "papermoney", "miniature", "forensics", "economicatlas", "whiteboard", "retrocapitalism", "glasssteel", "consumer"];
const looks: ThemeId[] = ["journal", "museum", "casefile", "warroom", "newsreel", "comic", "atlas", "daylight", "midnight", "classic"];
export function LookPicker({ value, onPick, row, econ }: { value?: ThemeId; onPick: (id: ThemeId) => void; row?: boolean; econ?: boolean }) {
  const list = econ ? [...money, ...looks] : [...looks, ...money];
  return (
    <div role="group" aria-label="Look" className={row ? "-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-2" : "grid grid-cols-2 gap-2"}>
      {list.map((id) => {
        const t: Theme = themes[id], f = fontPairs[(t.fonts ?? "chunky") as keyof typeof fontPairs];
        return (
          <button key={id} type="button" aria-pressed={value === id} aria-label={`${t.name} look`} title={row ? t.about : undefined} onClick={() => onPick(id)}
            className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border-[2.5px] bg-[var(--paper)] text-left text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--act)] ${row ? "w-36 shrink-0" : t.world ? "col-span-2" : ""} ${value === id ? "border-[var(--act)]" : "border-[var(--line)] hover:border-[var(--act)]"}`}>
            <span className="flex h-16 w-full shrink-0 items-center justify-center bg-cover bg-center px-2" style={{ backgroundColor: t.bg, backgroundImage: t.world ? `url(/studio/worlds/${t.world}-wide.webp)` : undefined }}>
              <span className="px-2 py-0.5 leading-tight" style={{ fontFamily: f.display, fontWeight: f.weight, fontSize: 21 * f.scale, color: t.onAccent, backgroundColor: t.accent }}>{t.econ ? "$15" : "1776"}</span>
            </span>
            <span className="block px-2.5 py-1.5">
              <span className="block truncate text-[13px] font-bold">{t.name}</span>
              {!row && t.about && <span className="block text-[11px] leading-snug text-[var(--ink-2)]">{t.about}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ScriptPanel() {
  const { sb, scene, setScene, select, addScenes, update, say } = useStudio();
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  async function make(replace: boolean) {
    const got = await readScript(text);
    if (got.error) return say(got.error, true);
    if (replace) {
      update((x) => (got.board ? { ...got.board, meta: { ...x.meta, title: got.board.meta.title } } : { ...x, scenes: got.scenes }));
      select(got.scenes[0].id, null, false);
      say(`Episode replaced. Undo brings the old one back. ${got.word ?? ""}`.trim());
    } else {
      addScenes(got.scenes);
      if (got.word) say(got.word);
    }
    setText("");
  }
  return (
    <>
      {reading && <Teleprompter onClose={() => setReading(false)} />}
      <Section title="Paste a script">
        <TextField label="Script" rows={6} value={text} placeholder={"One paragraph per scene, or a chatbot's whole answer. Places, numbers, dates and quotes become maps, charts, timelines and quote cards."} onChange={setText} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={!text.trim()} onClick={() => void make(false)}>Add as scenes</button>
          <button type="button" className={button} disabled={!text.trim()} onClick={() => void make(true)}>Replace episode</button>
        </div>
      </Section>
      <Section title="Work with a chatbot" open={false}>
        <PartnerPrompt />
        <Copy label="Copy: lay out my script" text={layoutPrompt(text || sb.scenes.map((s) => s.narrationText.trim()).filter(Boolean).join("\n\n"))} />
        <p className={note}>Already have a finished script? The second one asks only for scenes, with your words left exactly as they are. Paste either answer above.</p>
      </Section>
      {sb.scenes.some((s) => s.type === "play") && <Better />}
      <CaptionsSection />
      <Section title="Narration">
        <button type="button" className={button} disabled={!sb.scenes.some((s) => s.narrationText.trim())} onClick={() => setReading(true)}><Mic size={14} /> Record it all from a teleprompter</button>
        <NarratorButton wide />
        <ol className="space-y-2">
          {sb.scenes.map((s, i) => (
            <li key={s.id} className={`rounded-xl border p-2 ${s.id === scene.id ? "border-[var(--act)] bg-[var(--sunk)]" : "border-[var(--line)]"}`} onFocus={() => s.id !== scene.id && select(s.id)}>
              <TextField label={`${i + 1}. ${titleOf(s).slice(0, 34)}`} rows={2} value={s.narrationText} onChange={(narrationText) => setScene({ narrationText }, "narr", s.id)} />
              <p className="mt-1 text-[11px] text-[var(--ink-2)]">{s.voiceBy ? "Read by the narrator" : s.voiceUrl ? "Voice recorded" : s.narrationText.trim() ? `About ${readingTime(s.narrationText)} s to read` : "No narration"}, scene is {s.durationInSeconds} s</p>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}

export function MediaPanel() {
  const { placeMedia: place, addFiles, addLink, fetching, say, sb, hunt, setChecking, setTubing } = useStudio();
  const items = useLibrary();
  const [words, setWords] = useState(hunt?.words ?? "");
  const [found, setFound] = useState<FreePicture[] | null>(null);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (found?.length) results.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [found]);
  const [where, setWhere] = useState<"museums" | "commons">("museums");
  const [busy, setBusy] = useState<string>("");
  const search = useRef<AbortController | null>(null);
  useEffect(() => () => search.current?.abort(), []);
  async function go(from = where) {
    if (!words.trim()) return;
    const link = linkIn(words);
    if (link) return void addLink(link).then(() => setWords(""));
    search.current?.abort();
    const mine = (search.current = new AbortController());
    setBusy("search");
    try {
      const list = await (from === "museums" ? searchMuseums(words) : searchCommons(words, mine.signal));
      if (!mine.signal.aborted) setFound(list);
    } catch (e) {
      if (!mine.signal.aborted) say(`${from === "museums" ? "The museum pictures" : "Wikimedia Commons"} could not be reached. ${(e as Error).message}`, true);
    } finally {
      if (search.current === mine) setBusy("");
    }
  }
  const ready = useRef(go);
  useEffect(() => {
    ready.current = go;
  });
  // Sent here to find something in particular: the search is already running.
  useEffect(() => {
    if (!hunt?.words) return;
    const t = setTimeout(() => void ready.current(), 0);
    return () => clearTimeout(t);
  }, [hunt]);
  async function take(p: FreePicture) {
    setBusy(p.id);
    try {
      const { blob, name } = await fetchPicture(p);
      const m = await addMedia(blob, name, { credit: p.credit });
      place({ ...m, type: "image", url: refOf(m) });
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setBusy("");
    }
  }
  const seen = items.filter((m) => m.type !== "audio");
  const used = JSON.stringify(sb);
  return (
    <>
      {picturesIn(sb).length > 0 && <button type="button" className={primary + " mb-3 w-full"} onClick={() => setChecking(true)}><Images size={15} /> Check the film&apos;s pictures</button>}
      <Section title="Yours">
        <FileButton label="Upload pictures and clips" accept="image/*,video/*" multiple className={primary + " w-full"} onFiles={(f) => void addFiles(f)}><Upload size={15} /> Upload</FileButton>
        <button type="button" className={button + " w-full"} onClick={() => setTubing({})}><Film size={15} /> Clip from a YouTube link</button>
        <p className={note}>Or drop files anywhere, or paste a picture or the link to one, which is fetched from its own site. Several at once become a scene each. They stay in this browser.</p>
        <div className="grid grid-cols-2 gap-2">
          {seen.map((m) => (
            <div key={m.id} className="group relative">
              <button type="button" aria-label={`Use ${m.name}`} title={m.name} draggable className={tile + " block h-24 w-full overflow-hidden"}
                onDragStart={(e) => e.dataTransfer.setData("application/x-studio", JSON.stringify({ url: refOf(m), type: m.type, name: m.name, aspect: m.aspect, credit: m.credit, seconds: m.seconds }))}
                onClick={() => place({ ...m, type: m.type as "image" | "video", url: refOf(m) })}>
                {m.type === "video" ? <video src={playable(refOf(m))} muted preload="metadata" className="size-full object-cover" /> : (
                  // eslint-disable-next-line @next/next/no-img-element -- a local object URL
                  <img src={playable(refOf(m))} alt="" className="size-full object-contain" />
                )}
              </button>
              <button type="button" aria-label={`Delete ${m.name}`} className={iconButton + " absolute right-1 top-1 !size-9 lg:!size-7 !bg-[var(--paper)]/90 focus-visible:opacity-100 group-hover:opacity-100 lg:opacity-0"}
                onClick={() => (used.includes(m.id) ? say("This is used in the episode. Remove it there first.") : void removeMedia(m.id))}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Free pictures">
        <ChoiceField label="Look in" value={where} options={[["museums", "Museums"], ["commons", "Wikimedia"]]} onChange={(v) => { setWhere(v); setFound(null); if (words.trim()) void go(v); }} />
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void go(); }}>
          <TextField label={where === "museums" ? "Search the Smithsonian" : "Search Wikimedia Commons"} value={words} placeholder={where === "museums" ? "Andrew Jackson" : "Tokugawa Osaka print"} onChange={setWords} />
          <button type="submit" aria-label="Search" className={button + " !px-2.5 !py-2"} disabled={busy === "search" || fetching > 0}><Search size={15} /></button>
        </form>
        {fetching > 0 && <p role="status" className={note}>Fetching {fetching} picture{fetching > 1 ? "s" : ""}…</p>}
        <p className={note}>{where === "museums" ? "43,000 portraits, prints, coins, stamps and objects, all free to use. The search happens on this page; the pictures come from the Smithsonian." : "Only reusable pictures are shown. Your search words go to Wikimedia, and so do the picture searches in a chatbot's file and any place name Movy does not know."} The credit is filled in for you.</p>
        {found && !found.length && <p className={note}>Nothing free was found. Try fewer words, or the object&apos;s museum name.</p>}
        <div ref={results} className="grid scroll-mt-2 grid-cols-2 gap-2">
          {found?.map((p) => (
            <div key={p.id}>
              <button type="button" aria-label={`Use ${p.title}`} title={p.title} disabled={!!busy} className={tile + " block h-24 w-full overflow-hidden disabled:opacity-50"} onClick={() => void take(p)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- remote thumbnail */}
                <img src={p.thumb} alt={p.title} loading="lazy" className={"size-full text-[11px] " + (where === "museums" ? "object-contain" : "object-cover")} />
              </button>
              {where === "museums" && <span className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-tight">{p.title}</span>}
              <a href={p.page} target="_blank" rel="noreferrer" className="mt-0.5 block truncate text-[11px] text-[var(--act-ink)] underline">{p.licence}</a>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

// Colours taken from a picture: a poster, an old map, a painting.
function OwnLook() {
  const { sb, update, say } = useStudio();
  const own = sb.meta.own, used = [...new Set(JSON.stringify(sb.scenes).match(/media:[\w-]+/g) ?? [])].filter((u) => itemOf(u)?.type === "image" && playable(u)).slice(0, 8);
  async function from(url: string) {
    try {
      const look = lookFrom(await pixelsOf(url));
      if (!look) return say("This picture has no colours to take.", true);
      update((x) => withOwnLook(x, look));
      say("The whole video now wears this picture\u2019s colours.");
    } catch {
      say("This picture could not be read.", true);
    }
  }
  return (
    <div className={`space-y-2 rounded-xl border-2 p-2.5 ${own ? "border-[var(--act)]" : "border-[var(--line)]"}`}>
      <p className="text-[13px] font-bold">Make your own look</p>
      {own && <div className="flex h-8 overflow-hidden rounded-lg border border-[var(--line)]" aria-label="The colours of your look" role="img">{([own.bg, own.ocean, own.accent, own.highlight, own.land, own.card] as const).map((c, i) => <span key={i} className="flex-1" style={{ backgroundColor: c }} />)}</div>}
      <FileButton label="Take the colours of a picture" accept="image/*" onFiles={(f) => { const url = URL.createObjectURL(f[0]); void from(url).finally(() => URL.revokeObjectURL(url)); }}><Palette size={14} /> Take the colours of a picture</FileButton>
      {used.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pictures in this episode">
          {used.map((u) => (
            <button key={u} type="button" aria-label={`Colours of ${itemOf(u)?.name ?? "this picture"}`} onClick={() => void from(playable(u))} className="size-12 cursor-pointer overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--sunk)] hover:border-[var(--act)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
              <img src={playable(u)} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <p className={note}>A poster, an old map, a painting. Unreadable pairs of colours are pushed apart for you.</p>
    </div>
  );
}

export function StylePanel() {
  const { sb, setMeta, update } = useStudio();
  const { meta } = sb;
  return (
    <>
      <Section title="Look">
        <LookPicker econ={!!sb.econ} value={meta.own ? undefined : meta.theme} onPick={(id) => update((x) => withLook(x, id))} />
        <OwnLook />
        <ColorField label="Accent" value={meta.accent} fallback={themeOf({ ...meta, accent: undefined }).accent} onChange={(accent) => setMeta({ accent })} />
      </Section>
      <YouInFilm />
      <Section title="Fonts">
        <div className="grid grid-cols-2 gap-2">
          {fontPairIds.map((id) => {
            const f = fontPairs[id];
            return (
              <button key={id} type="button" aria-pressed={meta.fonts === id} aria-label={`${f.name} fonts`} onClick={() => setMeta({ fonts: id })} className={tile + ` px-3 py-2 ${meta.fonts === id ? "!border-[var(--act)] ring-2 ring-[var(--accent)]" : ""}`}>
                <span className={`block h-8 text-xl leading-8 text-[var(--ink)] ${"upper" in f ? "uppercase" : ""}`} style={{ fontFamily: f.display, fontWeight: f.weight, fontSize: 17 * f.scale }}>{f.name}</span>
                {"era" in f && <span className="block text-[11px] leading-tight text-[var(--ink-2)]">{f.era}</span>}
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Video">
        <ChoiceField label="Shape" value={meta.aspectRatio} options={(Object.keys(aspects) as (keyof typeof aspects)[]).map((a) => [a, { "16:9": "Wide 16:9", "9:16": "Tall 9:16", "1:1": "Square 1:1" }[a]] as const)} onChange={(a) => update((x) => withAspect(x, a))} />
        {(meta.fps !== 30 || sb.scenes.every((x) => x.type === "econ" || x.type === "credits")) && <>
          <SelectField label="Frames a second" value={String(meta.fps)} options={[...new Set([24, 25, 30, 60, meta.fps])].sort((x, y) => x - y).map((n) => [String(n), n === 30 ? "30, as most videos" : n === 24 ? "24, like cinema" : n === 60 ? "60, smoother and twice the wait" : String(n)] as const)} onChange={(v) => setMeta({ fps: Number(v) })} />
          {meta.fps !== 30 && sb.scenes.some((x) => x.type !== "econ" && x.type !== "credits") && <p className={warn}>Story scenes are timed for 30 frames a second. At {meta.fps} they move {meta.fps > 30 ? "faster" : "slower"} than you see them planned.</p>}
        </>}
        <ChoiceField label="Captions" value={meta.captions} options={[["pop", "Word by word"], ["bold", "Big"], ["loud", "Huge and bouncing"], ["bar", "Subtitles"], ["off", "Off"]]} onChange={(captions) => setMeta({ captions })} />
        <SelectField label="Between scenes" value={meta.transition} options={transitions.map((t) => [t, transitionNames[t]] as const)} onChange={(transition) => setMeta({ transition })} />
        <TextField label="Corner name" value={meta.watermark ?? ""} placeholder="@yourchannel" onChange={(v) => setMeta({ watermark: v || undefined })} />
        <CheckField label="Film grain" checked={meta.grain} onChange={(grain) => setMeta({ grain })} />
      </Section>
    </>
  );
}

// The studio's own tracks. Listen, then choose.
function Tracks() {
  const { sb, setMeta, player } = useStudio();
  const { meta } = sb;
  const [heard, setHeard] = useState<TrackId | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  function listen(id: TrackId) {
    audio.current?.pause();
    if (heard === id) return setHeard(null);
    player.current?.pause();
    const a = (audio.current = new Audio(`/studio/music/${id}.mp3`));
    a.volume = 0.7;
    a.onended = () => setHeard(null);
    a.play().then(() => setHeard(id), () => setHeard(null));
  }
  return (
    <ul aria-label="Soundtracks" className="space-y-1">
      {trackIds.map((id) => {
        const on = !meta.musicUrl && meta.score === id;
        return (
          <li key={id} className={`flex items-center gap-1 rounded-xl border p-1 ${on ? "border-[var(--strong)] bg-[var(--tint)]" : "border-[var(--line)]"}`}>
            <button type="button" className={iconButton} aria-label={`${heard === id ? "Stop" : "Listen to"} ${tracks[id].name}`} onClick={() => listen(id)}>{heard === id ? <Pause size={15} /> : <Play size={15} />}</button>
            <button type="button" aria-pressed={on} className="min-h-10 min-w-0 flex-1 cursor-pointer rounded text-left focus-visible:outline-2 focus-visible:outline-[var(--act)]" onClick={() => setMeta(on ? { score: "none" } : { score: id, musicUrl: undefined, musicName: undefined })}>
              <span className="block text-[13px] font-bold">{tracks[id].name}</span>
              <span className="block text-[11px] leading-snug text-[var(--ink-2)]">{tracks[id].about}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function SoundPanel() {
  const { sb, setMeta, say, update } = useStudio();
  const { meta } = sb;
  const seconds = sb.scenes.reduce((n, s) => n + s.durationInSeconds, 0);
  const voice = itemOf(meta.voiceoverUrl);
  const [reading, setReading] = useState(false), [always, setAlways] = useState(() => myMusic()?.url);
  async function take(f: File, use: "voiceover" | "music") {
    try {
      const m = await addMedia(f, f.name);
      setMeta(use === "music" ? { musicUrl: refOf(m), musicName: m.name } : { voiceoverUrl: refOf(m), voiceoverName: m.name });
    } catch (e) {
      say((e as Error).message, true);
    }
  }
  return (
    <>
      {reading && <Teleprompter onClose={() => setReading(false)} />}
      <Section title="Voice">
        <button type="button" className={primary + " w-full"} disabled={!sb.scenes.some((s) => s.narrationText.trim())} onClick={() => setReading(true)}><Mic size={15} /> Record from a teleprompter</button>
        <p className={note}>One take per scene, and each scene becomes exactly as long as its take.</p>
        <NarratorButton wide />
        <div className="flex flex-wrap items-center gap-2">
          <FileButton label="Upload one voiceover for the whole episode" accept="audio/*" onFiles={(f) => void take(f[0], "voiceover")}><Upload size={14} /> {meta.voiceoverUrl ? "Replace full voiceover" : "Upload full voiceover"}</FileButton>
          {meta.voiceoverUrl && <button type="button" className={iconButton} aria-label="Remove voiceover" onClick={() => setMeta({ voiceoverUrl: undefined, voiceoverName: undefined })}><Trash2 size={15} /></button>}
        </div>
        {isMissing(meta.voiceoverUrl) && <p className={warn}>{meta.voiceoverName ?? "The voiceover"} is not in this browser. Add it again.</p>}
        {voice?.seconds && Math.abs(voice.seconds - seconds) > 1 && (
          <p className={warn}>
            The voiceover is {Math.round(voice.seconds)} s and the scenes are {Math.round(seconds)} s.{" "}
            <button type="button" className="min-h-10 cursor-pointer lg:min-h-0 font-bold underline" onClick={() => {
              const by = voice.seconds! / seconds;
              update((x) => ({ ...x, scenes: x.scenes.map((s) => ({ ...s, durationInSeconds: Math.min(120, Math.max(1, Math.round(s.durationInSeconds * by * 10) / 10)) })) }));
            }}>Stretch the scenes to match</button>
          </p>
        )}
      </Section>
      <Section title="Soundtrack">
        <Tracks />
        <p className={note}>One scene can change the music, or make it fall silent before a line: see Music here in the scene’s settings.</p>
        <div className="flex flex-wrap items-center gap-2">
          <FileButton label="Upload music" accept="audio/*" onFiles={(f) => void take(f[0], "music")}><Music size={14} /> {meta.musicUrl ? "Replace music" : "Use your own"}</FileButton>
          {meta.musicUrl && <button type="button" className={iconButton} aria-label="Remove music" onClick={() => setMeta({ musicUrl: undefined, musicName: undefined })}><Trash2 size={15} /></button>}
        </div>
        {meta.musicUrl && <p className={isMissing(meta.musicUrl) ? warn : note}>{isMissing(meta.musicUrl) ? `${meta.musicName ?? "The music"} is not in this browser. Add it again.` : meta.musicName}</p>}
        {meta.musicUrl && !isMissing(meta.musicUrl) && <CheckField label="Use this in every new film" checked={always === meta.musicUrl} onChange={(on) => { const m = on ? { url: meta.musicUrl!, name: meta.musicName ?? "Your music" } : null; keepMusic(m); setAlways(m?.url); }} />}
        {hasMusic(sb) && (
          <>
            <SliderField label="Volume" min={0} max={1} step={0.05} value={meta.musicVolume} show={(v) => `${Math.round(v * 100)}%`} onChange={(musicVolume) => setMeta({ musicVolume })} />
            <CheckField label="Quieter while someone speaks" checked={meta.duckMusic} onChange={(duckMusic) => setMeta({ duckMusic })} />
          </>
        )}
        <p className={note}>These tracks were made for Movy and are yours to publish. With your own, use music you have the right to publish.</p>
      </Section>
      <Section title="Sound effects">
        <CheckField label="Whooshes, pops and pencil scratches" checked={meta.soundEffects} onChange={(soundEffects) => setMeta({ soundEffects })} />
      </Section>
      <SoundsSection />
      <MixSection />
    </>
  );
}

// Notes on the draft. Clicking one goes to its scene.
export function CoachPanel() {
  const { sb, select, update, say } = useStudio();
  const notes = notesFor(sb);
  const short = (s: Scene) => !s.voiceUrl && !!s.narrationText.trim() && readingTime(s.narrationText) > s.durationInSeconds + 0.5;
  return (
    <Section title={notes.length ? `${notes.length} note${notes.length > 1 ? "s" : ""} on this draft` : "No notes"}>
      <p className={note}>{notes.length ? "Simple rules of thumb, not a verdict. Break them on purpose." : "Strong opening, steady pace, sources named. Go and record it."}</p>
      <button type="button" className={button} onClick={() => {
        const { board, fixed } = tidyBoard(sb);
        if (!fixed.length) return say("Nothing is out of place.");
        update(() => board);
        say(`${fixed.length} thing${fixed.length > 1 ? "s" : ""} put right: ${[...new Set(fixed.map((f) => f.what))].join(", ")}. Undo puts ${fixed.length > 1 ? "them" : "it"} back.`);
      }}><Sparkles size={14} /> Tidy the layout</button>
      {sb.scenes.some(short) && <button type="button" className={button} onClick={() => update((x) => ({ ...x, scenes: x.scenes.map((s) => (short(s) ? { ...s, durationInSeconds: readingTime(s.narrationText) } : s)) }))}><Clock size={14} /> Make every scene fit its words</button>}
      <ul className="space-y-2">
        {notes.map((n) => {
          const i = sb.scenes.findIndex((s) => s.id === n.scene);
          const body = (
            <>
              <span className="flex items-center gap-2 text-[11px] font-bold">
                <span className={`rounded px-1.5 py-0.5 ${n.kind === "Hook" || n.kind === "Missing" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--sunk-2)] text-[var(--strong)]"}`}>{n.kind}</span>
                <span className="truncate text-[var(--ink-2)]">{i < 0 ? "Whole episode" : `${i + 1}. ${titleOf(sb.scenes[i])}`}</span>
              </span>
              <span className="mt-1.5 block text-[13px] leading-snug text-[var(--ink)]">{n.text}</span>
            </>
          );
          return <li key={n.kind + n.scene + n.text}>{i < 0 ? <div className="rounded-xl border border-[var(--line)] p-2.5">{body}</div> : <button type="button" className={tile + " block w-full p-2.5"} onClick={() => select(n.scene!)}>{body}</button>}</li>;
        })}
      </ul>
    </Section>
  );
}

export function JsonPanel() {
  const { sb, update } = useStudio();
  const [draft, setDraft] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  return (
    <div className="flex h-full min-h-80 flex-col gap-2">
      <textarea
        aria-label="Storyboard JSON" aria-invalid={errors.length > 0} spellCheck={false} value={draft ?? JSON.stringify(sb, null, 2)} onBlur={() => !errors.length && setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value);
          const res = readStoryboard(e.target.value);
          setErrors(res.ok ? [] : res.errors);
          if (res.ok) update(() => res.storyboard, "json");
        }}
        className={`min-h-0 flex-1 resize-none rounded-lg border bg-[var(--sunk)] p-2.5 font-mono text-[11px] leading-relaxed text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--act)]/30 ${errors.length ? "border-[#E5383B]" : "border-[var(--line)]"}`}
      />
      {errors.length > 0 ? (
        <div role="alert" className="text-xs text-[#A8231D]">
          <p>The video keeps the last working version until this is fixed:</p>
          <ul className="mt-1 list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      ) : <p className={note}>The whole episode as text. Edits here show at once.</p>}
    </div>
  );
}
