// Copies the HD voice runtime (onnx runtime WebAssembly + Piper phonemizer) out of node_modules into public/pacer-hd/, so the site serves them itself
// instead of the browser fetching them from cdnjs and jsdelivr. Runs before dev and build (see package.json); the output is not committed.
import fs from "node:fs";
const jobs = [
  ["node_modules/onnxruntime-web/dist/ort-wasm-simd.wasm", "public/pacer-hd/ort/ort-wasm-simd.wasm"],
  ["node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm", "public/pacer-hd/ort/ort-wasm-simd-threaded.wasm"],
  ["node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.wasm", "public/pacer-hd/piper_phonemize.wasm"],
  ["node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.data", "public/pacer-hd/piper_phonemize.data"],
  // Movy's narrator (Kokoro, Apache 2.0): its reader, the runtime of exactly the version it was built with, and the voices in src/studio/readers.ts
  ["node_modules/kokoro-js/dist/kokoro.web.js", "public/studio-voice/kokoro.js"],
  ["node_modules/@huggingface/transformers/dist/transformers.min.js", "public/studio-voice/transformers.js"], // Out Loud: turns talking into words
  ["node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs", "public/studio-voice/ort-wasm-simd-threaded.jsep.mjs"],
  ["node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm", "public/studio-voice/ort-wasm-simd-threaded.jsep.wasm"],
  ...["af_heart", "af_bella", "bf_emma", "af_nicole", "af_sarah", "af_aoede", "af_kore", "am_michael", "am_fenrir", "am_puck", "bm_george", "bm_fable"].map((v) => [`node_modules/kokoro-js/voices/${v}.bin`, `public/studio-voice/voices/${v}.bin`]),
];
let ok = 0;
for (const [from, to] of jobs) {
  if (!fs.existsSync(from)) { console.warn(`copy-hd-assets: ${from} is missing (run npm install); a voice will not load`); continue; }
  fs.mkdirSync(to.replace(/\/[^/]+$/, ""), { recursive: true });
  if (!fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(from).size) fs.copyFileSync(from, to); ok++;
}
console.log(`copy-hd-assets: ${ok}/${jobs.length} files ready in public/pacer-hd and public/studio-voice`);
