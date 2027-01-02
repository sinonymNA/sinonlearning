import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "./nextlap.css";

export const metadata: Metadata = { title: "Next Lap | Sinon Learning", description: "A recruiting center for one track and field team: every college team, the marks they look for, and scholarships that few people apply for.", robots: { index: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0e1014" }] };
export default function Layout({ children }: { children: React.ReactNode }) { return <main className="tl nl">{children}</main>; }
