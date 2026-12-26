"use client";
import { useEffect, useRef } from "react";
import { go } from "./nav";

/** The front door. The objects are drawn into the boxes marked data-o (objects.js). */
export default function Door({ has }: { has: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { let gone = false, end = () => {}; const el = root.current!; Promise.all([import("../apworld/stage.js"), import("./objects.js")]).then(([s, o]) => { if (!gone) end = s.stage(el, o.objects).end; }).catch(() => el.classList.add("flat")); return () => { gone = true; end(); }; }, []);
  return (
    <div ref={root}>
      <section className="hero"><div className="up"><h1>Write your book out loud</h1><p className="lead" style={{ marginInline: "auto" }}>It asks you one question at a time. You answer while you walk, and what you say becomes your rough draft.</p>
        <div className="doors"><button onClick={() => go({ at: has ? "home" : "begin" })}>{has ? "Open my book" : "Start with my book"}</button></div></div>
        <div className="slot disc" data-o="mic" data-r="4,-22,0" role="img" aria-label="An old stage microphone" /><div className="slot watch" data-o="book" data-r="-8,26,-8" /><div className="slot tape" data-o="phones" data-r="6,-24,6" /><div className="slot cone" data-o="pencil" data-r="6,20,0" /></section>
      <section className="ol-how"><div className="up"><h2>How a walk goes</h2><ol>
        <li><b>1</b><div><h3>It reads you your last lines</h3><p>You are back in the story before you reach the corner.</p></div></li>
        <li><b>2</b><div><h3>It asks one question</h3><p>“What do you nearly say, and what comes out instead?”</p></div></li>
        <li><b>3</b><div><h3>You answer as the character</h3><p>When you stop talking, it asks the next one. You don’t touch the phone.</p></div></li>
        <li><b>4</b><div><h3>You come home to a rough scene</h3><p>Your own words are waiting, ready to fix.</p></div></li></ol></div><div className="slot" data-o="phones" data-r="8,20,-6" /></section>
      <section className="ol-field"><div className="up"><h2>Every word in it is yours</h2><ul><li>It only asks questions. It never writes a sentence for you.</li><li>Your voice is turned into words on your own device and never leaves it.</li><li>You can take the whole book out as a Word file at any time.</li></ul><button className="second" onClick={() => go({ at: has ? "home" : "begin" })}>{has ? "Open my book" : "Start with my book"}</button></div><div className="slot" data-o="book" data-r="-10,-28,10" /></section>
    </div>
  );
}
