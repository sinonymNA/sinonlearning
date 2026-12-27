// The last room: both cuts on show, what goes out with them, and one button.
import { Player, Thumbnail, type PlayerRef } from "@remotion/player";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Clapperboard, Download, ExternalLink, Loader2, Pause, Play, Send, Share2, X } from "lucide-react";
import { walk, type StepId } from "../../path";
import { poseNames, poses } from "../../host";
import { ExportDialog } from "../ExportPanel";
import { button, CheckField, ChoiceField, iconButton, lime, note, Section, SelectField, TextField, warn } from "../fields";
import { Lamp } from "../Lamp";
import { useLights } from "../lights";
import { useWide } from "../screen";
import { useFrame, usePlaying, useStudio } from "../store";
import { SceneStill, titleOf } from "../Timeline";
import { TrackBar } from "../Track";
import { You } from "../You";
import { download, exportThumb } from "../../exportVideo";
import { totalFrames, type Post, type Sent, type Storyboard } from "../../schema";
import { ThumbComposition, thumbFrame } from "../../Thumb";
import { VideoComposition } from "../../VideoComposition";
import { clock, cutOf, cutsOf, isTall, placeIds, places, postOf, seconds, snagsOf, tagsOf, theShort, underIt, withSent, type PlaceId } from "../../publish/post";
import { upright } from "../../upright";
import { makeFilm } from "../../publish/making";
import { about as aboutSocial, connect, leave, nothing, send as sendSocial, type About, type Social } from "../../publish/social";
import * as youtube from "../../publish/youtube";
import { SetUp } from "./SetUp";
import { Watching } from "./Watching";

const PICKS = "studio:places";
const picksKept = (tall: boolean): PlaceId[] => {
  let list: PlaceId[] = ["youtube"];
  try { const l = JSON.parse(localStorage.getItem(PICKS) ?? "null") as unknown; if (Array.isArray(l)) list = placeIds.filter((p) => l.includes(p)); } catch {}
  return tall && list.every((p) => p === "youtube") ? ["tiktok", "instagram"] : list;
};
const upload: Partial<Record<PlaceId, string>> = { tiktok: "https://www.tiktok.com/upload", instagram: "https://www.instagram.com/" };
const shareable = (file: File) => { try { return !!navigator.canShare?.({ files: [file] }); } catch { return false; } };

type Line = { id: string; name: string; state: "waiting" | "going" | "done" | "failed" | "hand"; p?: number; note?: string; url?: string; place?: PlaceId; file?: File };

