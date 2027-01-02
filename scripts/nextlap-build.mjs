// Locks the team's file: node scripts/nextlap-build.mjs        (reads .nextlap/, which git never sees)
//   .nextlap/codes.json  {"team": "...", "coach": "..."}      .nextlap/home.json  {"name", "short", "la", "lo"}      .nextlap/money.mjs  the scholarships and the list of things to tick
// Writes public/nextlap/team.enc (opens with the team code) and lib/nextlap/hashes.json (what the server compares with).
// node scripts/nextlap-build.mjs open    writes .nextlap/opened.json from the locked file, for a new computer (needs codes.json)
import { readFileSync, writeFileSync } from "node:fs";
import { lock, unlock } from "../lib/apworld/lock.mjs";
import { proofOf, hashOf } from "../lib/nextlap/gate.mjs";
const at = (p) => new URL(`../${p}`, import.meta.url), json = (p) => JSON.parse(readFileSync(at(p), "utf8")), codes = json(".nextlap/codes.json");
if (process.argv[2] === "open") { const d = await unlock(readFileSync(at("public/nextlap/team.enc")), codes.team); if (!d) throw new Error("The team code does not open the file."); writeFileSync(at(".nextlap/opened.json"), JSON.stringify(d, null, 1)); console.log("opened", d.money.length, "scholarships"); process.exit(); }
const { MONEY, ASK } = await import("../.nextlap/money.mjs"), known = new Set(ASK.flatMap((g) => g[1].map((x) => x[0]))), ids = new Set();
for (const m of MONEY) { for (const t of [...m.must, ...(m.any ?? [])]) if (!known.has(t)) throw new Error(`${m.n}: nobody can tick ${t}`); if (ids.has(m.id)) throw new Error(`two of ${m.id}`); ids.add(m.id); if (!m.d && !m.dn) throw new Error(`${m.n} has no date and no note about it`); if (m.st === "ask" && !m.why) throw new Error(`${m.n} needs a reason to check`); if (!["own", "ask"].includes(m.st)) throw new Error(m.n); }
writeFileSync(at("public/nextlap/team.enc"), await lock({ v: new Date().toISOString().slice(0, 10), home: json(".nextlap/home.json"), money: MONEY, ask: ASK }, codes.team));
writeFileSync(at("lib/nextlap/hashes.json"), JSON.stringify({ team: await hashOf(await proofOf(codes.team, "team")), coach: await hashOf(await proofOf(codes.coach, "coach")) }) + "\n");
console.log(MONEY.length, "scholarships locked");
