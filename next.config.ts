/**
 * [INPUT]: Depends on nextjs-obfuscator for production code protection
 * [OUTPUT]: Exports Next.js configuration with security headers + JS obfuscation + GA4 proxy rewrites
 * [POS]: Root config — controls build behavior, security headers, and source protection
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import type { NextConfig } from "next";
import createNextJsObfuscator from "nextjs-obfuscator";

/* ── Security Headers ─────────────────────────────────────────────── */

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self'",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "worker-src 'self'",
    ].join("; "),
  },
];

/* ── JS Obfuscator (production only) ─────────────────────────────── */

const withObfuscator = createNextJsObfuscator(
  {
    compact: true,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    debugProtection: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: "hexadecimal",
    renameGlobals: false,
    selfDefending: false,
    stringArray: true,
    stringArrayCallsTransform: true,
    stringArrayEncoding: ["base64"],
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayThreshold: 0.75,
    transformObjectKeys: true,
    unicodeEscapeSequence: false,
  },
  {
    enabled: "detect",
    log: false,
  },
);

/* ── Next.js Config ───────────────────────────────────────────────── */

const nextConfig: NextConfig = {
  output: 'export',
  distDir: 'dist',
  productionBrowserSourceMaps: false,
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: securityHeaders,
    },
    {
      source: "/manifest.json",
      headers: [
        { key: "Content-Type", value: "application/manifest+json" },
      ],
    },
  ],
  rewrites: async () => [
    {
      source: "/ga/js",
      destination: "https://www.googletagmanager.com/gtag/js",
    },
    {
      source: "/ga/:path*",
      destination: "https://www.google-analytics.com/:path*",
    },
  ],
};

export default withObfuscator(nextConfig);
