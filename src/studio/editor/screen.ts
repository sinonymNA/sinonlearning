// How much room there is: a desk layout from 1024 pixels up, a phone layout
// under that, and what the on-screen keyboard leaves of a phone.
import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 1024px)";
const watchWide = (f: () => void) => {
  const m = matchMedia(QUERY);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
};
export const useWide = () => useSyncExternalStore(watchWide, () => matchMedia(QUERY).matches);

const watchView = (f: () => void) => {
  const v = window.visualViewport;
  v?.addEventListener("resize", f);
  v?.addEventListener("scroll", f);
  addEventListener("resize", f);
  return () => {
    v?.removeEventListener("resize", f);
    v?.removeEventListener("scroll", f);
    removeEventListener("resize", f);
  };
};
// "height top", as text so that React can compare it.
const readView = () => {
  const v = window.visualViewport;
  return v && v.scale < 1.02 ? `${Math.round(v.height)} ${Math.round(v.offsetTop)}` : `${innerHeight} 0`;
};
export function useView() {
  const [height, top] = useSyncExternalStore(watchView, readView).split(" ").map(Number);
  return { height, top, keyboard: height < screen.height * 0.62 && innerHeight > innerWidth, sideways: innerWidth > innerHeight && innerHeight < 520 };
}
