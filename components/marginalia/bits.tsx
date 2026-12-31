"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Run } from "@/lib/marginalia/cite";
import { CLOTHS, type Cover } from "@/lib/marginalia/model";

export const Runs = ({ runs, links = true }: { runs: Run[]; links?: boolean }) => <>{runs.map((r, i) => (r.url && links ? <a key={i} href={r.url} target="_blank" rel="noreferrer noopener">{r.t}</a> : r.i ? <i key={i}>{r.t}</i> : <span key={i}>{r.t}</span>))}</>;
export const Bar = ({ value, label }: { value: number; label: string }) => <span className="mg-bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}><span style={{ transform: `scaleX(${Math.min(1, value / 100)})` }} /></span>;
/** A box over the page that closes with Escape, a click outside, or its own button. */
export function Box({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const d = useRef<HTMLDialogElement>(null); useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); return () => x.close(); }, []);
  return <dialog ref={d} className={`mg-box${wide ? " wide" : ""}`} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onPointerDown={(e) => { if (e.target === d.current) onClose(); }}><div className="mg-in"><header><h2>{title}</h2><button type="button" className="mg-x" onClick={onClose} aria-label="Close">×</button></header>{children}</div></dialog>;
}
export const Field = ({ label, value, set, hint, area, type, list }: { label: string; value: string; set: (v: string) => void; hint?: string; area?: number; type?: string; list?: string }) => <label className="mg-field"><span>{label}</span>{area ? <textarea rows={area} style={{ minHeight: `${area * 1.45 + 1.2}em` }} value={value} placeholder={hint} onChange={(e) => set(e.target.value)} /> : <input type={type ?? "text"} value={value} placeholder={hint} list={list} onChange={(e) => set(e.target.value)} />}</label>;
/** Asks once more in place, instead of a browser alert. */
export function Sure({ children, ask, onYes, className = "mg-link" }: { children: ReactNode; ask: string; onYes: () => void; className?: string }) { const [on, set] = useState(false); return on ? <span className="mg-sure"><span>{ask}</span><button type="button" className="mg-link" onClick={() => { set(false); onYes(); }}>Yes</button><button type="button" className="mg-link" onClick={() => set(false)}>No</button></span> : <button type="button" className={className} onClick={() => set(true)}>{children}</button>; }
const SHAPES: Record<string, ReactNode> = {
  rule: <><path d="M4 20h32M4 24h32" /><circle cx="20" cy="22" r="5" /></>, star: <path d="M20 4l3.6 12.4L36 20l-12.4 3.6L20 36l-3.6-12.4L4 20l12.4-3.6z" />, sun: <><circle cx="20" cy="20" r="7" /><path d="M20 3v6M20 31v6M3 20h6M31 20h6M8 8l4 4M28 28l4 4M32 8l-4 4M12 28l-4 4" /></>,
  laurel: <path d="M20 36C8 32 5 20 9 7M20 36c12-4 15-16 11-29M9 12c4 0 6 2 6 6-4 0-6-2-6-6zM8 21c4-1 7 1 8 5-4 1-7-1-8-5zM31 12c-4 0-6 2-6 6 4 0 6-2 6-6zM32 21c-4-1-7 1-8 5 4 1 7-1 8-5z" />, compass: <><circle cx="20" cy="20" r="16" /><path d="M20 7l4 13-4 13-4-13z" /></>, wave: <path d="M3 14c6-7 11 7 17 0s11 7 17 0M3 21c6-7 11 7 17 0s11 7 17 0M3 28c6-7 11 7 17 0s11 7 17 0" />,
};
export const MarkArt = ({ mark }: { mark: string }) => <svg viewBox="0 0 40 40" className="mg-mark" aria-hidden="true">{SHAPES[mark] ?? SHAPES.rule}</svg>;
const size = (title: string) => (title.length > 70 ? "xs" : title.length > 42 ? "s" : title.length > 22 ? "m" : "l");
export const Volume = ({ title, by, cover, foot }: { title: string; by: string; cover: Cover; foot?: string }) => <div className="mg-vol" data-size={size(title)} style={{ ["--cloth" as string]: CLOTHS[cover.cloth] }}><span className="t">{title}</span><MarkArt mark={cover.mark} /><span className="b">{by || foot}</span></div>;
/** A book on the shelf, as thick as its words. */
export const Spine = ({ title, words, cover, onClick, label }: { title: string; words: number; cover: Cover; onClick: () => void; label: string }) => { const w = Math.round(Math.min(74, 36 + Math.sqrt(words) * 0.36)), h = 214 + ((title.length * 7 + words) % 5) * 9, lines = title.length > 19 ? 2 : 1; return <button type="button" className="mg-spine" data-lines={lines} data-long={title.length > 38 || undefined} aria-label={label} title={title} onClick={onClick} style={{ width: lines === 2 ? Math.max(w, 52) : w, height: h, ["--cloth" as string]: CLOTHS[cover.cloth] }}><span>{title}</span></button>; };
export const saveFile = (name: string, data: BlobPart, type: string) => { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([data], { type })); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
