import type { Viewport } from "next";
import "../throwlab/throwlab.css";
import "./courses.css";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbfaff" }, { media: "(prefers-color-scheme: dark)", color: "#0e0a1e" }] };
export default function CoursesLayout({ children }: { children: React.ReactNode }) { return <main className="tl cr">{children}</main>; }
