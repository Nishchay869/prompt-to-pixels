import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Hide the floating dev badge (dev only). Errors still show when they happen.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
