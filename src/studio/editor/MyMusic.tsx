// One piece of music for every film: chosen once, kept on this device, and
// already playing under whatever is made next.
import { useState } from "react";
import { Music } from "lucide-react";
import { addMedia, isMissing, refOf } from "../media";
import type { Storyboard } from "../schema";
import { FileButton, note, warn } from "./fields";

type Mine = { url: string; name: string };
const KEY = "movy:music";
export const myMusic = (): Mine | null => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as Mine | null; return x && typeof x.url === "string" && typeof x.name === "string" ? x : null; } catch { return null; } };
export const keepMusic = (m: Mine | null) => { try { if (m) localStorage.setItem(KEY, JSON.stringify(m)); else localStorage.removeItem(KEY); } catch { /* it is only for this film, then */ } };
// The film with that music under it, if there is some and it is still here.
export const withMyMusic = (sb: Storyboard): Storyboard => { const m = myMusic(); return m && !isMissing(m.url) ? { ...sb, meta: { ...sb.meta, musicUrl: m.url, musicName: m.name } } : sb; };

export function MyMusic() {
  const [mine, setMine] = useState(myMusic), [bad, setBad] = useState("");
  const set = (m: Mine | null) => { keepMusic(m); setMine(m); };
  async function take(f: File) { setBad(""); try { const m = await addMedia(f, f.name); set({ url: refOf(m), name: m.name }); } catch (e) { setBad((e as Error).message); } }
  return (
    <div>
      <p className="mb-2 text-[15px] font-semibold">Your music, under every film</p>
      <div className="flex flex-wrap items-center gap-3">
        <FileButton label="Choose my music" accept="audio/*" onFiles={(f) => void take(f[0])}><Music size={15} /> {mine ? "Change it" : "Choose a sound file"}</FileButton>
        {mine && <button type="button" className="min-h-11 cursor-pointer text-[14px] font-bold underline underline-offset-4" onClick={() => set(null)}>Go back to Movy’s music</button>}
      </div>
      {mine && <p className={`${isMissing(mine.url) ? warn : note} mt-2`}>{isMissing(mine.url) ? `${mine.name} is not in this browser any more. Choose it again.` : `${mine.name} plays under every new film.`}</p>}
      {bad && <p role="alert" className={`${warn} mt-2`}>{bad}</p>}
      <p className={`${note} mt-2`}>Use music you have the right to publish. For a song from TikTok, YouTube or Instagram, post the film with its music off and add the song in that app.</p>
    </div>
  );
}
