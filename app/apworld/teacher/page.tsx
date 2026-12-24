import type { Metadata } from "next";
import PrintRoom from "@/components/apworld/PrintRoom";

export const metadata: Metadata = { title: "Print room | AP World History", robots: { index: false } };
export default function Page() { return <PrintRoom />; }
