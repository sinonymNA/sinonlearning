// The plan for the AP World units still to be made, with the tools and lessons of a finished unit (Unit 7), kept locked in content/apwh-kit.enc
// because the lessons hold teacher notes and this repository is public. Opened with the teacher words (APWORLD_PASS or .apworld/pass).
//   node scripts/apwh-kit.mjs open <folder>    writes the files there and points their paths at that folder
//   node scripts/apwh-kit.mjs save <folder>    locks the folder's text files again (never pictures or finished documents)
import fs from "node:fs";
import path from "node:path";
import { lock, unlock } from "../lib/apworld/lock.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), KEPT = path.join(ROOT, "content/apwh-kit.enc"), PASS = path.join(ROOT, ".apworld/pass"), HERE = "@@KIT@@", KEEP = /\.(mjs|cjs|py|sh|css|txt|md)$|(^|\/)(dim|deck)\.json$/;
const [what, folder] = process.argv.slice(2), pass = (process.env.APWORLD_PASS ?? (fs.existsSync(PASS) ? fs.readFileSync(PASS, "utf8") : "")).trim();
if (!["open", "save"].includes(what) || !folder || !pass) { console.error(pass ? "open or save, and which folder?" : "No passphrase: set APWORLD_PASS or write it in .apworld/pass"); process.exit(1); }
const dir = path.resolve(folder);
if (what === "open") {
  const kit = await unlock(fs.readFileSync(KEPT), pass); if (!kit) { console.error("The passphrase does not open the kit"); process.exit(1); }
  for (const [f, text] of Object.entries(kit.files)) {
    const to = path.resolve(dir, f); if (!to.startsWith(dir + path.sep)) throw new Error(f);
    if (fs.existsSync(to)) { console.log("already there, left alone:", f); continue; }
    fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text.replaceAll(HERE, dir));
  }
  console.log(`${Object.keys(kit.files).length} files in ${dir}. Start with plan/AP_World_Blueprint.md`);
} else {
  const names = fs.readdirSync(dir, { recursive: true }).filter((f) => KEEP.test(f) && fs.statSync(path.join(dir, f)).isFile()).sort();
  if (!names.includes("plan/AP_World_Blueprint.md")) { console.error("This folder has no plan/AP_World_Blueprint.md"); process.exit(1); }
  const files = Object.fromEntries(names.map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8").replaceAll(dir, HERE)]));
  const shut = await lock({ files }, pass); if (Object.keys((await unlock(shut, pass))?.files ?? {}).length !== names.length) throw new Error("the kit does not open again");
  fs.writeFileSync(KEPT, shut); console.log(`${names.length} files locked, ${shut.length} bytes`);
}
