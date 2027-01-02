// An athlete's card, packed into the part of a link after the #, which browsers never send to a server. It holds what a coach needs and nothing a student ticked about themselves. Scholarships travel as a date and a state, never a name, because a name can tell what somebody ticked.
const url64 = (b) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }, un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const through = async (b, t) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").slice(0, n);
export const cardOf = (me, money, now) => ({ v: 1, name: me.name, sex: me.sex, grad: me.grad, marks: me.marks, lead: me.lead, film: me.film, gpa: me.gpa, major: me.major, schools: Object.fromEntries(Object.entries(me.schools).map(([k, t]) => [k, [t.st, t.on]])), money: Object.entries(me.money).filter(([, s]) => s !== "no").map(([id, s]) => [s, money.find((m) => m.id === id)?.d ?? null]), on: now });
export const pack = async (c) => url64(await through(new TextEncoder().encode(JSON.stringify(c)), new CompressionStream("deflate-raw")));
/** Anybody can make a link, so every part is checked before it is kept. */
export async function unpack(s) {
  try {
    if (s.length > 20000) return null; const c = JSON.parse(new TextDecoder().decode(await through(un64(s), new DecompressionStream("deflate-raw")))); if (c?.v !== 1 || !txt(c.name, 60).trim()) return null;
    const marks = {}; for (const [k, v] of Object.entries(c.marks ?? {})) if (/^[A-Z0-9]{2,5}$/.test(k) && typeof v === "number" && v > 0 && v < 10000) marks[k] = v;
    const schools = {}; for (const [k, t] of Object.entries(c.schools ?? {}).slice(0, 200)) if (/^\d{6}$/.test(k) && ["saved", "wrote", "replied", "visit", "done"].includes(t?.[0])) schools[k] = { st: t[0], on: /^\d{4}-\d\d-\d\d$/.test(t[1]) ? t[1] : "" };
    return { name: txt(c.name, 60).trim(), sex: c.sex === "w" ? "w" : "m", grad: +c.grad > 2020 && +c.grad < 2100 ? +c.grad : 0, marks, lead: marks[c.lead] !== undefined ? c.lead : "", film: /^https?:\/\//.test(c.film) ? txt(c.film, 300) : "", gpa: txt(c.gpa, 6), major: txt(c.major, 60), schools, money: (Array.isArray(c.money) ? c.money : []).slice(0, 150).map((m) => ({ st: ["todo", "sent", "won"].includes(m?.[0]) ? m[0] : "todo", d: /^\d{4}-\d\d-\d\d$/.test(m?.[1]) ? m[1] : null })), on: /^\d{4}-\d\d-\d\d$/.test(c.on) ? c.on : "" };
  } catch { return null; }
}
