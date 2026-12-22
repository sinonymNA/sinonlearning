import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer"],
  // Story Studio: production builds ran mediabunny's circular modules twice, so exports with sound
  // failed with "packet must be an EncodedPacket". Its single-file build cannot be split like that.
  turbopack: { resolveAlias: { mediabunny: { browser: "./node_modules/mediabunny/dist/bundles/mediabunny.mjs" }, fs: { browser: "./lib/pacer/emptyModule.js" }, path: { browser: "./lib/pacer/emptyModule.js" }, crypto: { browser: "./lib/pacer/emptyModule.js" } } }, // Piper (HD voice) ships emscripten glue that mentions Node modules
  async redirects() {
    return [
      { source: "/teacher-tools", destination: "/teachers", permanent: true },
      { source: "/teacher-tools/:path*", destination: "/teachers", permanent: true },
      { source: "/teaching-lab", destination: "/teachers", permanent: true },
      { source: "/teaching-lab/:path*", destination: "/teachers", permanent: true },
      { source: "/classboard", destination: "/dash", permanent: true },
      { source: "/arcade/catgrid", destination: "/arcade/meowdoku", permanent: true },   // the game was first called Cat Grid
    ];
  },
};

export default nextConfig;
