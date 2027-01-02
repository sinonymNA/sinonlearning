// The two codes. The team code opens the locked file in the browser; what goes to the server is only a proof made from the code, and the server keeps only a hash of the proof.
import { plainPass } from "../apworld/lock.mjs";
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""), enc = new TextEncoder();
export async function proofOf(code, role) { const k = await crypto.subtle.importKey("raw", enc.encode(plainPass(code)), "PBKDF2", false, ["deriveBits"]); return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(`next-lap:${role}`), iterations: 900000, hash: "SHA-256" }, k, 256)); }
export const hashOf = async (proof) => hex(await crypto.subtle.digest("SHA-256", enc.encode(String(proof))));
