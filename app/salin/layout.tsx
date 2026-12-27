import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "./salin.css";

export const metadata: Metadata = { title: "Salin | Sinon Learning", description: "Pour a language into your head. Tagalog in twelve minutes a day, with training for your ear and your voice." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };
export default function SalinLayout({ children }: { children: React.ReactNode }) { return children; }
