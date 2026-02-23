/**
 * [INPUT]: Depends on globals.css for design tokens, LXGW WenKai font
 * [OUTPUT]: Root layout wrapping all pages
 * [POS]: Root layout of the app, sets metadata + font + PWA manifest
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import type { Metadata, Viewport } from "next";
import { DevtoolsGuard } from "@/components/ui/devtools-guard";
import { AnalyticsProvider } from "@/components/analytics-provider";
import "lxgw-wenkai-webfont/style.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "灵记 - 灵魂日记",
  description: "写日记，让小灵读懂你的灵魂",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "灵记",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#FFFDF7",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body className="bg-cream text-ink antialiased">
        <DevtoolsGuard />
        <AnalyticsProvider />
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js"))`,
          }}
        />
      </body>
    </html>
  );
}
