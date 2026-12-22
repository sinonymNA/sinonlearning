import "./fonts.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sinon Story Studio | Sinon Learning",
  description:
    "Build history, economics and politics explainer videos from a storyboard: animated maps, framed evidence and data callouts, previewed and exported in your browser.",
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
