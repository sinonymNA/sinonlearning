/* eslint-disable @typescript-eslint/no-explicit-any */
export type ApiResult = { ok: boolean; status: number; data: any };
/** POST one action. A network failure returns status 0 so callers can retry; nothing here throws. */
export async function api(slug: string, action: string, body: Record<string, unknown> = {}): Promise<ApiResult> {
  try {
    const res = await fetch(`/api/final-review/${encodeURIComponent(slug)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...body }), credentials: "same-origin", cache: "no-store" });
    let data: any = null; try { data = await res.json(); } catch { /* empty body */ }
    return { ok: res.ok, status: res.status, data };
  } catch { return { ok: false, status: 0, data: null }; }
}
export const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`);
export const OUTCOME: Record<string, string> = { correct: "Correct", partial: "Partly correct", incorrect: "Missed", blank: "Skipped" };
export const STATUS_STYLE: Record<string, string> = {
  recommended: "bg-amber-100 text-amber-900 border-amber-300", in_progress: "bg-sky-100 text-sky-900 border-sky-300", needs_practice: "bg-rose-100 text-rose-900 border-rose-300",
  with_support: "bg-teal-100 text-teal-900 border-teal-300", independent: "bg-emerald-100 text-emerald-900 border-emerald-400", secure_limited: "bg-cream-100 text-navy-800 border-navy-900/20", library: "bg-cream-100 text-navy-800 border-navy-900/20",
};
export const STATUS_ICON: Record<string, string> = { recommended: "★", in_progress: "…", needs_practice: "!", with_support: "◐", independent: "✓", secure_limited: "·", library: "·" };
