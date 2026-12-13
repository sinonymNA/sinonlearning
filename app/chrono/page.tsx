import type { Viewport } from "next";
import Chrono from "./Chrono";
export const metadata = { title: "CHRONO — History is a place." };
// Full-bleed game canvas: fill the notch area on phones and stop pinch-zoom from fighting the touch controls.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#101a21",
};
export default function Page() {
  return <Chrono />;
}
