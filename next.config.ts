import type { NextConfig } from "next";

/* ── Mobile Build Config (Capacitor) ─────────────────────────────── */

const mobileConfig: NextConfig = {
  output: 'export',
  distDir: 'dist',
  productionBrowserSourceMaps: false,
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  // Disable features not needed for static export
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default mobileConfig;
