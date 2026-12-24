import type { Metadata, Viewport } from "next";
import "./throwlab.css";

export const metadata: Metadata = {
  title: "Throw Lab | Sinon Learning",
  description: "How fast did that discus leave the hand, and what would add feet? Time the flight or measure a film. Films stay on your device.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light dark", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };

export default function ThrowLabLayout({ children }: { children: React.ReactNode }) { return children; }
