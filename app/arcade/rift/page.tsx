import type { Viewport } from "next";
import Rift from "./Rift";
export const metadata = { title: "Rift Runner — Arcade" };
// Full-bleed game canvas: fill the notch area on phones and stop pinch-zoom from fighting the touch controls.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#120b08",
};
export default function Page() {
  return <Rift />;
}
