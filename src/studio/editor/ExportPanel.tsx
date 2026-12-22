// Render button, progress, and a plain notice when the browser cannot encode.
import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { isMissing } from "../media";
import { checkSupport, download, exportVideo, hasSound, slug, type Support } from "../exportVideo";
import type { Storyboard } from "../schema";
import { button } from "./fields";

type Job = { state: "idle" } | { state: "rendering"; progress: number } | { state: "done"; note: string } | { state: "failed"; note: string };

export function ExportPanel({ storyboard, onStart }: { storyboard: Storyboard; onStart: () => void }) {
  const { width, height } = storyboard.meta;
  const muted = !hasSound(storyboard);
  const [scale, setScale] = useState(1);
  const [support, setSupport] = useState<Support | null>(null);
  const [job, setJob] = useState<Job>({ state: "idle" });
  const abort = useRef<AbortController | null>(null);
  const rendering = job.state === "rendering";

  useEffect(() => {
    let live = true;
    checkSupport(width, height, scale, muted)
      .catch((e): Support => ({ format: null, problems: [String(e?.message ?? e)] }))
      .then((s) => live && setSupport(s));
    return () => {
      live = false;
    };
  }, [width, height, scale, muted]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!rendering) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [rendering]);

  async function render() {
    if (!support?.format) return;
    const { format } = support;
    const ctrl = new AbortController();
    abort.current = ctrl;
    onStart();
    setJob({ state: "rendering", progress: 0 });
    try {
      const blob = await exportVideo(storyboard, {
        format,
        scale,
        signal: ctrl.signal,
        onProgress: (progress) => setJob((j) => (j.state === "rendering" ? { state: "rendering", progress } : j)),
      });
      const name = `${slug(storyboard.meta.title)}.${format.container}`;
      download(blob, name);
      setJob({ state: "done", note: `Saved ${name} (${(blob.size / 1e6).toFixed(1)} MB) to your downloads.` });
    } catch (e) {
      if (ctrl.signal.aborted) setJob({ state: "idle" });
      else setJob({ state: "failed", note: e instanceof Error ? e.message : String(e) });
    }
  }

  const empty = storyboard.scenes.filter((s) => s.type === "framedClip" && (!s.mediaUrl || isMissing(s.mediaUrl))).length;
  const short = Math.min(width, height);
  const isMp4 = support?.format?.container !== "webm";
  return (
    <section aria-label="Export" className="space-y-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {rendering ? (
          <button type="button" className={button} onClick={() => abort.current?.abort()}>
            <X size={16} /> Cancel
          </button>
        ) : (
          <button
            type="button"
            disabled={!support?.format}
            onClick={render}
            className="inline-flex items-center gap-2 rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={16} /> {isMp4 ? "Render MP4" : "Render WebM"}
          </button>
        )}
        <select
          aria-label="Export size"
          disabled={rendering}
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          className="rounded-md border border-slate-700 bg-slate-800 px-2 py-2 text-sm text-slate-100"
        >
          <option value={1}>{short}p</option>
          <option value={2 / 3}>{Math.round((short * 2) / 3)}p, faster</option>
        </select>
        {support?.format && <span className="text-xs text-slate-400">{support.format.name}</span>}
        {rendering && (
          <div className="flex min-w-40 flex-1 items-center gap-2">
            <div
              role="progressbar"
              aria-label="Render progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(job.progress * 100)}
              className="h-2 flex-1 overflow-hidden rounded-full bg-slate-700"
            >
              <div className="h-full bg-amber-500" style={{ width: `${job.progress * 100}%` }} />
            </div>
            <span className="w-10 text-right text-sm tabular-nums text-slate-200">{Math.round(job.progress * 100)}%</span>
          </div>
        )}
      </div>
      {support && !support.format && (
        <div role="alert" className="rounded-md border border-red-500/60 bg-red-950/40 p-3 text-sm text-red-100">
          <p className="font-semibold">This browser cannot export video.</p>
          <p className="mt-1">
            The preview still works, and Export JSON saves your episode. To make the video, open this page in an up-to-date Chrome or Edge on a computer and import that file.
          </p>
          {support.problems.length > 0 && <p className="mt-1 text-xs text-red-200/80">{support.problems[0]}</p>}
        </div>
      )}
      <div aria-live="polite" className="text-sm">
        {job.state === "done" && <p className="text-emerald-300">{job.note}</p>}
        {job.state === "failed" && <p className="text-red-300">The render stopped: {job.note}</p>}
        {!rendering && empty > 0 && (
          <p className="text-amber-400">
            {empty === 1 ? "1 scene has" : `${empty} scenes have`} no clip yet and will show a placeholder.
          </p>
        )}
      </div>
      <p className="text-xs text-slate-500">
        Rendering happens in this tab, so keep it open. Your files are never uploaded. Remotion, the video engine, is told that a render ran on this site.
      </p>
    </section>
  );
}
