// Public library check for Pacer. Needs the app running WITH a database:
//   DATABASE_URL=postgres://postgres:pw@localhost:5432/sinon npx next dev -p 3211
// Usage: node scripts/pacer-public-e2e.mjs [--url http://localhost:3211]
import { chromium, request } from "playwright";
import fs from "node:fs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg("url", "http://localhost:3211");
const errors = [], ok = [], check = (c, m) => (c ? ok : errors).push((c ? "" : "FAIL ") + m);
const stamp = Date.now(), pw = "correct-horse-1", H = { origin: URL_ };
const WORDS = "river stone morning window quiet garden bridge lantern harvest silver paper candle mountain whisper ladder meadow".split(" ");
const title = `Public Test ${stamp}`;
const text = title + "\n\n" + Array.from({ length: 30 }, (_, p) => Array.from({ length: 60 }, (_, i) => WORDS[(p * 5 + i * 3) % WORDS.length]).join(" ") + ".").join("\n\n");
fs.mkdirSync("/tmp/pacer-public", { recursive: true }); const fileTitle = `sharedbook${stamp}`; fs.writeFileSync(`/tmp/pacer-public/${fileTitle}.txt`, text);
const bookJson = (id) => ({ id, title, author: "Test Author", added: Date.now(), chapters: [{ title: "One", paras: [{ text: "river stone morning window quiet garden bridge lantern.", kind: "p" }] }] });
const put = (ctx, id, hdr = {}, body = bookJson(id)) => ctx.request.put(`${URL_}/api/pacer/public/${id}`, { data: JSON.stringify(body), headers: { ...H, "content-type": "application/json", ...hdr } });
const good = { "x-pacer-license": "public-domain", "x-pacer-source": encodeURIComponent("gutenberg.org/ebooks/1"), "x-pacer-attest": "yes" };
const signup = (ctx, role) => ctx.request.post(URL_ + "/api/margins/auth/signup", { data: { email: `${role}${stamp}@example.com`, password: pw, name: `${role} tester`, role }, headers: H });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const anon = await browser.newContext(), teach = await browser.newContext(), stud = await browser.newContext();
const id = "pubtest" + String(stamp).slice(-8);
const list = async (ctx) => (await (await ctx.request.get(URL_ + "/api/pacer/public")).json());

// signed out
check((await list(anon)).books.every((b) => b.id !== id), "anon: shelf does not have the test book yet");
check((await put(anon, id, good)).status() === 401, "anon: cannot add (401)");
check((await anon.request.delete(`${URL_}/api/pacer/public/x`, { headers: H })).status() === 401, "anon: cannot remove (401)");
// student
check((await signup(stud, "student")).ok(), "student signed up"); check((await put(stud, id, good)).status() === 403, "student: cannot add (403)");
// teacher
check((await signup(teach, "teacher")).ok(), "teacher signed up");
check((await put(teach, id, { ...good, "x-pacer-license": "" })).status() === 400, "teacher: licence is required");
check((await put(teach, id, { ...good, "x-pacer-license": "bought-it" })).status() === 400, "teacher: licence must be a known one");
check((await put(teach, id, { ...good, "x-pacer-source": "" })).status() === 400, "teacher: source is required");
check((await put(teach, id, { ...good, "x-pacer-attest": "no" })).status() === 400, "teacher: attestation is required");
check((await put(teach, id, good, bookJson("othr" + id))).status() === 400, "teacher: id mismatch refused");
check((await teach.request.put(`${URL_}/api/pacer/public/${id}`, { data: "{}", headers: { ...H, ...good } })).status() === 400, "teacher: junk body refused");
check((await teach.request.put(`${URL_}/api/pacer/public/${id}`, { data: JSON.stringify(bookJson(id)), headers: { ...good, origin: "https://evil.example", "sec-fetch-site": "cross-site" } })).status() === 403, "teacher: cross-site write refused");
check((await put(teach, id, good)).ok(), "teacher: adds a book with licence + source + attestation");
// anyone can read
{ const l = await list(anon); const b = l.books.find((x) => x.id === id); check(!!b && b.license === "public-domain" && !("by" in b) && !("reported" in b), "anon: sees the book, without uploader details");
  const r = await anon.request.get(`${URL_}/api/pacer/public/${id}`); check(r.ok() && (await r.json()).chapters.length === 1, "anon: can download the book text"); }