export function PublishScreen({ onHome, onStep, onNew }: { onHome: () => void; onStep: (id: StepId) => void; onNew: (sb: Storyboard) => void }) {
  const { sb, update, saved } = useStudio(), wide = useWide(), [lights, flip] = useLights("film");
  const post = useMemo(() => postOf(sb), [sb]), set = useCallback((p: Partial<Post>, key?: string) => update((x) => ({ ...x, post: { ...postOf(x), ...p } }), key && `post${key}`), [update]);
  const [to, setTo] = useState<PlaceId[]>(() => picksKept(isTall(sb))), [social, setSocial] = useState<About>(nothing), [client, setClient] = useState(youtube.clientId), [setting, setSetting] = useState(false), [exporting, setExporting] = useState(false), [scale, setScale] = useState(1);
  const [lines, setLines] = useState<Line[] | null>(null), stop = useRef<AbortController | null>(null), film = useRef<PlayerRef>(null), [problem, setProblem] = useState(""), [tags, setTags] = useState(() => post.tags.join(", "));
  const tall = isTall(sb), short = useMemo(() => theShort(sb), [sb]), stood = useMemo(() => new Map(sb.scenes.map((s) => [s.id, tall ? s : upright(s, sb.meta)])), [sb.scenes, sb.meta, tall]), picked = useMemo(() => cutOf(sb), [sb]), going = !!lines?.some((l) => l.state === "going" || l.state === "waiting"), out = !!lines && !going && lines.some((l) => l.state === "done");
  const chosen = to.filter((id) => !(tall && id === "youtube")), snags = snagsOf(sb, post, chosen), stuck = snags.some((s) => s.stop);
  useEffect(() => {
    void aboutSocial().then(setSocial);
    if (client) void youtube.readySignIn().catch(() => {});
  }, [client]);
  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => {
    if (!going) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    let lock: WakeLockSentinel | null = null, over = false;
    navigator.wakeLock?.request("screen").then((l) => (over ? void l.release() : (lock = l)), () => {});
    addEventListener("beforeunload", stay);
    return () => { over = true; void lock?.release(); removeEventListener("beforeunload", stay); };
  }, [going]);
  const pick = (id: PlaceId, on: boolean) => { const next = placeIds.filter((p) => (p === id ? on : to.includes(p))); setTo(next); try { localStorage.setItem(PICKS, JSON.stringify(next)); } catch {} };
  const auto = (id: PlaceId) => (id === "youtube" || id === "shorts" ? !!client : social[id].connected);

  async function send() {
    setProblem("");
    const line = (id: string, p: Partial<Line>) => setLines((l) => l && l.map((x) => (x.id === id ? { ...x, ...p } : x)));
    const cuts = [...new Set(chosen.map((id) => (tall ? "short" : places[id].cut)))], ctrl = (stop.current = new AbortController());
    let token = "";
    try {
      // Google's window has to open on the click itself.
      if (chosen.some((id) => id === "youtube" || id === "shorts") && client) token = await youtube.signIn();
    } catch (e) {
      return setProblem((e as Error).message);
    }
    film.current?.pause();
    setLines([...cuts.map((c): Line => ({ id: c, name: c === "film" ? "Making the film" : "Making the tall cut", state: "waiting" })), ...chosen.map((id): Line => ({ id, place: id, name: auto(id) ? `Sending it to ${places[id].name}` : places[id].name, state: "waiting" }))]);
    const files: Partial<Record<"film" | "short", File>> = {};
    let at = "";
    try {
      for (const c of cuts) {
        at = c;
        line(c, { state: "going", p: 0 });
        files[c] = await makeFilm(c === "film" ? sb : short, scale, ctrl.signal, (p) => line(c, { p }));
        line(c, { state: "done", p: 1, note: `${(files[c]!.size / 1e6).toFixed(0)} MB`, file: files[c] });
      }
    } catch (e) {
      line(at, { state: "failed", note: ctrl.signal.aborted ? "Stopped." : (e as Error).message });
      return setLines((l) => l && l.map((x) => (x.state === "waiting" ? { ...x, state: "failed", note: "Not sent." } : x)));
    }
    // One place saying no does not hold up the others.
    for (const id of chosen) {
      const file = files[tall ? "short" : places[id].cut]!, words = underIt(sb, post, id);
      if (!auto(id)) { line(id, { state: "hand", file, note: words }); continue; }
      line(id, { state: "going", p: 0 });
      try {
        const done = (one: Partial<Sent>) => update((x) => withSent(x, { to: places[id].to, cut: tall ? "short" : places[id].cut, id: "", url: "", when: Date.now(), cuts: cutsOf(sb, places[id].cut), ...one }));
        if (id === "youtube" || id === "shorts") {
          const v = await youtube.upload({ token, file, post, about: words, tags: post.tags, signal: ctrl.signal, onProgress: (p) => line(id, { p }) });
          done({ id: v.id, url: v.url });
          let more = v.who === post.who ? "" : ` YouTube made it ${v.who}.`;
          if (id === "youtube" && post.thumb.words.trim() + post.thumb.you !== "none") await exportThumb(sb, post).then((p) => youtube.setThumbnail(token, v.id, p)).catch((e: Error) => { more += ` The thumbnail was not taken: ${e.message}`; });
          line(id, { state: "done", p: 1, url: v.url, note: `${v.who === "public" ? "It is out." : v.who === "unlisted" ? "Only people with the link can see it." : "Only you can see it."}${more} YouTube may still be sharpening the picture.` });
        } else {
          const r = await sendSocial(id as Social, file, words, { signal: ctrl.signal, onProgress: (p) => line(id, { p }) });
          done({ url: r.url ?? "" });
          line(id, { state: "done", p: 1, url: r.url, note: id === "tiktok" ? "It is waiting in your TikTok inbox. Open the app, add the words and post it." : "It is out." });
          if (id === "tiktok") void navigator.clipboard?.writeText(words).catch(() => {});
        }
      } catch (e) {
        line(id, { state: "failed", note: ctrl.signal.aborted ? "Stopped." : (e as Error).message });
        if (ctrl.signal.aborted) return setLines((l) => l && l.map((x) => (x.state === "waiting" ? { ...x, state: "failed", note: "Not sent." } : x)));
      }
    }
  }
  const byHand = (id: PlaceId) => update((x) => withSent(x, { to: places[id].to, cut: "short", id: "", url: "", when: Date.now(), cuts: cutsOf(sb, "short") }));
  const names = chosen.map((id) => places[id].name), label = !names.length ? "Pick a place" : `Send to ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]}`;
  const sending = (
    <div className="space-y-3">
      <ul aria-label="On its way" aria-live="polite" className="space-y-2">
        {lines?.map((l) => (
          <li key={l.id} className="rounded-2xl bg-[var(--sunk)] p-3.5">
            <div className="flex items-center gap-2.5 text-[14.5px] font-bold">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full text-white" style={{ background: l.state === "done" ? "var(--build)" : l.state === "failed" ? "var(--bad)" : l.state === "going" ? "var(--publish)" : l.state === "hand" ? "var(--choose)" : "var(--line)" }}>{l.state === "done" ? <Check size={14} strokeWidth={3.4} /> : l.state === "failed" ? <X size={14} strokeWidth={3} /> : l.state === "going" ? <Loader2 size={14} strokeWidth={3} className="animate-spin" /> : null}</span>
              <span className="min-w-0 flex-1">{l.name}</span>{l.state === "going" && <span className="tabular-nums text-[var(--ink-2)]">{Math.round((l.p ?? 0) * 100)}%</span>}
            </div>
            {l.state === "going" && <div role="progressbar" aria-label={l.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((l.p ?? 0) * 100)} className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--line)]"><div className="h-full rounded-full bg-[var(--publish)] transition-[width]" style={{ width: `${(l.p ?? 0) * 100}%` }} /></div>}
            {l.state === "hand" ? <ByHand place={l.place!} file={l.file!} words={l.note ?? ""} onDone={() => byHand(l.place!)} /> : l.note && <p className={(l.state === "failed" ? warn : note) + " mt-1.5"}>{l.note}</p>}
            {l.url && <a href={l.url} target="_blank" rel="noreferrer" className={button + " mt-2"}>Watch it <ExternalLink size={13} /></a>}
            {l.file && l.state === "done" && <button type="button" className={button + " mt-2"} onClick={() => download(l.file!, l.file!.name)}><Download size={14} /> Keep a copy</button>}
          </li>
        ))}
      </ul>
      {going ? <button type="button" className={button} onClick={() => stop.current?.abort()}><X size={15} /> Stop</button> : <div className="flex flex-wrap gap-2">{lines?.some((l) => l.state === "failed") && <button type="button" className={lime} onClick={() => void send()}>Try again</button>}<button type="button" className={button} onClick={() => setLines(null)}>{out ? "Done" : "Back"}</button></div>}
    </div>
  );
  return (
    <main className="studio min-h-dvh bg-[var(--room)]" data-lights={lights}>
      <header className="sticky top-0 z-20 grid grid-cols-[1fr_auto] items-center gap-2 bg-[var(--room)] px-3 pb-2 pt-[max(.6rem,env(safe-area-inset-top))] lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex min-w-0 items-center gap-1.5"><button type="button" className={iconButton} aria-label="Back to the film" title="Back to the film" disabled={going} onClick={() => onStep("build")}><ArrowLeft size={18} /></button><h1 className="min-w-0 truncate text-[17px]">{sb.meta.title}</h1></div>
        {wide && <TrackBar walk={walk(sb)} at="publish" onGo={(id) => !going && id !== "publish" && onStep(id)} />}
        <div className="flex items-center justify-end gap-1"><Lamp lights={lights} onClick={flip} /><button type="button" className={button} disabled={going} onClick={() => setExporting(true)}><Clapperboard size={15} /> Export</button><button type="button" className={button + " max-sm:!hidden"} disabled={going || !saved} onClick={onHome}>All films</button></div>
      </header>
      <div className="mx-auto grid max-w-[1560px] gap-6 px-3 pb-10 pt-2 lg:grid-cols-[minmax(0,1fr)_430px] lg:gap-8 lg:px-8">
        <div className="min-w-0 space-y-6">
          <section aria-label="On show" className="relative flex items-end justify-center gap-4 lg:gap-7">
            {!tall && <Premiere board={sb} name="The film" player={film} className="min-w-0 flex-[3.16]" />}
            <Premiere board={short} name={tall ? "The film" : "The tall cut"} className={tall ? "w-[min(360px,80vw)]" : "min-w-0 flex-1 max-sm:flex-[1.15]"} />
            {out && <><Confetti /><span aria-hidden className="pointer-events-none absolute bottom-6 left-1/2 z-10 -translate-x-1/2 st-breathe"><You host={sb.meta.host} pose="thumb" size={wide ? 330 : 190} /></span></>}
          </section>
          {!tall && (
            <section aria-label="Scenes in the tall cut" className="rounded-[22px] bg-[var(--paper)] p-4 shadow-[var(--lift)]">
              <div className="mb-2 flex flex-wrap items-baseline gap-x-3"><h2 className="display text-[19px]">What goes in the tall cut</h2><p className={note}><b className="tabular-nums text-[var(--ink)]">{clock(seconds(short))}</b>, tap a scene to put it in or leave it out. Open on the one that makes somebody stop scrolling.</p></div>
              <ul className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
                {sb.scenes.map((s) => { const on = picked.includes(s.id); return <li key={s.id} className="shrink-0"><button type="button" aria-pressed={on} disabled={going} onClick={() => { const next = sb.scenes.map((x) => x.id).filter((id) => (id === s.id ? !on : picked.includes(id))); if (next.length) set({ cut: next }); }} className={`block w-[92px] cursor-pointer rounded-xl border-[2.5px] p-1 text-left focus-visible:outline-2 focus-visible:outline-[var(--act)] ${on ? "border-[var(--publish)] bg-[var(--sunk)]" : "border-transparent opacity-45 hover:opacity-90"}`}><span className="block overflow-hidden rounded-lg"><SceneStill econ={sb.econ} scene={stood.get(s.id) ?? s} meta={short.meta} width={80} /></span><span className="mt-1 block truncate px-0.5 text-[11px] font-semibold">{titleOf(s)}</span></button></li>; })}
              </ul>
            </section>
          )}
          {!tall && <ThumbMaker sb={sb} post={post} set={set} player={film} />}
          <Watching sb={sb} client={client} />
        </div>
        <aside aria-label="Send it" className="min-w-0 space-y-4 rounded-[26px] bg-[var(--paper)] p-5 shadow-[var(--lift)] lg:sticky lg:top-[60px] lg:max-h-[calc(100dvh-76px)] lg:self-start lg:overflow-y-auto">
          {lines ? <><h2 className="display text-[26px] leading-tight">{going ? "On its way" : out ? "You made that." : lines.some((l) => l.state === "hand") ? "Your turn" : "It did not go out"}</h2>{sending}</> : setting ? <SetUp client={client} onClient={(id) => { youtube.setClientId(id); setClient(youtube.clientId()); }} onClose={() => setSetting(false)} /> : (
            <>
              <h2 className="display text-[26px] leading-tight">Ready to go out?</h2>
              <div className="space-y-3">
                <TextField label={`Title, ${post.title.length} of 100`} value={post.title} onChange={(title) => set({ title: title.slice(0, 100) }, "title")} />
                {!tall && <TextField label="Under the video" rows={4} value={post.about} placeholder="What it is about, in your words" onChange={(about) => set({ about: about.slice(0, 4000) }, "about")} />}
                <TextField label={tall ? "Under it" : "Under the tall cut"} rows={2} value={post.short} placeholder="One line, and hashtags if you like them" onChange={(short) => set({ short: short.slice(0, 2000) }, "short")} />
              </div>
              <ul aria-label="Where it goes" className="space-y-2">
                {placeIds.filter((id) => !(tall && id === "youtube")).map((id) => {
                  const on = to.includes(id), yt = id === "youtube" || id === "shorts", ready = auto(id), who = yt ? youtube.channelName() : social[id].name;
                  return (
                    <li key={id} className={`rounded-2xl border-[2.5px] ${on ? "border-[var(--publish)] bg-[var(--sunk)]" : "border-[var(--line)]"}`}>
                      <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5"><input type="checkbox" className="size-5 shrink-0 accent-[var(--publish)]" checked={on} onChange={(e) => pick(id, e.target.checked)} /><span className="min-w-0 flex-1"><span className="block text-[15px] font-bold leading-tight">{places[id].name}</span><span className={note}>{places[id].cut === "film" ? "The whole film" : "The tall cut"}{who && `, as ${who}`}. {yt ? (ready ? "Goes straight out." : "Needs setting up once.") : ready ? (id === "tiktok" ? "Goes to your TikTok drafts." : "Goes straight out.") : "You finish it in the app."}</span></span></label>
                      {on && !ready && (yt ? <div className="px-4 pb-3"><button type="button" className={button} onClick={() => setSetting(true)}>Set up YouTube</button></div> : social.teacher && social[id].ready && <div className="px-4 pb-3"><button type="button" className={button} onClick={() => void connect(id as Social).then(() => aboutSocial().then(setSocial), (e: Error) => setProblem(e.message))}>Connect {places[id].name}</button></div>)}
                      {on && ready && !yt && <div className="px-4 pb-3"><button type="button" className="cursor-pointer text-[12px] font-semibold text-[var(--ink-2)] underline" onClick={() => void leave(id as Social).then(() => aboutSocial().then(setSocial))}>Disconnect</button></div>}
                    </li>
                  );
                })}
              </ul>
              {snags.length > 0 && <ul className="space-y-1.5 rounded-2xl bg-[var(--tint)] p-3.5 text-[13px] leading-snug text-[var(--warn)]">{snags.map((s) => <li key={s.text}>{s.text}</li>)}</ul>}
              {problem && <p role="alert" className="rounded-2xl bg-[var(--tint)] p-3.5 text-[13px] text-[var(--warn)]">{problem}</p>}
              {/* The one button this room is for never scrolls away. */}
              <div className="sticky bottom-0 z-10 -mx-5 space-y-2 bg-[var(--paper)] px-5 pb-4 pt-3 shadow-[0_-14px_18px_-16px_rgba(0,0,0,.55)] lg:-bottom-5">
                <button type="button" disabled={!chosen.length || stuck || chosen.some((id) => (id === "youtube" || id === "shorts") && !client)} onClick={() => void send()} className="flex min-h-15 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-[var(--act)] px-6 text-[17px] font-bold leading-tight text-[var(--on-act)] transition-transform hover:scale-[1.01] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"><Send size={19} />{label}</button>
                <p className={note}>Nothing leaves this device until you press it. {chosen.some((id) => id === "youtube" || id === "shorts") && <>By sending it to YouTube you agree to its <a className="underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">terms</a>.</>}</p>
              </div>
              <Section title="More choices" open={false}>
                <ChoiceField label="On YouTube, who can see it" value={post.who} options={[["public", "Everyone"], ["unlisted", "With the link"], ["private", "Only me"]]} onChange={(who) => set({ who })} />
                <CheckField label="It is made for children" checked={post.kids} onChange={(kids) => set({ kids })} />
                <CheckField label="Chapters under the video" checked={post.chapters} onChange={(chapters) => set({ chapters })} />
                <TextField label="Tags, with commas between them" value={tags} placeholder="money history, Osaka, rice" onChange={(t) => { setTags(t); set({ tags: tagsOf(t) }, "tags"); }} />
                <SelectField label="Size" value={String(scale)} options={[["1", "1080p"], [String(2 / 3), "720p, faster"]]} onChange={(v) => setScale(Number(v))} />
                <details className="text-[12px]"><summary className="cursor-pointer font-semibold">See the words exactly as they go out</summary><pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--sunk)] p-3 font-[inherit] leading-relaxed">{underIt(sb, post, "youtube")}</pre></details>
                {client && <button type="button" className={button} onClick={() => setSetting(true)}>YouTube settings</button>}
              </Section>
            </>
          )}
        </aside>
      </div>
      {exporting && <ExportDialog onNew={onNew} onClose={() => setExporting(false)} />}
    </main>
  );
}

