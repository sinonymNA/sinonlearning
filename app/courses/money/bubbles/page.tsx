import type { Metadata } from "next";
import Week from "@/components/courses/Week";
import { parts } from "@/lib/courses/bubbles/lecture.mjs";

export const metadata: Metadata = { title: "Bubbles: tulips, Newton and the crash | Sinon Learning", description: "Why do smart people keep paying crazy prices? A free lesson with three short videos, four real documents, a 1720 stock market game and a quiz.", alternates: { canonical: "/courses/money/bubbles" } };
export default function Page() { return <Week script={parts.map((p) => p.board.scenes.map((s: { narrationText: string }) => s.narrationText).filter(Boolean))} />; }
