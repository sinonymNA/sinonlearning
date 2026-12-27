"use client";
import { useState } from "react";
import { DAYS, WORDS } from "../../lib/salin/course.mjs";
import { GAPS, dueNow, knows, tidy, verdict } from "../../lib/salin/engine.mjs";
import { LEGS, dropWord, nextStop } from "../../lib/salin/road.mjs";
import { today, type Go, type Store } from "./Salin";
import { play } from "./sound";

/** Every word, how well it is holding, and the test of whether the pour works on you. */
export default function Words({ store, save, go }: { store: Store; save: (f: (s: Store) => Store) => void; go: Go }) {
  const here = nextStop(store)?.leg ?? 6, have = [...WORDS, ...store.mine].filter((w) => store.words[w.id as keyof typeof store.words]), sure = have.filter((w) => knows(store, w.id)).length, due = dueNow(store, today()).length, v = verdict(store.tally), [sureAsk, setSureAsk] = useState(false), [open, setOpen] = useState("");
  const box = (id: string) => (store.words as Record<string, { box: number }>)[id]?.box ?? 0;
  return (
    <div className="kept"><h1>{have.length ? `${sure} ${sure === 1 ? "word is" : "words are"} yours` : "No words yet"}</h1>
      <p className="lead">{have.length ? due ? `${due} ${due === 1 ? "is" : "are"} ready to be looked back at. The bar fills each time you remember one after a longer gap.` : "Nothing to look back at today. The bar fills each time you remember one after a longer gap." : "They arrive eight at a time. Tap any word to hear it."}</p>
      <div className="doors left"><button type="button" onClick={() => go(due ? "back" : "road")}>{due ? "Look back" : "The road"}</button></div>
      {store.mine.length > 0 && <section><h3>Words you brought back yourself</h3><ul>{[...store.mine].reverse().map((w) => <li key={w.id}><button type="button" aria-label={open === w.id ? `Forget ${w.tl}` : `${w.tl}, ${w.en}`} onClick={() => { if (open === w.id) { save((s) => dropWord(s, w.id) as Store); setOpen(""); } else setOpen(w.id); }}><b lang="tl">{w.tl}</b><span>{open === w.id ? "Tap again to forget it" : w.en}</span><i className="bar7"><i style={{ width: `${(box(w.id) / (GAPS.length - 1)) * 100}%` }} /></i></button></li>)}</ul></section>}
      {LEGS.slice(0, 6).map((l) => <details key={l.n} className="leg3" open={l.n === Math.min(6, here)}><summary>{l.place}<span>{l.title}</span></summary>{DAYS.filter((d) => d.leg === l.n).map((d) => <section key={d.n}><h3>Day {d.n}. {d.title}</h3><ul>{WORDS.filter((w) => w.day === d.n).map((w) => <li key={w.id}><button type="button" onClick={() => play(`w-${w.id}`)}><b lang="tl">{w.tl}</b><span>{w.en}{w.forms && <small lang="tl">{w.forms.slice(1).join(", ")}</small>}</span><i className="bar7" aria-label={`Remembered ${box(w.id)} times in a row`}><i style={{ width: `${(box(w.id) / (GAPS.length - 1)) * 100}%` }} /></i></button></li>)}</ul></section>)}</details>)}
      <section className="turf test"><div><h2>Does the pour work on you?</h2><p>No study we could find settles it, so you can be the study. Turn this on and half of each day&rsquo;s words come as ordinary cards. The first answer you give on a later day is counted.</p></div>
        <div><p><b>{!v.ready ? `${v.need} more answers on each side before it means anything` : v.better === "pour" ? `Yes. ${v.pour}% of poured words stayed, ${v.plain}% from cards` : v.better === "plain" ? `Cards did better: ${v.plain}% stayed, ${v.pour}% from the pour` : `Too close to call: ${v.pour}% from the pour, ${v.plain}% from cards`}</b></p><button type="button" aria-pressed={store.trial} onClick={() => save((s) => ({ ...s, trial: !s.trial }))}>{store.trial ? "Turn the test off" : "Turn the test on"}</button></div></section>
      <section><h3>The voices</h3><p className="lead">The four voices were made by a computer and nobody who grew up with Tagalog has checked them yet. A friend or relative can record over them.</p><div className="doors left"><button type="button" onClick={() => go("booth")}>Record real voices</button>{have.length > 0 && <button type="button" className="second" onClick={() => { if (sureAsk) { save(() => tidy(null) as Store); setSureAsk(false); } else setSureAsk(true); }}>{sureAsk ? "Yes, forget everything" : "Start over"}</button>}</div>
        <p className="note">Your progress is saved in this browser only. Voices made with VoxCPM2 (OpenBMB, Apache 2.0). The sixty real people come from <a href="https://huggingface.co/datasets/google/fleurs">FLEURS</a> (Google, CC BY 4.0), made louder and trimmed.</p></section></div>
  );
}
