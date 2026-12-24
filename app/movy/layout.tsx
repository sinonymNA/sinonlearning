// Movy's own address. /studio, its first one, still opens the same thing.
import type { Metadata } from "next";
import StudioLayout, { metadata as first } from "../studio/layout";

export { viewport } from "../studio/layout";
export const metadata: Metadata = first;
export default StudioLayout;
