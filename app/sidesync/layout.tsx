import type { Metadata } from "next";
import "./sidesync.css";

export const metadata: Metadata = {
  title: "Throw Sync | Sinon Learning",
  description: "Line two videos up frame by frame, play them in sync side by side, and save the comparison as one video. Everything stays in your browser.",
};

export default function SideSyncLayout({ children }: { children: React.ReactNode }) { return children; }
