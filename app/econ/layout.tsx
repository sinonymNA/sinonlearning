import type { Metadata, Viewport } from "next";
import "../throwlab/throwlab.css";
import "../apworld/paper.css";
import "../apworld/apworld.css";
import "./econ.css";

export const metadata: Metadata = { title: "Economics print room: make and print a test | Sinon Learning", description: "Make a test for economics and personal finance from 560 questions: multiple choice, matching, sorting, ordering, graphs and more. Choose the units, then print it with a key." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };
export default function EconLayout({ children }: { children: React.ReactNode }) { return <main className="tl ap ec">{children}</main>; }
