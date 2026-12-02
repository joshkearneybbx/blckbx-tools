import type { NextConfig } from "next";
import { BASE_PATH } from "./lib/basePath";

const nextConfig: NextConfig = {
  // Served inside BlckBx Tools at tools.blckbx.co.uk/marketing (lib/basePath.ts).
  basePath: BASE_PATH,
  // Route segments use `export const revalidate` for panel caching (spec 4),
  // which cacheComponents does not allow.
  cacheComponents: false,
  // Standalone output for the Docker image (Coolify).
  output: "standalone",
  // The Pi SDK is required at runtime, not bundled (native/vendored deps).
  serverExternalPackages: ["@earendil-works/pi-coding-agent", "@react-pdf/renderer"],
  // The PDF report reads its fonts and logo from disk; include them in the standalone build.
  outputFileTracingIncludes: {
    "/api/marketing/report": ["./lib/report/fonts/**", "./lib/report/blckbx-logo-dark.svg"],
  },
  // Next.js's security-upgrade agent tracks this app on the security channel.
  experimental: {
    agentUpgrade: "security",
  },
  // Internal: keep every page, API answer and PDF out of search engines. A header
  // covers files too, which a <meta> tag can't.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
  // Earlier report addresses now live in the simplified menu.
  async redirects() {
    return [
      { source: "/search-seo", destination: "/search", permanent: false },
      { source: "/content", destination: "/blog", permanent: false },
      { source: "/acquisition", destination: "/visitors", permanent: false },
      { source: "/behaviour", destination: "/visitors", permanent: false },
      { source: "/conversions", destination: "/visitors", permanent: false },
    ];
  },
};

export default nextConfig;
