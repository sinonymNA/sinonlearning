import type { Metadata, Viewport } from "next";
import "./marginalia.css";

export const metadata: Metadata = { title: "Marginalia: a study for writing essays | Sinon Learning", description: "Start with a question, keep your sources in order, and turn what you find out into finished essays.", manifest: "/marginalia/app.webmanifest", appleWebApp: { capable: true, title: "Marginalia", statusBarStyle: "default" }, icons: { apple: "/marginalia/icon-180.png" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6efe0" }, { media: "(prefers-color-scheme: dark)", color: "#15130f" }] };
export default function MarginaliaLayout({ children }: { children: React.ReactNode }) { return <div className="mg">{children}</div>; }
