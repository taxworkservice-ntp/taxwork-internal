import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin Turbopack to this project so a stray lockfile in a parent directory
  // doesn't make Next infer the wrong workspace root.
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Chromium is a large native dependency; keep it external so it isn't
  // bundled by the bundler, and trace the Sarabun fonts into the render route
  // (they're read from disk and embedded as data URIs).
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  // Only the render route runs the headless-Chromium PDF pipeline. The email
  // routes attach the already-archived PDF, so they must NOT trace Chromium
  // (keeps each serverless function much smaller on Vercel).
  outputFileTracingIncludes: {
    "/api/reports/render": [
      "./public/fonts/**",
      // The Chromium binary payload is read from disk at runtime, so file
      // tracing can't discover it. Include it explicitly or the serverless
      // bundle ships without node_modules/@sparticuz/chromium/bin.
      "./node_modules/@sparticuz/chromium/bin/**",
    ],
  },
};

export default nextConfig;
