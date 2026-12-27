import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "./paper.css";
import "./apworld.css";

export const metadata: Metadata = { title: "AP World History: study guides and questions to print | Sinon Learning", description: "Study guides for all nine units and 71 topics of AP World History: Modern, and a print room where teachers make tests from 1,000 multiple-choice questions, SAQs, LEQs and DBQs." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };
export default function ApWorldLayout({ children }: { children: React.ReactNode }) { return <main className="tl ap">{children}</main>; }
