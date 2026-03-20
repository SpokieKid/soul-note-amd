import type { NextConfig } from "next";

const isMobileBuild = process.env.BUILD_TARGET === "mobile";

/* ── Shared Config ────────────────────────────────────────────────── */

const sharedConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  images: {
    unoptimized: isMobileBuild,
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
};

/* ── Mobile Build (Capacitor static export) ───────────────────────── */

const mobileConfig: NextConfig = {
  ...sharedConfig,
  output: "export",
  distDir: "dist",
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
};

/* ── Web Build (Vercel SSR) ───────────────────────────────────────── */

const webConfig: NextConfig = {
  ...sharedConfig,
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
  rewrites: async () => [
    { source: "/ga/js", destination: "https://www.googletagmanager.com/gtag/js" },
    { source: "/ga/:path*", destination: "https://www.google-analytics.com/:path*" },
  ],
};

export default isMobileBuild ? mobileConfig : webConfig;
