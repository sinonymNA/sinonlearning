import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "./signhere.css";

export const metadata: Metadata = { title: "Sign Here: real-life paperwork, as a game | Sinon Learning", description: "Buy a used car with a made-up name: read the window form, fill out the credit application, bargain, and check the contract before you sign." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };
export default function Layout({ children }: { children: React.ReactNode }) { return <main className="tl sg">{children}</main>; }
