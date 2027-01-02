import type { Metadata } from "next";
import CardGame from "@/components/signhere/CardGame";
export const metadata: Metadata = { title: "The first credit card | Sign Here", description: "A classroom game where students choose a credit card, buy one thing with it, and open twelve months of bills." };
export default function Page() { return <CardGame />; }
