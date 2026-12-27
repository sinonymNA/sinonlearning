import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "../apworld/apworld.css";
import "./outloud.css";

export const metadata: Metadata = { title: "Out Loud: write your book by talking | Sinon Learning", description: "It asks you one question at a time. You answer out loud while you walk, and your own words become the rough draft of your book." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };
export default function OutLoudLayout({ children }: { children: React.ReactNode }) { return <main className="tl ap ol">{children}</main>; }
