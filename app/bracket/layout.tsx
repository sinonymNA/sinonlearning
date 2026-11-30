import type { Metadata } from "next";
import "../arcade/fonts.css";
import "./bracket.css";

export const metadata: Metadata = {
  title: "Bracketology | Sinon Learning",
  description: "A big-screen pixel bracket game for class warm-ups: 32 cartoons, anime, foods, candies and more. Pick a side, advance a winner, crown a champion.",
};

export default function BracketLayout({ children }: { children: React.ReactNode }) { return children; }
