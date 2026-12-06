import path from "node:path";
import type { NextConfig } from "next";

// The repo root holds the content (../subjects, ../lessons, ../assets) that the
// build-time loaders read, so both tracing and Turbopack resolve from there.
const repoRoot = path.join(__dirname, "..");

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  outputFileTracingRoot: repoRoot,
  turbopack: {
    root: repoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
