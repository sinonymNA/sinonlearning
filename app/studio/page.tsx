"use client";

import dynamic from "next/dynamic";

// Browser only: the preview, uploads and MP4 export all need browser APIs.
const StudioApp = dynamic(() => import("@/src/studio/editor/StudioApp"), {
  ssr: false,
  loading: () => <main className="flex h-dvh items-center justify-center bg-[#F3FAF5] text-[#0B3D2C]">Loading the studio…</main>,
});

export default function Page() {
  return <StudioApp />;
}