// A cut on show. Its play button and its line are under it, where they cover nothing.
function Premiere({ board, name, player, className }: { board: Storyboard; name: string; player?: React.RefObject<PlayerRef | null>; className: string }) {
  const { meta } = board, props = useMemo(() => ({ storyboard: board }), [board]), n = totalFrames(board), mine = useRef<PlayerRef>(null), ref = player ?? mine, first = Math.min(n - 1, Math.floor(meta.fps * 2.2));
  const at = useFrame(ref), playing = usePlaying(ref), shown = Math.min(at, n - 1);
  // The first press plays it from the start: what is on show before that is only its picture.
  const press = () => { const p = ref.current; if (!p) return; if (playing) return p.pause(); if (at === first || at >= n - 1) p.seekTo(0); p.play(); };
  return (
    <figure className={className}>
      <div className="cursor-pointer overflow-hidden rounded-[18px] shadow-[0_30px_70px_-24px_rgba(0,0,0,.65)] ring-1 ring-black/20" style={{ aspectRatio: `${meta.width} / ${meta.height}` }} onClick={press}>
        <Player ref={ref} component={VideoComposition} inputProps={props} durationInFrames={n} fps={meta.fps} compositionWidth={meta.width} compositionHeight={meta.height} clickToPlay={false} spaceKeyToPlayOrPause={false} initialFrame={first} style={{ width: "100%", height: "100%" }} errorFallback={({ error }) => <div style={{ padding: 40, fontSize: 32 }}>This could not be drawn: {error.message}</div>} />
      </div>
      <figcaption className="mt-2.5 flex flex-wrap items-center gap-x-2.5 text-[13px] font-bold">
        <button type="button" aria-label={`${playing ? "Pause" : "Play"} ${name.toLowerCase()}`} onClick={press} className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--act)] text-[var(--on-act)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--act)] lg:size-9">{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}</button>
        <span className="min-w-0 flex-1 leading-tight"><span className="block">{name}</span><span className="font-medium tabular-nums text-[var(--ink-2)]">{playing || at !== first ? `${clock(shown / meta.fps)} of ` : ""}{clock(seconds(board))}</span></span>
        <input type="range" aria-label={`Where you are in ${name.toLowerCase()}`} min={0} max={n - 1} value={shown} onChange={(e) => ref.current?.seekTo(Number(e.target.value))} className="mt-2.5 h-5 w-full cursor-pointer accent-[var(--act)]" />
      </figcaption>
    </figure>
  );
}

