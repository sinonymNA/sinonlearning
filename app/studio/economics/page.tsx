"use client";

import dynamic from "next/dynamic";

// Browser only: the preview, uploads and MP4 export all need browser APIs.
const StudioApp = dynamic(() => import("@/src/studio/editor/StudioApp"), {
  ssr: false,
  loading: () => <main className="flex h-dvh items-center justify-center bg-[#FAF6EE] text-[#2B2119]">Loading the studio…</main>,
});

export default function Page() {
  return <StudioApp workspace="economics" />;
}
