import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The panel runs entirely in the browser and talks to the API, so it is
  // built as plain files (the `out` folder) for Cloudflare Pages. Pages for
  // one course or exam take the id from the query (`/mcq/edit?id=25`).
  output: "export",
  images: {
    // No image server with plain files; pictures are shown as they are.
    unoptimized: true,
  },
  reactCompiler: true,
};

export default nextConfig;
