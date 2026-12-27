import "./fonts.css";
import "./studio.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Movy | Sinon Learning",
  description:
    "Make history and economics films with moving maps, battles and pictures. Bring your own words or a script from a chatbot, and it is drawn and saved in your browser.",
  // The studio shows true colours: extensions that darken pages would repaint the video too.
  other: { "darkreader-lock": "true", "color-scheme": "only light" },
};

// Up to the edges of a phone, and pushed up by its keyboard rather than covered.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121316" }] };

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
