import type { Metadata } from "next";
import JobGame from "@/components/signhere/JobGame";
export const metadata: Metadata = { title: "Starting a job | Sign Here", description: "A classroom game where students compare two job offers and fill out a Form I-9, direct deposit and a 401(k) for a made-up person." };
export default function Page() { return <JobGame />; }
