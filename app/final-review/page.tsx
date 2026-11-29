import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Economics and Personal Finance Final Exam Review | Sinon Learning",
  description: "A 50-question diagnostic that matches the district Economics and Personal Finance final, then a personal review plan with stories, worked examples, guided practice, fresh questions and a four-digit return code.",
};

export default function Landing() {
  return (
    <div className="flex min-h-full flex-col"><Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <h1 className="font-display text-4xl font-semibold text-navy-900">Economics and Personal Finance Final Exam Review</h1>
        <p className="mt-4 text-lg text-navy-800">Students take a 50-question diagnostic built from the district final exam blueprint. Right after they submit, they get a personal review: the three lessons they need most, more recommended lessons, and a full library of 38 lessons covering all seven domains.</p>
        <ul className="mt-4 list-disc space-y-1 pl-6 text-navy-800"><li>Every lesson has a goal, key words, a story, a worked example, a common mix-up, guided practice with hints, and fresh questions.</li><li>Students save a four-digit code to return to the same plan and progress from any device. No names, emails or birthdays are needed.</li><li>Teachers see which skills the whole class needs and which students need support.</li></ul>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-navy-900/10 bg-white p-4"><h2 className="font-display text-xl font-semibold">Students</h2><p className="mt-1">Open the link your teacher gave you. It looks like <code className="rounded bg-cream-200 px-1">/final-review/abc123xyz9</code>.</p></section>
          <section className="rounded-xl border border-navy-900/10 bg-white p-4"><h2 className="font-display text-xl font-semibold">Teachers</h2><p className="mt-1">Create a link for each class from the class page in Margins, then share it with students.</p><Link className="mt-2 inline-block min-h-11 font-semibold text-teal-800 underline" href="/margins/teacher">Go to my classes</Link></section>
        </div>
      </main>
      <Footer /></div>
  );
}
