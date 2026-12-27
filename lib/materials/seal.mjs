// One file, locked with the 32 secret bytes inside key.enc. The slow passphrase step happens once, on key.enc.
const keyOf = (secret, use) => crypto.subtle.importKey("raw", secret, "AES-GCM", false, [use]);
export async function sealWith(secret, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyOf(secret, "encrypt"), bytes)), out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12); return out; }
export async function openWith(secret, bytes) { const b = new Uint8Array(bytes); return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await keyOf(secret, "decrypt"), b.slice(12))); }
