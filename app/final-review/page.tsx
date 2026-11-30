import type { Metadata } from "next";
import FinalReview from "@/components/finalreview/FinalReview";

export const metadata: Metadata = {
  title: "Economics and Personal Finance Final Exam Review | Sinon Learning",
  description: "A 50-question diagnostic that matches the district Economics and Personal Finance final, then a personal review plan with stories, worked examples, guided practice, fresh questions and a four-digit return code.",
};

export default function Page() {
  return <FinalReview slug="econfinal" />;
}
