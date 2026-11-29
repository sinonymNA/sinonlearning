import type { Metadata } from "next";
import FinalReview from "@/components/finalreview/FinalReview";

export const metadata: Metadata = { title: "Final Exam Review | Sinon Learning", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <FinalReview slug={slug} />;
}