function ThumbMaker({ sb, post, set, player }: { sb: Storyboard; post: Post; set: (p: Partial<Post>, key?: string) => void; player: React.RefObject<PlayerRef | null> }) {
  const { thumb } = post, change = (p: Partial<Post["thumb"]>, key?: string) => set({ thumb: { ...thumb, ...p } }, key), props = useMemo(() => ({ storyboard: sb, post: { ...post, title: "", about: "", short: "" } }), [sb, post]), [busy, setBusy] = useState(false), { say } = useStudio();
  return (
    <section aria-label="The picture before they press play" className="grid gap-5 rounded-[22px] bg-[var(--paper)] p-4 shadow-[var(--lift)] sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="min-w-0"><h2 className="display mb-2 text-[19px]">The picture they click on</h2><div className="overflow-hidden rounded-[14px]" style={{ aspectRatio: `${sb.meta.width} / ${sb.meta.height}` }}><Thumbnail component={ThumbComposition} inputProps={props} durationInFrames={30} frameToDisplay={20} fps={30} compositionWidth={sb.meta.width} compositionHeight={sb.meta.height} style={{ width: "100%", height: "100%" }} /></div></div>
      <div className="min-w-0 space-y-3">
        <TextField label="A few big words" value={thumb.words} placeholder="Four at most: they are read at the size of a stamp" onChange={(words) => change({ words: words.slice(0, 60) }, "words")} />
        <ChoiceField label="The words are on the" value={thumb.side} options={[["left", "Left"], ["right", "Right"]]} onChange={(side) => change({ side })} />
        <SelectField label="You" value={thumb.you} options={[["none", "Not in it"], ...poses.map((p) => [p, poseNames[p]] as const)]} onChange={(you) => change({ you })} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => { const f = player.current?.getCurrentFrame() ?? thumbFrame(sb, post); change({ at: Math.round((f / sb.meta.fps) * 100) / 100 }); }}>Use the moment on show</button>
          <button type="button" className={button} disabled={busy} onClick={() => { setBusy(true); void exportThumb(sb, post).then((b) => download(b, "thumbnail.jpg")).catch((e: Error) => say(`That could not be saved. ${e.message}`, true)).finally(() => setBusy(false)); }}><Download size={14} /> Save it</button>
        </div>
        <p className={note}>Play the film above and stop where it looks best, then use that moment.</p>
      </div>
    </section>
  );
}