// report -> hidden from the public, visible to teachers, restorable
check((await anon.request.post(`${URL_}/api/pacer/public/${id}/report`, { headers: H })).ok(), "anon: can report a book");
check((await list(anon)).books.every((b) => b.id !== id), "reported: gone from the public shelf");
check((await anon.request.get(`${URL_}/api/pacer/public/${id}`)).status() === 404, "reported: text is not served to the public");
{ const t = (await list(teach)).books.find((b) => b.id === id); check(!!t && t.reported === true, "reported: teacher still sees it, marked"); }
check((await anon.request.patch(`${URL_}/api/pacer/public/${id}`, { headers: H })).status() === 401, "anon: cannot restore");
check((await teach.request.patch(`${URL_}/api/pacer/public/${id}`, { headers: H })).ok(), "teacher: restores it");
check((await list(anon)).books.some((b) => b.id === id), "restored: public again");

// browser: a signed-out reader opens it from the shelf
{
  const p = await anon.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
  await p.goto(URL_ + "/pacer", { waitUntil: "networkidle" });
  check(await p.locator('section[aria-label="Public library"]').count() === 1, "browser: public library section shows for a signed-out reader");
  check(await p.getByText("Share a book with everyone").count() === 0, "browser: no share panel for a signed-out reader");
  await p.locator(".pc-pubbook", { hasText: title }).getByRole("button", { name: "Read" }).click();
  await p.waitForSelector(".pc-reader, [class*=pc-read]", { timeout: 15000 }).catch(() => undefined);
  check(((await p.locator(".pc-page").first().textContent().catch(() => "")) || "").includes("river stone morning"), "browser: the public book opens in the reader");
  check(errs.length === 0, "browser: no console errors" + (errs.length ? " " + errs[0] : ""));
  await p.close();
}
// browser: a teacher shares a file from their own device
{
  const p = await teach.newPage(); await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(URL_ + "/pacer", { waitUntil: "networkidle" });
  await p.locator('input[type=file]').first().setInputFiles(`/tmp/pacer-public/${fileTitle}.txt`);
  await p.waitForSelector(".pc-reader, [class*=pc-read]", { timeout: 15000 }).catch(() => undefined);
  await p.goBack().catch(() => undefined); await p.goto(URL_ + "/pacer", { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Share a book with everyone" }).click();
  const send = p.getByRole("button", { name: "Share to the public library" }); check(await send.isDisabled(), "teacher UI: share button disabled until everything is filled in");
  const sels = p.locator(".pc-pubform select"); await sels.nth(0).selectOption({ index: 1 }); await sels.nth(1).selectOption("own"); await p.locator(".pc-pubform input").first().fill("I wrote this test");
  check(await send.isDisabled(), "teacher UI: still disabled without the attestation"); await p.locator(".pc-pubform input[type=checkbox]").check();
  check(await send.isEnabled(), "teacher UI: enabled when complete"); await send.click(); await p.waitForTimeout(1500);
  check((await list(anon)).books.some((b) => b.title === fileTitle && b.license === "own"), "teacher UI: the shared book is on the public shelf");
  check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "teacher UI: no sideways scroll at phone size");
  await p.screenshot({ path: "/tmp/pacer-public/teacher.png", fullPage: true }); await p.close();
}
// remove
for (const b of (await list(teach)).books.filter((b) => b.title === title || b.title === fileTitle)) check((await teach.request.delete(`${URL_}/api/pacer/public/${b.id}`, { headers: H })).ok(), "teacher: removes " + b.id);
check((await list(anon)).books.every((b) => b.title !== title && b.title !== fileTitle), "removed: shelf is clean");
await browser.close(); console.log(ok.length + " checks passed"); if (errors.length) { console.log(errors.join("\n")); process.exit(1); }
