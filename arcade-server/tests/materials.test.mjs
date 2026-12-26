import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { UNITS, courseOf, nameOf } from "../../lib/materials/catalog.mjs";
import { openWith, sealWith } from "../../lib/materials/seal.mjs";
const DIR = "public/materials", index = JSON.parse(fs.readFileSync("lib/materials/index.json", "utf8"));

test("every unit has its files, and the sizes shown are the real ones", () => {
  assert.deepEqual(Object.keys(index), UNITS.map((u) => u.id));
  for (const u of UNITS) { assert.ok(courseOf(u) && nameOf(u, "packet")); assert.ok(fs.existsSync(`${DIR}/${u.id}.webp`)); const k = index[u.id]; for (const need of ["teacher.pdf", "teacher.docx", "notes.pdf"]) assert.ok(k.teach[need], `${u.id} ${need}`); for (const need of ["slides.pdf", "packet.pdf", "packet.docx"]) assert.ok(k.files[need], `${u.id} ${need}`);
    for (const [f, size] of Object.entries(k.files)) assert.equal(fs.statSync(`${DIR}/${u.id}-${f}`).size, size); for (const [f, size] of Object.entries(k.teach)) assert.equal(fs.statSync(`${DIR}/t/${u.id}-${f}.enc`).size, size + 28);
    assert.ok(k.lessons.length >= (u.days ? 4 : 7) && k.lessons.every((l, i) => l.title && l.page <= k.slides && (!i || l.page > k.lessons[i - 1].page))); }
});
test("nothing for teachers lies open", () => {
  for (const f of fs.readdirSync(DIR)) if (/\.(pdf|docx)$/.test(f)) assert.match(f, /-(slides|packet|extra)\.(pdf|docx)$/, f);
  for (const f of fs.readdirSync(`${DIR}/t`)) { assert.match(f, /\.enc$/); const head = fs.readFileSync(`${DIR}/t/${f}`).subarray(0, 4).toString("latin1"); assert.ok(!head.startsWith("%PDF") && !head.startsWith("PK"), f); }
  assert.ok(!/claude\.ai|secret/.test(JSON.stringify(index)));
});
test("a sealed file opens with its key and with no other", async () => {
  const a = crypto.getRandomValues(new Uint8Array(32)), b = crypto.getRandomValues(new Uint8Array(32)), shut = await sealWith(a, new TextEncoder().encode("answers")); assert.equal(new TextDecoder().decode(await openWith(a, shut)), "answers"); await assert.rejects(openWith(b, shut));
});