// Where an app has to be finished by hand: everything it needs, ready to go.
function ByHand({ place, file, words, onDone }: { place: PlaceId; file: File; words: string; onDone: () => void }) {
  const [step, setStep] = useState(0), { name } = places[place];
  if (shareable(file)) return (
    <div className="mt-2 space-y-2">
      <p className={note}>Press Share and choose {name}. Your words are copied, so you can paste them there.</p>
      <button type="button" className={lime} onClick={() => { void navigator.clipboard?.writeText(words).catch(() => {}); void navigator.share({ files: [file] }).then(() => { setStep(1); onDone(); }, () => {}); }}><Share2 size={15} /> {step ? "Share it again" : `Share to ${name}`}</button>
    </div>
  );
  return (
    <div className="mt-2 space-y-2">
      <p className={note}>One press saves the film, copies your words and opens {name}. Drop the file in and paste.{place === "instagram" ? " There, choose Create, then Reel." : ""}</p>
      <button type="button" className={lime} onClick={() => { void navigator.clipboard?.writeText(words).catch(() => {}); download(file, file.name); window.open(upload[place], "_blank", "noopener"); setStep(1); onDone(); }}><ExternalLink size={15} /> {step ? "Do it again" : `Open ${name}`}</button>
    </div>
  );
}

const paper = ["--learn", "--tell", "--choose", "--build", "--voice", "--publish"];
function Confetti() {
  return <span aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">{Array.from({ length: 60 }, (_, i) => <span key={i} className="st-confetti absolute top-[-24px] block" style={{ left: `${(i * 61.8) % 100}%`, width: 8 + (i % 4) * 3, height: 12 + (i % 3) * 5, background: `var(${paper[i % 6]})`, ["--i" as string]: i % 20, ["--turn" as string]: `${(i % 2 ? 1 : -1) * (300 + (i % 5) * 130)}deg`, ["--drift" as string]: `${((i * 37) % 120) - 60}px` }} />)}</span>;
}
