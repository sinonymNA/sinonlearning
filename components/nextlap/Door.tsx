"use client";
import { useState } from "react";
import { Logo } from "./Bits";
import { useLap } from "./store";
import { useStage } from "./useStage";

export default function Door() {
  const { open } = useLap(), { root, sprint } = useStage<HTMLDivElement>(), [code, setCode] = useState(""), [st, setSt] = useState<"" | "busy" | "no" | "net">("");
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (!code.trim() || st === "busy") return; setSt("busy"); sprint(); const began = Date.now(); try { const ok = await open(code); if (!ok) setSt("no"); else await new Promise((r) => setTimeout(r, Math.max(0, 500 - (Date.now() - began)))); } catch { setSt("net"); } };
  return <div ref={root} className="nl-door"><section className="hero"><header className="up"><Logo /></header>
    <div className="disc nl-big" data-o="track" data-r="31,0,0" /><div className="slot nl-o1" data-o="medal" data-r="6,-28,-10" /><div className="slot nl-o2" data-o="watch" data-r="-8,26,12" /><div className="slot nl-o3" data-o="baton" data-r="12,0,-58" /><div className="slot nl-o4" data-o="hurdle" data-r="14,-34,0" />
    <h1 className="up">Where could your marks take you?</h1>
    <form className={`up nl-code ${st}`} onSubmit={go}><label className="nl-sr" htmlFor="nl-code">Team code</label><input id="nl-code" value={code} onChange={(e) => { setCode(e.target.value); if (st !== "busy") setSt(""); }} placeholder="Team code" autoComplete="off" autoCapitalize="none" spellCheck={false} /><button disabled={st === "busy"}>{st === "busy" ? "Opening…" : "Open"}</button></form>
    <p className="up nl-say" role="status">{st === "no" ? "That isn’t the code. Ask your coach for it." : st === "net" ? "The page couldn’t be reached. Check your internet and try again." : "This is for one track team. Your coach has the code."}</p></section></div>;
}
