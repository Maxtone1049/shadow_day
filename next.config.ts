import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework in response headers.
  poweredByHeader: false,
  // Never ship readable source maps of the browser code in production.
  productionBrowserSourceMaps: false,
  images: {
    // Images are compressed and served as AVIF or WebP at the right size for each screen.
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 414, 640, 768, 1024, 1280, 1600],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [],
    dangerouslyAllowSVG: false,
  },
  compress: true,
  async redirects() {
    return [
      // One canonical address per page: no trailing-slash duplicates, old paths redirect.
      { source: "/privacy", destination: "/legal/privacy", permanent: true },
      { source: "/terms", destination: "/legal/terms", permanent: true },
      { source: "/refunds", destination: "/legal/refunds", permanent: true },
      { source: "/cookies", destination: "/legal/cookies", permanent: true },
    ];
  },
  trailingSlash: false,
};

export default nextConfig;
