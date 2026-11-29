import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/marginsAuth";
import { getClassById } from "@/lib/marginsDb";
import MarginsHeader from "@/components/margins/MarginsHeader";
import TeacherPanel from "@/components/finalreview/TeacherPanel";

export default async function Page({ params }: { params: Promise<{ classId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/margins/login");
  if (user.role !== "teacher") redirect("/margins/student");
  const { classId } = await params;
  const cls = await getClassById(classId);
  if (!cls || cls.teacher_id !== user.id) notFound();
  return (
    <div className="min-h-screen bg-stone-50">
      <MarginsHeader name={user.name} role="teacher" homeHref="/margins/teacher" />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <Link href={`/margins/teacher/classes/${cls.id}`} className="text-xs text-stone-400 hover:text-stone-600">← {cls.name}</Link>
        <h1 className="mt-3 text-xl font-bold text-stone-900">Final exam review: {cls.name}</h1>
        <TeacherPanel classId={cls.id} />
      </main>
    </div>
  );
}
