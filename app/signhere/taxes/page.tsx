import type { Metadata } from "next";
import TaxGame from "@/components/signhere/TaxGame";
export const metadata: Metadata = { title: "Your first tax return | Sign Here", description: "A classroom game where students fill out a 2026 W-4 and Form 1040 for a made-up worker." };
export default function Page() { return <TaxGame />; }
