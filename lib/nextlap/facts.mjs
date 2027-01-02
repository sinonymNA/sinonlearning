// What the team writes down together: a date somebody checked, a college coach's public work address, a link to a school's own sheet.
// Never anything about a student. Everything else a person types stays on their own phone. Pure.
const line = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
export const GROUPS = { all: "Whole team", sprint: "Sprints and hurdles", distance: "Distance", jump: "Jumps", throw: "Throws", multi: "Multi events", recruit: "Recruiting" };
const mail = (v) => { const s = line(v, 90).toLowerCase(); return /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) ? s : ""; };
const HOME = /@(gmail|yahoo|hotmail|outlook|icloud|aol|live|msn|proton(mail)?|me)\./;
const link = (v) => { try { const u = new URL(/^https?:/i.test(String(v).trim()) ? String(v).trim() : `https://${String(v).trim()}`); return /^https?:$/.test(u.protocol) && u.hostname.includes(".") && u.href.length < 400 ? u.href : ""; } catch { return ""; } };
/** A clean entry, or a sentence that says what is wrong with it. */
export function clean(x) {
  const kind = x?.kind, ref = line(x?.ref, 60), b = x?.body ?? {};
  if (!/^[a-z0-9-]{1,60}$/.test(ref)) return { error: "That entry has no place to go." };
  if (kind === "check") return { kind, ref, body: { ok: b.ok !== false, ...(/^\d{4}-\d\d-\d\d$/.test(b.d) ? { d: b.d } : {}) } };
  if (kind === "coach") { if (!/^\d{6}$/.test(ref)) return { error: "Pick the school first." }; const name = line(b.name, 60), email = mail(b.email); if (name.length < 3) return { error: "Type the coach’s name." }; if (!email) return { error: "That email address doesn’t look right." }; if (HOME.test(email)) return { error: "Use the coach’s work address from the school’s site, not a personal one." }; return { kind, ref, body: { name, email, title: line(b.title, 70), g: GROUPS[b.g] ? b.g : "all" } }; }
  if (kind === "sheet") { const url = link(b.url), y = Math.round(+b.y); if (!/^\d{6}$/.test(ref)) return { error: "Pick the school first." }; if (!url) return { error: "Paste the whole link." }; return { kind, ref, body: { url, ...(y > 2009 && y < 2100 ? { y } : {}) } }; }
  return { error: "That kind of entry isn’t known here." };
}
export const keyOf = (e) => (e.kind === "coach" ? `coach:${e.ref}:${e.body.email}` : `${e.kind}:${e.ref}`);
