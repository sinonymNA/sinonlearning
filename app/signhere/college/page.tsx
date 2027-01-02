import type { Metadata } from "next";
import CollegeGame from "@/components/signhere/CollegeGame";
export const metadata: Metadata = { title: "Paying for college | Sign Here", description: "A classroom game where students fill out the FAFSA for a made-up senior, compare three offers and sign for the loans." };
export default function Page() { return <CollegeGame />; }
