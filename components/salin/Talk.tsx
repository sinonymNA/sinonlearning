"use client";
import { useState } from "react";
import { didSide, didTalk, keepWords, legOf, readList, scenesFor, span, spoken, talkPrompt } from "../../lib/salin/road.mjs";
import { today, type Go, type Store } from "./Salin";

export async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.append(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok; } }

/** Practice with a chatbot, talk with people, and the count that moves you across the last mountain. */
export default function Talk({ leg, store, save, go }: { leg: number; store: Store; save: (f: (s: Store) => Store) => void; go: Go }) {
  const l = Math.min(7, Math.max(1, leg)), scenes = scenesFor(l) as string[], [k, setK] = useState(0), [got, setGot] = useState(""), [part, setPart] = useState<"" | "bot" | "person">(leg === 9 ? "person" : ""), [min, setMin] = useState(10), [paste, setPaste] = useState(""), [said, setSaid] = useState(""), found = readList(paste) as { tl: string; en: string }[], people = spoken(store);
  const text = talkPrompt(store, l, scenes[k]);
  const keep = () => { const person = part === "person", n = found.length; save((s) => { let o = didTalk(s, min, person, today()) as Store; if (n) o = keepWords(o, found, today()) as Store; if (l <= 6) o = didSide(o, `t${l}`, today()) as Store; return o; }); setSaid(`${span(min)[0].toUpperCase()}${span(min).slice(1)} added${n ? `, and ${n} ${n === 1 ? "word" : "words"} to look back at tomorrow` : ""}.`); setPaste(""); setPart(""); };
  return (
    <div className="kept partner"><h1>Open your mouth</h1><p className="lead">{leg === 9 ? "This leg is counted in time with people. A cousin, a tutor on a video call, the nurse at church, a stranger at the store: anybody who answers in Tagalog." : "You get ready to speak by speaking. Practise with a chatbot until it stops being scary, then find a person."}</p>
      {said && <p className="lead saved" role="status"><b>{said}</b></p>}
      <section><h3>Practise with a chatbot</h3><p className="lead">Pick a scene in {legOf(Math.min(6, l)).place}, copy the prompt, and paste it into the chatbot you already use. Turn on its voice mode and talk out loud.</p>
        <fieldset className="scenes"><legend className="sr">Scene</legend>{scenes.map((s, i) => <label key={s}><input type="radio" name="scene" checked={i === k} onChange={() => { setK(i); setGot(""); }} /><span>{s}</span></label>)}</fieldset>
        <div className="doors left"><button type="button" onClick={async () => setGot((await copy(text)) ? "Copied. Paste it into your chatbot." : "This browser would not copy it. Open the prompt and copy it by hand.")}>Copy the prompt</button><button type="button" className="second" onClick={() => setPart("bot")}>We talked</button></div><p role="status" className="lead small">{got || "\u00a0"}</p>
        <details><summary>Read the prompt</summary><pre>{text}</pre></details></section>
      <section className="turf test"><div><h2>{people ? span(people) : "No time yet"}</h2><p>{people ? "spent talking with people. Fifty hours is the end of the ninth leg." : "spent talking with people. A minute counts, and so does a phone call that went badly."}</p></div><div><button type="button" onClick={() => setPart("person")}>I talked with someone</button></div></section>
      {part && <section className="log3" ref={(e) => e?.scrollIntoView({ block: "nearest", behavior: "smooth" })}><h3>{part === "bot" ? "How long did you talk with it?" : "How long did you talk?"}</h3><fieldset className="picks"><legend className="sr">Minutes</legend>{[5, 10, 20, 30, 60, 120].map((v) => <label key={v}><input type="radio" name="min" checked={min === v} onChange={() => setMin(v)} />{v < 60 ? `${v} min` : v === 60 ? "1 hour" : "2 hours"}</label>)}</fieldset>
        <label className="lead" htmlFor="new3">{part === "bot" ? "Paste its list of words" : "Words you needed and didn't have"}, one on each line, like <b lang="tl">salita = word</b></label><textarea id="new3" rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"tsinelas = slippers"} /><p className="lead small">{paste.trim() ? (found.length ? `${found.length} new ${found.length === 1 ? "word" : "words"} found` : "No new words found in that yet") : "You can leave this empty."}</p>
        <div className="doors left"><button type="button" onClick={keep}>Keep it</button><button type="button" className="plain" onClick={() => setPart("")}>Never mind</button></div></section>}
      <p className="note">The prompt holds the words you know and nothing about you, and it only goes where you paste it. Chatbots get Tagalog wrong now and then, so trust a person over a machine when they disagree. <button type="button" className="plain" onClick={() => go("log")}>All your hours</button></p></div>
  );
}
