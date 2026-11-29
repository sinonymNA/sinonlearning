/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React from "react";
import Figure from "./Figure";

export type Resp = any;
/** One question in any of the four formats. It never sees the answer key; the server grades. */
export default function QuestionCard({ item, resp, onChange, disabled, idPrefix, headingLevel = 2 }: { item: any; resp: Resp; onChange: (r: Resp) => void; disabled?: boolean; idPrefix: string; headingLevel?: 2 | 3 }) {
  const name = `${idPrefix}-${item.id}`;
  const H = (headingLevel === 2 ? "h2" : "h3") as "h2";
  return (
    <fieldset disabled={disabled} className="min-w-0 border-0 p-0">
      <legend className="sr-only">Question</legend>
      <H className="whitespace-pre-line text-lg font-semibold leading-snug text-navy-900">{item.stem}</H>
      {item.fig ? <Figure fig={item.fig} /> : null}
      <div className="mt-3">
        {item.kind === "mc" && (
          <div role="radiogroup" aria-label="Answer choices" className="grid gap-2">
            {item.choices.map((c: any) => { const on = resp?.choice === c.id; return (
              <label key={c.id} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border-2 px-3 py-2.5 text-base ${on ? "border-teal-700 bg-teal-50" : "border-navy-900/15 bg-white hover:border-navy-900/40"} ${disabled ? "cursor-default opacity-90" : ""}`}>
                <input type="radio" name={name} value={c.id} checked={on} onChange={() => onChange({ choice: c.id })} className="mt-1 h-5 w-5 shrink-0 accent-teal-700" />
                <span><span className="mr-1 font-semibold">{c.id}.</span>{c.text}</span>
              </label>); })}
          </div>
        )}
        {item.kind === "ms" && (
          <div role="group" aria-label="Select all that apply" className="grid gap-2">
            <p className="text-sm font-medium text-navy-700">Select all that apply.</p>
            {item.choices.map((c: any) => { const set: string[] = resp?.choices || [], on = set.includes(c.id); return (
              <label key={c.id} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border-2 px-3 py-2.5 text-base ${on ? "border-teal-700 bg-teal-50" : "border-navy-900/15 bg-white hover:border-navy-900/40"}`}>
                <input type="checkbox" checked={on} onChange={() => onChange({ choices: on ? set.filter((x) => x !== c.id) : [...set, c.id] })} className="mt-1 h-5 w-5 shrink-0 accent-teal-700" />
                <span><span className="mr-1 font-semibold">{c.id}.</span>{c.text}</span>
              </label>); })}
          </div>
        )}
        {item.kind === "match" && (
          <div className="grid gap-2">
            <p className="text-sm font-medium text-navy-700">Choose a category for each row.</p>
            {item.rows.map((r: any, i: number) => (
              <div key={i} className="flex flex-col gap-1 rounded-lg border-2 border-navy-900/15 bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between">
                <label htmlFor={`${name}-r${i}`} className="text-base">{r.prompt}</label>
                <select id={`${name}-r${i}`} value={resp?.rows?.[i] ?? ""} onChange={(e) => { const rows = [...(resp?.rows || item.rows.map(() => null))]; rows[i] = e.target.value === "" ? null : Number(e.target.value); onChange({ rows }); }} className="min-h-11 rounded-md border-2 border-navy-900/25 bg-white px-2 text-base sm:w-64">
                  <option value="">Choose…</option>{item.cats.map((c: string, k: number) => (<option key={k} value={k}>{c}</option>))}
                </select>
              </div>))}
          </div>
        )}
        {item.kind === "num" && (
          <div className="flex items-center gap-2">
            {item.unit === "$" ? <span className="text-xl font-semibold" aria-hidden>$</span> : null}
            <input id={name} inputMode="decimal" autoComplete="off" aria-label={`Your answer${item.unit && item.unit !== "$" ? ` in ${item.unit}` : item.unit === "$" ? " in dollars" : ""}`} value={resp?.value ?? ""} onChange={(e) => onChange({ value: e.target.value })} placeholder="Type a number" className="min-h-12 w-48 rounded-md border-2 border-navy-900/25 bg-white px-3 text-lg tabular-nums" />
            {item.unit && item.unit !== "$" ? <span className="text-base text-navy-700">{item.unit}</span> : null}
          </div>
        )}
      </div>
    </fieldset>
  );
}
export const hasAnswer = (item: any, r: Resp) => !!r && (item.kind === "mc" ? !!r.choice : item.kind === "ms" ? (r.choices || []).length > 0 : item.kind === "match" ? (r.rows || []).some((x: any) => x !== null && x !== undefined && x !== "") : item.kind === "num" ? String(r.value ?? "").trim() !== "" : false);
