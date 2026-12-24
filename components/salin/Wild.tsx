"use client";
import { useEffect, useState } from "react";
import { WORDS, wordOf } from "../../lib/salin/course.mjs";
import { dice, knows, mix } from "../../lib/salin/engine.mjs";
import { WILD } from "../../lib/salin/wild.mjs";
import { Wave } from "./Day";
import type { Go, Store } from "./Salin";
import { play } from "./sound";

/** Real people reading real sentences. Nobody slowed down for you, and you only have to catch what you know. */
export default function Wild({ store, go }: { store: Store; go: Go }) {
  const [list] = useState(() => { const known = (c: (typeof WILD)[number]) => c.has.filter((id) => knows(store, id)).length; return [...WILD].sort((a, b) => known(b) - known(a)); });
  const [i, setI] = useState(0), [got, setGot] = useState<string[]>([]), [told, setTold] = useState(false), c = list[i];
  const [bags] = useState(() => { const roll = dice((Date.now() & 0xffffff) + 1); return list.map((x) => mix([...x.has, ...(mix(WORDS.filter((w) => !x.has.includes(w.id) && !x.tl.toLowerCase().includes(w.tl.toLowerCase()) && w.tl.length > 3), roll) as typeof WORDS).slice(0, 6 - x.has.length).map((w) => w.id)], roll) as string[]); });
  useEffect(() => { if (i) void play(c.id); }, [i, c]);
  const right = got.filter((g) => c.has.includes(g)).length;
  return (
    <div className="ask" key={c.id}><p className="lead">{i + 1} of {list.length}</p><h1 className="less">{told ? `You caught ${right} of ${c.has.length}` : "Catch the words you know"}</h1>{i === 0 && !told && <p className="lead">These are real people reading, not computer voices, and most of it will fly past. {c.has.length} of the six words below are in there.</p>}
      <button type="button" className="ear" aria-label="Play it" onClick={() => play(c.id)}><Wave /></button><button type="button" className="plain" onClick={() => play(c.id, undefined, 0.7)}>Slower</button>
      <div className="opts three">{bags[i].map((id) => <button key={id} type="button" lang="tl" aria-pressed={got.includes(id)} className={told ? (c.has.includes(id) ? "yes" : got.includes(id) ? "no" : "dim") : got.includes(id) ? "held" : ""} onClick={() => { if (!told) setGot(got.includes(id) ? got.filter((g) => g !== id) : [...got, id]); }}>{wordOf(id)!.tl}</button>)}</div>
      {told && <div className="spoken"><p lang="tl">{c.tl.split(" ").map((t, k) => { const id = t.toLowerCase().replace(/[^a-z-]/g, ""); return <span key={k} className={c.has.includes(id) ? "lit hit" : ""}>{t} </span>; })}</p><p className="lead small">{c.en}</p></div>}
      <div className="slotted">{told ? <button type="button" onClick={() => { if (i + 1 < list.length) { setGot([]); setTold(false); setI(i + 1); } else go("home"); }}>{i + 1 < list.length ? "Another" : "Done"}</button> : <button type="button" disabled={!got.length} onClick={() => setTold(true)}>That&rsquo;s what I heard</button>}</div></div>
  );
}
