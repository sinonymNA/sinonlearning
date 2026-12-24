// The question bank is locked with the teacher's passphrase, because the code of this site can be read by anyone.
// AES-GCM with a key made from the passphrase (PBKDF2, slow on purpose). Works in the browser and in Node.
const ROUNDS = 900000, enc = new TextEncoder(), dec = new TextDecoder();
export const plainPass = (s) => s.normalize("NFKC").toLowerCase().trim().split(/[\s-]+/).join("-");
async function keyFrom(pass, salt) { const base = await crypto.subtle.importKey("raw", enc.encode(plainPass(pass)), "PBKDF2", false, ["deriveKey"]); return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ROUNDS, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function lock(data, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), small = await through(enc.encode(JSON.stringify(data)), new CompressionStream("gzip"));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(pass, salt), small)), out = new Uint8Array(28 + body.length);
  out.set(salt); out.set(iv, 16); out.set(body, 28); return out;
}
// The wrong passphrase gives null. A damaged file does too.
export async function unlock(bytes, pass) {
  const b = new Uint8Array(bytes);
  try { const small = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(16, 28) }, await keyFrom(pass, b.slice(0, 16)), b.slice(28)); return JSON.parse(dec.decode(await through(new Uint8Array(small), new DecompressionStream("gzip")))); } catch { return null; }
}
