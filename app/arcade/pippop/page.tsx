import { redirect } from "next/navigation";

// Pip Pop was renamed Dice Merge; old links keep working.
export default function Page() { redirect("/arcade/dicemerge"); }
