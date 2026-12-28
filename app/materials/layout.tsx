import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "../apworld/apworld.css";
import "./materials.css";

export const metadata: Metadata = { title: "Class materials: slides and notes for Economics and AP World History | Sinon Learning", description: "Slides to show and notes packets to print for Economics and Personal Finance and for AP World History." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#0e0d0b" }, { media: "(prefers-color-scheme: dark)", color: "#0e0d0b" }] };
export default function MaterialsLayout({ children }: { children: React.ReactNode }) { return <main className="tl ap mt">{children}</main>; }
