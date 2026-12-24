// Works without the internet: a small worker keeps Movy's own files.
// Only the live site uses it; while developing, stale files would mislead.
import { checkSupport } from "../exportVideo";
import { ownFiles } from "../files";

export function workOffline() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.register("/studio-sw.js", { scope: location.pathname.startsWith("/movy") ? "/movy" : "/studio" }).then(async () => {
    const worker = (await navigator.serviceWorker.ready).active;
    worker?.postMessage({ keep: [location.pathname] });
    // Once the page itself has settled.
    await new Promise((ok) => setTimeout(ok, 6000));
    // Parts of the app that load only when they are used.
    await Promise.allSettled([checkSupport(1920, 1080, 1, false), import("pptxgenjs"), import("../table/world.js"), import("../field/world.js")]);
    // What this visit already loaded may have come before the worker did.
    const seen = performance.getEntriesByType("resource").map((r) => new URL(r.name)).filter((u) => u.origin === location.origin && !u.search).map((u) => u.pathname);
    const fonts = [...document.styleSheets].flatMap((s) => {
      try {
        return [...s.cssRules].flatMap((r) => (r instanceof CSSFontFaceRule ? [/url\("?([^")]+)"?\)/.exec(r.style.getPropertyValue("src"))?.[1] ?? ""] : []));
      } catch {
        return [];
      }
    }).filter((u) => u.includes("/fonts/studio/"));
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data === "kept") document.documentElement.dataset.offline = "ready";
    });
    worker?.postMessage({ keep: [location.pathname, ...seen, ...fonts, ...ownFiles()], tell: true });
  }, () => {});
}
