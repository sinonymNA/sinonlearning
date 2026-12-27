"use client";
import { useEffect, useRef } from "react";
import { VIDEOS } from "@/lib/courses/catalog.mjs";
import type { Mine } from "./Week";

export default function Player({ mine, change, script }: { mine: Mine; change: (p: Partial<Mine>) => void; script: string[][] }) {
  const v = VIDEOS[mine.part - 1], film = useRef<HTMLVideoElement>(null), kept = useRef(0), seen = mine.seen.includes(v.n), vote = mine.votes[v.n];
  const start = useRef(mine.at);
  useEffect(() => { film.current?.load(); }, [mine.part]);
  const go = (n: number, play = false) => { start.current = 0; change({ part: n, at: 0 }); if (play) setTimeout(() => void film.current?.play().catch(() => {}), 60); };
  const finish = () => change({ seen: [...new Set([...mine.seen, v.n])], at: 0 });
  return (
    <div className="player">
      <div className="screen">
        {v.youtube ? <iframe title={v.title} src={`https://www.youtube-nocookie.com/embed/${v.youtube}?rel=0&modestbranding=1`} allow="fullscreen; picture-in-picture" allowFullScreen loading="lazy" />
          : <video ref={film} controls playsInline preload="metadata" poster={v.poster} aria-label={`Part ${v.n}: ${v.title}`}
            onLoadedMetadata={(e) => { if (start.current > 3 && start.current < e.currentTarget.duration - 4) e.currentTarget.currentTime = start.current; }}
            onTimeUpdate={(e) => { const t = e.currentTarget.currentTime; if (Math.abs(t - kept.current) > 5) { kept.current = t; change({ at: Math.round(t) }); } }} onEnded={finish}>
            <source src={v.file} type="video/mp4" /><track kind="captions" src={v.words} srcLang="en" label="English" default />
          </video>}
      </div>
      <ol className="parts">{VIDEOS.map((x) => <li key={x.n}><button type="button" aria-pressed={x.n === v.n} onClick={() => go(x.n, true)}><b aria-hidden="true">{mine.seen.includes(x.n) ? "✓" : x.n}</b><span>{x.title}<small>{x.long}</small></span></button></li>)}</ol>
      {v.ask && <div className="ask"><h3>{v.ask.q}</h3><div>{v.ask.choices.map((c, i) => <button key={c} type="button" aria-pressed={vote === i} onClick={() => change({ votes: { ...mine.votes, [v.n]: i } })}>{c}</button>)}</div>{vote !== undefined && <p role="status">{v.ask.then[vote]}</p>}</div>}
      <p className="go">{!seen && !v.youtube ? null : v.n < 3 && <button type="button" className="btn" onClick={() => go(v.n + 1, true)}>Play part {v.n + 1}</button>}{!seen && <button type="button" className="plain" onClick={finish}>I&apos;ve watched this part</button>}{mine.seen.length === 3 && <a className="btn" href="#read">Now read</a>}</p>
      <details><summary>Read the words of part {v.n}</summary>{script[v.n - 1].map((t) => <p key={t}>{t}</p>)}</details>
    </div>
  );
}
