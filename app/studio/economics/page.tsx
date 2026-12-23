"use client";

import dynamic from "next/dynamic";

// Browser only: the preview, uploads and MP4 export all need browser APIs.
const StudioApp = dynamic(() => import("@/src/studio/editor/StudioApp"), {
  ssr: false,
  loading: () => <main className="studio flex h-dvh items-center justify-center bg-[var(--room)] text-[var(--ink)]">Loading the studio…</main>,
});

export default function Page() {
  return <StudioApp workspace="economics" />;
}
