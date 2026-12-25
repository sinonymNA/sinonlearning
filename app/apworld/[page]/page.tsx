import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicPage, UnitPage } from "@/components/apworld/Study";
import { UNITS, topicIds, topicName } from "@/lib/apworld/course.mjs";

type Props = { params: Promise<{ page: string }> };
const unitOf = (page: string) => { const m = /^u([1-9])$/.exec(page); return m ? +m[1] : 0; };
export const dynamicParams = false;
export const generateStaticParams = () => [...UNITS.map((u) => ({ page: `u${u.n}` })), ...topicIds.map((page) => ({ page }))];
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params, n = unitOf(page), u = UNITS[(n || +page.split(".")[0]) - 1];
  return n ? { title: `AP World Unit ${n}: ${u.name} study guide | Sinon Learning`, description: `Dates, key ideas, comparisons and common mistakes for AP World History Unit ${n}, ${u.name} (${u.from}–${u.to}), with a page for every topic.` } : { title: `AP World ${page} ${topicName(page)} study guide | Sinon Learning`, description: `Topic ${page} of AP World History, ${topicName(page)}: the main ideas, key terms and why they matter, a map, evidence for essays, and practice questions with reasons.` };
}
export default async function Page({ params }: Props) {
  const { page } = await params, n = unitOf(page);
  if (n) return <UnitPage n={n} />;
  return topicIds.includes(page) ? <TopicPage id={page} /> : notFound();
}
