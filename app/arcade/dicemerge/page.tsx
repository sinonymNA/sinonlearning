import type { Metadata } from "next";
import DiceMerge from "@/components/arcade/dicemerge/DiceMerge";

export const metadata: Metadata = { title: "Dice Merge | Classroom Arcade" };
export default function Page() { return <DiceMerge />; }
