import type { Metadata } from "next";
import HomeGame from "@/components/signhere/HomeGame";
export const metadata: Metadata = { title: "Renting an apartment | Sign Here", description: "A classroom game where students compare rental ads, sign a lease, list the damage on the first day and try to get the deposit back." };
export default function Page() { return <HomeGame />; }
