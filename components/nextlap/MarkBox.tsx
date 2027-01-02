"use client";
import { useEffect, useState } from "react";
import { example, nameOf, parse, show } from "@/lib/nextlap/marks.mjs";
import { useLap } from "./store";

/** One event and one mark, typed the way people write it: 142-3, 11.24, 2:04.5. It saves itself when it can be read. */
export default function MarkBox({ ev, big, drop, focus }: { ev: string; big?: boolean; drop?: () => void; focus?: boolean }) {
  const { me, mark } = useLap(), v = me.marks[ev], [t, setT] = useState(v === undefined ? "" : show(ev, v)), [bad, setBad] = useState(false), id = `nl-m-${ev}`;
  useEffect(() => { setT(me.marks[ev] === undefined ? "" : show(ev, me.marks[ev])); setBad(false); }, [ev]); // eslint-disable-line react-hooks/exhaustive-deps
  const type = (s: string) => { setT(s); setBad(false); const n = parse(ev, s); if (n !== null) mark(ev, n); else if (!s.trim()) mark(ev, null); };
  return <div className={`nl-markbox${big ? " big" : ""}`}><label htmlFor={id}>{nameOf(ev, me.sex || "m")}</label><input id={id} value={t} autoFocus={focus} inputMode="text" autoComplete="off" placeholder={example(ev)} aria-invalid={bad} aria-describedby={bad ? `${id}-e` : undefined} onChange={(e) => type(e.target.value)} onBlur={() => { const n = parse(ev, t); if (n !== null) setT(show(ev, n)); else if (t.trim()) setBad(true); }} />{drop && <button type="button" className="nl-x" aria-label={`Take away ${nameOf(ev, me.sex || "m")}`} onClick={drop}>×</button>}{bad && <p id={`${id}-e`} className="nl-err">That can’t be read. Write it like {example(ev)}.</p>}</div>;
}
