"use client";
import { useRef, useState } from "react";
import { clipsOf, clock, scriptOf } from "@/lib/materials/clips.mjs";

/** The films of a unit, and the script that lays them on the slides in the teacher's own Google Slides. */
export default function Clips({ unit }: { unit: string }) {
  const clips = clipsOf(unit), [now, setNow] = useState<"" | "copied" | "by hand">(""), box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => { try { await navigator.clipboard.writeText(scriptOf(unit)); setNow("copied"); } catch { setNow("by hand"); requestAnimationFrame(() => box.current?.select()); } };
  return (
    <section className="clips" id="clips"><h2>Video clips</h2><p>One short clip for every lesson, on its second slide, with two or three questions that the clip answers. Press the dark box and the clip starts and stops by itself. Watch it before class.</p>
      <ul className="reel">{clips.map((c) => <li key={c.lesson}><b>{c.lesson}</b><div><a href={c.url} target="_blank" rel="noreferrer">{c.title.toLowerCase().includes(c.by.toLowerCase()) ? c.title : `${c.title}, ${c.by}`}</a><span>{c.end ? `${clock(c.start)} to ${clock(c.end)}` : "Play it all"}</span><ol>{c.ask.map((q) => <li key={q}>{q}</li>)}</ol></div></li>)}</ul>
      <div className="toslides"><h3>Put them all in Google Slides</h3>
        <ol><li>Get the Google Slides file, upload it to Drive, and open it with Google Slides.</li><li>In that deck, click Extensions, then Apps Script. Delete what’s there and paste the script.</li><li>On the left, next to Services, press the plus sign. Pick Google Slides API and press Add.</li><li>Press Run. Google asks for permission the first time.</li></ol>
        <button type="button" className="btn" aria-live="polite" onClick={() => void copy()}>{now === "copied" ? "Copied" : "Copy the script"}</button>{now === "by hand" && <textarea ref={box} readOnly value={scriptOf(unit)} aria-label="The script" />}
        <p>If your school blocks scripts, add a clip by hand: Insert, Video, then paste the link. The start and end times go in Format options, under Video playback.</p></div>
    </section>
  );
}
