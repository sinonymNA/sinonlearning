import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "./signhere.css";

export const metadata: Metadata = { title: "Sign Here: real-life paperwork, as a game | Sinon Learning", description: "A classroom game where students buy a used car using real dealer and loan forms." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };
export default function Layout({ children }: { children: React.ReactNode }) { return <main className="tl sg">{children}</main>; }
