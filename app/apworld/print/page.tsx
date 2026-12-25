import type { Metadata } from "next";
import PrintRoom from "@/components/apworld/PrintRoom";

export const metadata: Metadata = { title: "AP World print room: make and print a practice test | Sinon Learning", description: "Choose units and topics of AP World History, say how many multiple-choice, short-answer, document and essay questions you want, and print. Free, with nothing to sign up for." };
export default function Page() { return <PrintRoom />; }
