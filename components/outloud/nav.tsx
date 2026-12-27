"use client";
import { useSyncExternalStore } from "react";
// Where you are is kept in the browser's history, so that Back works. The address never changes (the router would put it back).
export type View = { at: "home" | "begin" | "door" | "setup" | "walk" | "scene" | "chapter" | "listen" | "questions" | "settings" | "notes"; id?: string; kind?: "scene" | "talk" | "find" };
const HOME: View = { at: "home" }; let now: View = HOME; const subs = new Set<() => void>(), tell = () => subs.forEach((f) => f());
if (typeof window !== "undefined") { now = (history.state?.ol as View) ?? HOME; if (now.at === "walk") now = HOME; addEventListener("popstate", (e) => { now = (e.state?.ol as View) ?? HOME; tell(); scrollTo(0, 0); }); }
export function go(v: View, instead = false) { now = v; history[instead ? "replaceState" : "pushState"]({ ...history.state, ol: v }, ""); tell(); scrollTo(0, 0); }
export const back = () => (history.state?.ol ? history.back() : go(HOME, true));
export const useView = () => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, () => now, () => HOME);
export const Bar = ({ to = "Your book", children }: { to?: string; children?: React.ReactNode }) => <div className="bar"><button className="plain" onClick={() => go(HOME)}>{to}</button><div className="ol-bar">{children}</div></div>;
export const n = (v: number) => v.toLocaleString("en-US");
export const plural = (v: number, one: string, many = `${one}s`) => `${n(v)} ${v === 1 ? one : many}`;
export async function clip(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok; } }
export function download(name: string, blob: Blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
/** A page to write on: it grows with the words. */
export function Page({ value, onChange, label, area, className = "" }: { value: string; onChange: (v: string) => void; label: string; area?: React.Ref<HTMLTextAreaElement>; className?: string }) {
  return <div className={`ol-page ${className}`} data-text={`${value}\n`}><textarea ref={area} value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} spellCheck autoCapitalize="sentences" /></div>;
}
