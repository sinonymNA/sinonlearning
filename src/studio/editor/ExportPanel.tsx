// Everything that leaves the editor: the video, its thumbnail, subtitles,
// credits and the project itself.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Captions, Clapperboard, Download, Frame, GraduationCap, FileJson, Image as ImageIcon, Package, Presentation, ScrollText, Share2, Smartphone, X } from "lucide-react";
import { isMissing, packProject } from "../media";
import { checkSupport, download, exportPoster, exportSlides, exportStill, exportVideo, hasSound, slug, type Support } from "../exportVideo";
import { creditsOf } from "../credits";
import { notesOf, sourceGaps } from "../econ/report";
import { captionRows, writeCaptions } from "../strips";
import { forAudience } from "../actions";
import { SheetView } from "./Sheet";
import { ShortCut } from "./ShortCut";
import type { Storyboard } from "../schema";
import { button, ChoiceField, iconButton, lime, note, tile, warn } from "./fields";
import { useStudio } from "./store";

type Job = { state: "idle" } | { state: "rendering"; progress: number } | { state: "done"; note: string; file: File } | { state: "failed"; note: string };

export function ExportDialog({ onClose, onNew }: { onClose: () => void; onNew: (sb: Storyboard) => void }) {
  const { sb: whole, player, say, setMeta } = useStudio();
  const forClass = whole.scenes.some((s) => s.audience === "class");
  const [who, setWho] = useState<"all" | "class">("all");
  const [sheet, setSheet] = useState(false);
  const [cutting, setCutting] = useState(false);
  const [slide, setSlide] = useState("");
  const sb = useMemo(() => forAudience(whole, who), [whole, who]);
  const { meta } = sb, { width, height, fps, title } = meta;
  const [silent, setSilent] = useState(false);
  const muted = silent || !hasSound(sb);
  const [scale, setScale] = useState(innerWidth < 1024 ? 2 / 3 : 1); // a phone renders the smaller size in half the time
  const [support, setSupport] = useState<Support | null>(null);
  const [smaller, setSmaller] = useState(false);
  const [job, setJob] = useState<Job>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const rendering = job.state === "rendering";
  const file = slug(title) + (forClass && who === "class" ? "-class" : "");

  useEffect(() => {
    dialog.current?.showModal();
    return () => abort.current?.abort();
  }, []);
  useEffect(() => {
    let live = true;
    checkSupport(width, height, scale, muted)
      .catch((e): Support => ({ format: null, problems: [String(e?.message ?? e)] }))
      .then(async (s) => {
        // Too large for this browser is not the same as not at all.
        const less = s.format || scale <= 2 / 3 ? null : await checkSupport(width, height, 2 / 3, muted).catch(() => null);
        if (live) { setSupport(s); setSmaller(!!less?.format); }
      });
    return () => {
      live = false;
    };
  }, [width, height, scale, muted]);
  useEffect(() => {
    if (!rendering) return;
    // A phone that goes to sleep stops rendering.
    let lock: WakeLockSentinel | null = null, over = false;
    navigator.wakeLock?.request("screen").then((l) => (over ? void l.release() : (lock = l)), () => {});
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    return () => {
      over = true;
      void lock?.release();
      removeEventListener("beforeunload", stay);
    };
  }, [rendering]);

  async function render() {
    if (!support?.format) return;
    const { format } = support;
    const ctrl = (abort.current = new AbortController());
    player.current?.pause();
    setJob({ state: "rendering", progress: 0 });
    try {
      const blob = await exportVideo(sb, { format, scale, silent, signal: ctrl.signal, onProgress: (progress) => setJob((j) => (j.state === "rendering" ? { state: "rendering", progress } : j)) });
      const name = `${file}.${format.container}`;
      download(blob, name);
      setJob({ state: "done", note: `Saved ${name} (${(blob.size / 1e6).toFixed(1)} MB) to your downloads.`, file: new File([blob], name, { type: blob.type || `video/${format.container}` }) });
    } catch (e) {
      setJob(ctrl.signal.aborted ? { state: "idle" } : { state: "failed", note: e instanceof Error ? e.message : String(e) });
    }
  }
  async function save(make: () => Promise<Blob> | Blob, ext: string) {
    setBusy(true);
    try {
      download(await make(), `${file}${ext}`);
    } catch (e) {
      say(`That could not be saved. ${(e as Error).message}`, true);
    } finally {
      setBusy(false);
    }
  }
  async function slides() {
    await save(() => exportSlides(sb, (n, of) => setSlide(`Slide ${n} of ${of}`)), ".pptx");
    setSlide("");
  }
  const text = (s: string, type = "text/plain") => new Blob([s], { type });
  const credits = creditsOf(sb, true), gaps = sb.econ ? sourceGaps(sb) : [];
  const gone = [...new Set(JSON.stringify(sb).match(/media:[\w-]+/g) ?? [])].filter(isMissing).length;
  const empty = sb.scenes.filter((s) => ((s.type === "framedClip" || s.type === "dive") && !s.mediaUrl && !(s.type === "framedClip" && s.tube)) || (s.type === "photos" && !s.items.length)).length;
  const tubes = sb.scenes.filter((s) => s.type === "framedClip" && s.tube).length;
  const short = Math.min(width, height);
  const extra = (icon: ReactNode, name: string, about: string, go: () => void, off = false) => (
    <button type="button" className={tile + " flex items-start gap-2.5 p-3 disabled:cursor-not-allowed disabled:opacity-40"} disabled={rendering || busy || off} onClick={go}>
      <span className="mt-0.5 text-[var(--act-ink)]">{icon}</span>
      <span><span className="block text-[13px] font-bold text-[var(--ink)]">{name}</span><span className="block text-[11px] leading-snug text-[var(--ink-2)]">{about}</span></span>
    </button>
  );
  return (
    <dialog ref={dialog} aria-label="Export" onCancel={(e) => { if (rendering) e.preventDefault(); }} onClose={onClose} className="m-auto max-h-[92dvh] w-[min(600px,94vw)] overflow-y-auto rounded-2xl bg-[var(--paper)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-black/55">
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Export</h2>
          <button type="button" className={iconButton} aria-label="Close" disabled={rendering} onClick={() => dialog.current?.close()}><X size={18} /></button>
        </div>
        {gaps.length > 0 && <details className="rounded-lg border border-[#D9A441] bg-[var(--tint)] p-2.5 text-[13px]"><summary className="cursor-pointer font-bold">Before you publish: {gaps.length} thing{gaps.length === 1 ? "" : "s"} about your sources</summary><ul className="mt-1.5 list-disc space-y-1 pl-4">{gaps.slice(0, 12).map((g) => <li key={g}>{g}</li>)}</ul></details>}
        {forClass && (
          <div className={rendering ? "pointer-events-none opacity-50" : ""}>
            <ChoiceField label="Which version?" value={who} options={[["all", "For everyone"], ["class", "For class, with questions"]]} onChange={setWho} />
            <p className={note + " mt-1"}>{who === "all" ? "Question cards and other class scenes are left out." : "It stops for every question."}</p>
          </div>
        )}
        <div className="space-y-3 rounded-xl bg-[var(--strong)] p-4 text-white">
          <div className="flex flex-wrap items-center gap-2">
            {rendering ? <button type="button" className={button} onClick={() => abort.current?.abort()}><X size={15} /> Cancel</button> : (
              <button type="button" className={lime} disabled={!support?.format} onClick={() => void render()}><Clapperboard size={16} /> {support?.format?.container === "webm" ? "Render WebM" : "Render MP4"}</button>
            )}
            <select aria-label="Export size" disabled={rendering} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="cursor-pointer min-h-11 rounded-lg border border-[var(--strong-line)] bg-[var(--strong-2)] px-2 py-2 text-base lg:min-h-0 lg:text-[13px] font-semibold text-white">
              <option value={1}>{short}p</option>
              <option value={2 / 3}>{Math.round((short * 2) / 3)}p, faster</option>
              <option value={4 / 3}>{Math.round((short * 4) / 3)}p, slower</option>
            </select>
            {support?.format && <span className="text-xs text-[var(--on-strong)]">{support.format.name}</span>}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 lg:min-h-0"><input type="checkbox" className="size-4 accent-[var(--accent)]" disabled={rendering} checked={meta.captions !== "off"} onChange={(e) => setMeta({ captions: e.target.checked ? "bar" : "off" })} /> Captions in the picture</label>
            <label className="flex min-h-10 cursor-pointer items-center gap-2 lg:min-h-0"><input type="checkbox" className="size-4 accent-[var(--accent)]" disabled={rendering || !hasSound(sb)} checked={muted} onChange={(e) => setSilent(e.target.checked)} /> No sound at all</label>
          </div>
          {rendering && (
            <div className="flex items-center gap-2">
              <div role="progressbar" aria-label="Render progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(job.progress * 100)} className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--strong-2)]">
                <div className="h-full bg-[var(--accent)]" style={{ width: `${job.progress * 100}%` }} />
              </div>
              <span className="w-10 text-right text-sm font-bold tabular-nums">{Math.round(job.progress * 100)}%</span>
            </div>
          )}
          <div aria-live="polite" className="text-[13px]">
            {job.state === "done" && (
              <>
                <p className="text-[var(--accent)]">{job.note}</p>
                {navigator.canShare?.({ files: [job.file] }) && <button type="button" className={button + " mt-2"} onClick={() => navigator.share({ files: [job.file], title }).catch(() => {})}><Share2 size={15} /> Share, or save to Photos</button>}
              </>
            )}
            {job.state === "failed" && <><p className="text-[#FFB4AE]">The render stopped: {job.note}</p>{scale > 0.5 && <button type="button" className={button + " mt-2"} onClick={() => { setScale(scale > 1 ? 1 : 2 / 3); setJob({ state: "idle" }); }}>Set it to {Math.round(short * (scale > 1 ? 1 : 2 / 3))}p, then render again</button>}</>}
          </div>
          {tubes > 0 && <p role="note" className="text-[13px]">{tubes === 1 ? "Your YouTube clip will not move in the file: a card with its name, times and link stands in its place." : `Your ${tubes} YouTube clips will not move in the file: a card with each one’s name, times and link stands in its place.`} To show the clips themselves, play the film here full screen.</p>}
          {support?.format?.container === "webm" && <p className="text-[13px]">This browser makes WebM files, not MP4. YouTube takes them; Chrome or Edge on a computer can make an MP4.</p>}
          {support && !support.format && smaller && (
            <div role="alert" className="text-[13px]">
              <p className="font-bold">This browser cannot make a film this large.</p>
              <button type="button" className={button + " mt-2"} onClick={() => setScale(2 / 3)}>Use {Math.round((short * 2) / 3)}p instead</button>
            </div>
          )}
          {support && !support.format && !smaller && (
            <div role="alert" className="text-[13px]">
              <p className="font-bold">This browser cannot export video.</p>
              <p className="mt-1">Save the project file below and open it in an up-to-date Chrome or Edge on a computer. {support.problems[0]}</p>
            </div>
          )}
          <p className="text-xs leading-relaxed text-[var(--on-strong)]">Rendering happens in this tab, so keep it open and in front. Nothing is uploaded from here. Remotion, the video engine, is told that a render ran on this site.</p>
        </div>
        {(gone > 0 || empty > 0) && (
          <p className={warn}>
            {empty > 0 && `${empty} clip scene${empty > 1 ? "s have" : " has"} no clip and will show a placeholder. `}
            {gone > 0 && `${gone} file${gone > 1 ? "s are" : " is"} missing from this browser.`}
          </p>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {extra(<ImageIcon size={18} />, "Thumbnail", "This moment as a PNG, without captions", () => void save(() => exportStill(whole, player.current?.getCurrentFrame() ?? Math.round(fps * 2)), ".png"))}
          {extra(<Frame size={18} />, "Poster", "Your title and best picture, for the wall", () => void save(() => exportPoster(sb), "-poster.png"))}
          {extra(<Presentation size={18} />, "Slides", "PowerPoint: scenes as pictures, your script as notes", () => void slides())}
          {extra(<Smartphone size={18} />, "Vertical short", "Pick the best scenes for a 9:16 cut", () => setCutting(true), whole.scenes.length < 2)}
{extra(<Captions size={18} />, "Subtitles", "SRT, for YouTube", () => void save(() => text(writeCaptions(sb, "srt")), ".srt"), !captionRows(sb).length)}
          {extra(<Captions size={18} />, "Subtitles for the web", "WebVTT", () => void save(() => text(writeCaptions(sb, "vtt"), "text/vtt"), ".vtt"), !captionRows(sb).length)}
          {sb.econ && extra(<ScrollText size={18} />, "Numbers", "Every number, source and assumption used", () => void save(() => text(notesOf(sb)), "-numbers.txt"))}
          {extra(<ScrollText size={18} />, "Credits", credits.length ? `${credits.length} source${credits.length > 1 ? "s" : ""} for the description` : "No sources yet", () => void save(() => text(["Sources and credits", ...credits].join("\n")), "-credits.txt"), !credits.length)}
          {extra(<GraduationCap size={18} />, "Class sheet", "One page: questions, dates, sources. Print or PDF", () => setSheet(true))}
          {extra(<Package size={18} />, "Project file", "Everything, to open on another computer", () => void save(() => packProject(whole), ".story"))}
          {extra(<FileJson size={18} />, "Storyboard JSON", "The script and settings, without your files", () => void save(() => text(JSON.stringify(whole, null, 2), "application/json"), ".json"))}
        </div>
        {busy && <p className={note}><Download size={12} className="inline" /> {slide || "Preparing the file…"}</p>}
      </div>
      {cutting && <ShortCut onNew={onNew} onClose={() => setCutting(false)} />}
      {sheet && <SheetView onClose={() => setSheet(false)} />}
    </dialog>
  );
}
