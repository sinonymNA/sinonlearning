"use client";
import Link from "next/link";
import { useRef, type PointerEvent } from "react";
import { BuyersGuide, Car, Contract } from "./Papers";
import { start } from "../../lib/signhere/car.mjs";
import type { Deal } from "./Papers";

const shown = { ...start("maya", 4), car: "arlo", price: 1399500, down: 250000, months: 60, extras: [], fixed: ["apr", "extra", "months", "down", "price"], signed: "Maya Brooks", spent: [], sentTo: "" } as unknown as Deal;
/** The front door: the real papers lie on the desk and follow the hand a little. */
export default function Door() {
  const el = useRef<HTMLDivElement>(null), move = (e: PointerEvent) => { const b = el.current!.getBoundingClientRect(); el.current!.style.setProperty("--x", String(((e.clientX - b.left) / b.width - 0.5) * 2)); el.current!.style.setProperty("--y", String(((e.clientY - b.top) / b.height - 0.5) * 2)); };
  return <div className="sg-door" onPointerMove={move}><div className="sg-words"><h1>Sign Here</h1><p className="lead">Real-life paperwork, with a made-up name on it. Read it, fill it out, and find out what your signature cost.</p><Link className="btn" href="/signhere/car">Buy a car</Link><p className="sg-tip">About 40 minutes. Nothing here asks for your own information.</p></div>
    <div ref={el} className="sg-pile" aria-hidden="true" inert><div className="a"><BuyersGuide id="arlo" /></div><div className="b"><Contract s={shown} /></div><div className="c"><Car kind="sedan" paint="#2f6f8f" /></div></div></div>;
}
