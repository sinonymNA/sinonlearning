import type { Metadata, Viewport } from "next";
import "./throwlab.css";

export const metadata: Metadata = {
  title: "Throw Lab | Sinon Learning",
  description: "How fast did that discus leave the hand, and what would add feet? Time the flight or measure a film. Films stay on your device.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };

export default function ThrowLabLayout({ children }: { children: React.ReactNode }) { return children; }
