import type { Metadata } from "next";
import LifeGame from "@/components/signhere/LifeGame";
export const metadata: Metadata = { title: "One life | Sign Here", description: "A classroom game that follows one person from 17 to 25, through college, taxes, a credit card, a job, a car and an apartment, where every signature stays with them." };
export default function Page() { return <LifeGame />; }
