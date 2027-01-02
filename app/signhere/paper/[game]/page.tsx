import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaperSet from "@/components/signhere/PaperSet";
import { GUIDES, guide } from "@/lib/signhere/guides.mjs";
export const metadata: Metadata = { title: "On paper | Sign Here", robots: { index: false } };
export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g: { id: string }) => ({ game: g.id }));
/** What scripts/signhere-sets.mjs turns into the PDFs on the materials page. */
export default async function Page({ params }: { params: Promise<{ game: string }> }) { const { game } = await params; if (!guide(game)) notFound(); return <PaperSet game={game} />; }
