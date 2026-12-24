// The AP World bank, from the written units to the locked file the site serves.
//
//   node scripts/apworld-build.mjs --keep     lock the written units into content/apworld.enc (safe to commit)
//   node scripts/apworld-build.mjs --open     put the written units back into .apworld/ from that file
//   node scripts/apworld-build.mjs            check every unit and build public/apworld/bank.enc
//
// The passphrase comes from APWORLD_PASS or from the file .apworld/pass, which is never committed:
// this repository is public, and the bank holds the answers.
import fs from "node:fs";
import path from "node:path";
import { lock, unlock } from "../lib/apworld/lock.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), WORK = path.join(ROOT, ".apworld"), KEPT = path.join(ROOT, "content/apworld.enc");
const pass = (process.env.APWORLD_PASS ?? (fs.existsSync(path.join(WORK, "pass")) ? fs.readFileSync(path.join(WORK, "pass"), "utf8") : "")).trim();
if (!pass) { console.error("No passphrase: set APWORLD_PASS or write it in .apworld/pass"); process.exit(1); }
const arg = process.argv[2];

if (arg === "--open") {
  const files = await unlock(fs.readFileSync(KEPT), pass); if (!files) { console.error("That passphrase does not open it."); process.exit(1); }
  fs.mkdirSync(WORK, { recursive: true });
  for (const [name, text] of Object.entries(files)) { const to = path.join(WORK, path.basename(name)); if (fs.existsSync(to) && fs.readFileSync(to, "utf8") !== text) { console.log(`${name} is here already and differs: written beside it as ${name}.kept`); fs.writeFileSync(`${to}.kept`, text); } else fs.writeFileSync(to, text); }
  console.log("opened", Object.keys(files).join(" ")); process.exit(0);
}
const kept = () => Object.fromEntries(fs.readdirSync(WORK).filter((f) => /^(u\d\.txt|sources\.json)$/.test(f)).sort().map((f) => [f, fs.readFileSync(path.join(WORK, f), "utf8")]));
if (arg === "--keep") {
  const bytes = await lock(kept(), pass); fs.mkdirSync(path.dirname(KEPT), { recursive: true }); fs.writeFileSync(KEPT, bytes);
  const back = await unlock(fs.readFileSync(KEPT), pass); if (JSON.stringify(back) !== JSON.stringify(kept())) throw new Error("it does not open again as it was");
  console.log("kept", Object.keys(back).join(" "), bytes.length, "bytes"); process.exit(0);
}
