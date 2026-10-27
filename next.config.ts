import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Route segments use `export const revalidate` for panel caching (spec 4),
  // which cacheComponents does not allow.
  cacheComponents: false,
  // Standalone output for the Docker image (Coolify).
  output: "standalone",
  // The Pi SDK is required at runtime, not bundled (native/vendored deps).
  serverExternalPackages: ["@earendil-works/pi-coding-agent"],
};

export default nextConfig;
