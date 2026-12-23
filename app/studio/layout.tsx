import "./fonts.css";
import "./studio.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Sinon Story Studio | Sinon Learning",
  description:
    "Build history, economics and politics explainer videos from a storyboard: animated maps, framed evidence and data callouts, previewed and exported in your browser.",
  // The studio shows true colours: extensions that darken pages would repaint the video too.
  other: { "darkreader-lock": "true", "color-scheme": "only light" },
};

// Up to the edges of a phone, and pushed up by its keyboard rather than covered.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: "#DCEBE6" };

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
