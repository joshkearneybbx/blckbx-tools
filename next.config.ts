import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Route segments use `export const revalidate` for panel caching (spec 4),
  // which cacheComponents does not allow.
  cacheComponents: false,
  // Standalone output for the Docker image (Coolify).
  output: "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
