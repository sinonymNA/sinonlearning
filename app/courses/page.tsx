import type { Metadata } from "next";
import Front from "@/components/courses/Front";

export const metadata: Metadata = { title: "The wild history of money: a free course | Sinon Learning", description: "A free online course on the history of money. Short video lectures, real documents, a game and a quiz for each week. No sign-up.", alternates: { canonical: "/courses" } };
export default function Page() { return <Front />; }
