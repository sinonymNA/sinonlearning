// Four-digit return codes and the failed-attempt throttle. Pure logic: the database supplies the atomic "insert if free" and the clock.
export const CODE_SPACE = 10000;
export const formatCode = (n) => String(n).padStart(4, "0");
/** Accepts "0427", " 0427 ", "04 27" and "04-27"; anything else (including 3 or 5 digits) is not a code. */
export const normalizeCode = (s) => { const t = String(s ?? "").replace(/[\s-]/g, ""); return /^\d{4}$/.test(t) ? t : null; };
export class CodeSpaceExhausted extends Error { constructor() { super("All four-digit codes for this class link are in use."); this.name = "CodeSpaceExhausted"; } }

/**
 * Reserve an unused code. tryReserve(code) must be atomic (a unique index in the database) and return true only if THIS call got the code.
 * Strategy: a number of random tries (fast while the space is empty), then a sweep through the codes still free in random order, so a nearly full
 * space still works. When no free code exists the error is explicit and the caller shows a clear message instead of looping.
 */
export async function reserveCode({ randomInt, tryReserve, listFree, maxRandomTries = 25 }) {
  for (let i = 0; i < maxRandomTries; i++) { const code = formatCode(randomInt(0, CODE_SPACE)); if (await tryReserve(code)) return code; }
  const free = await listFree(); if (!free.length) throw new CodeSpaceExhausted();
  const order = free.slice(); for (let i = order.length - 1; i > 0; i--) { const j = randomInt(0, i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  for (const code of order) if (await tryReserve(code)) return code; // another request may take some while we sweep; a free one is almost always left
  const again = await listFree(); if (!again.length) throw new CodeSpaceExhausted(); throw new Error("Could not reserve a code; try again.");
}

// ---- throttle for code lookups ----
export const THROTTLE = {
  window: 15 * 60 * 1000,       // failures are counted over this window
  maxFails: 5,                  // per source (hashed address + class link)
  lockMs: 15 * 60 * 1000,       // first lockout
  longLockMs: 60 * 60 * 1000,   // after a second lockout in a day
  globalMaxFails: 120,          // across everyone for one class link, per window
  globalLockMs: 2 * 60 * 1000,
};
/** rec: { fails, windowStart, lockedUntil, lockouts }. Returns { allowed, retryAfterSec }. */
export function throttleCheck(rec, now) { if (rec && rec.lockedUntil > now) return { allowed: false, retryAfterSec: Math.ceil((rec.lockedUntil - now) / 1000) }; return { allowed: true, retryAfterSec: 0 }; }
export function throttleFail(rec, now, { max = THROTTLE.maxFails, lockMs = THROTTLE.lockMs, longLockMs = THROTTLE.longLockMs } = {}) {
  let r = rec ? { ...rec } : { fails: 0, windowStart: now, lockedUntil: 0, lockouts: 0 };
  if (now - r.windowStart > THROTTLE.window) r = { ...r, fails: 0, windowStart: now };
  r.fails += 1;
  if (r.fails >= max) { r.lockouts = (r.lockouts || 0) + 1; r.lockedUntil = now + (r.lockouts >= 2 ? longLockMs : lockMs); r.fails = 0; r.windowStart = now; }
  return r;
}
export const throttleSucceed = (rec) => (rec ? { ...rec, fails: 0 } : rec);
/** The error a student sees for a wrong, expired, unknown or locked-out code. It never says which. */
export const GENERIC_LOOKUP_ERROR = "We could not open that code. Check the four digits and the class link, then try again in a moment.";

// ---- names: students type a short name or ID instead of logging in ----
/** What a student typed, cleaned for storage: letters, numbers, spaces and . ' - only, 2 to 24 characters. Returns null if unusable. */
export function cleanName(s) { const t = String(s ?? "").normalize("NFKC").replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 24); return t.length >= 2 ? t : null; }
/** The comparison key for "is this the same name": case, spacing and punctuation are ignored. */
export const nameKey = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const cleanPeriod = (s) => String(s ?? "").normalize("NFKC").replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 12);
