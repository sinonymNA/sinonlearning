import type { Metadata } from "next";
import Link from "next/link";
import TeacherPanel from "@/components/finalreview/TeacherPanel";

export const metadata: Metadata = { title: "Teacher mode: Final Exam Review | Sinon Learning", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="min-h-screen bg-stone-50">
      <main className="mx-auto max-w-5xl px-6 py-10">
        <Link href="/final-review" className="text-xs text-stone-400 hover:text-stone-600">← Student page</Link>
        <h1 className="mt-3 text-xl font-bold text-stone-900">Final exam review: teacher mode</h1>
        <TeacherPanel />
      </main>
    </div>
  );
}
