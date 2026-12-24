"use client";
import { renderSVG } from "uqr";

/** A code that opens this page on a phone. Shown on computers only (throwlab.css). It holds the address of the page and nothing else. */
export default function Scan({ to, title, children }: { to: "film" | "walk"; title: string; children: React.ReactNode }) {
  const at = `${location.origin}/throwlab#${to}`;
  return (
    <aside className="scan">
      <span role="img" aria-label={`A code that opens ${at} on a phone`} dangerouslySetInnerHTML={{ __html: renderSVG(at, { border: 2, ecc: "M", blackColor: "#1b1c1e", whiteColor: "#fff" }) }} />
      <h2>{title}</h2>
      <p>{children}</p>
    </aside>
  );
}
