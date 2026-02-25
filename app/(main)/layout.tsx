/**
 * [INPUT]: Depends on next/link, next/navigation
 * [OUTPUT]: Main app layout with adaptive navigation (bottom tabs mobile, sidebar desktop)
 * [POS]: Layout wrapper for authenticated pages, provides responsive navigation
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PWAInstallPrompt } from "@/components/ui/pwa-install-prompt";

const tabs = [
  { href: "/", label: "首页", icon: "🏠" },
  { href: "/diary", label: "日记", icon: "📝" },
  { href: "/chat", label: "小灵", icon: "✨" },
  { href: "/checkin", label: "打卡", icon: "🔥" },
  { href: "/profile", label: "我的", icon: "👤" },
] as const;

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  /* Hide bottom tab bar on immersive sub-pages (writing/detail screens) */
  const hideTabBar = /^\/(diary|chat)\/.+/.test(pathname);

  return (
    <div className="min-h-dvh md:flex">
      <PWAInstallPrompt />
      {/* Desktop Sidebar — hidden on mobile */}
      <nav className="hidden md:flex md:flex-col md:w-56 lg:w-64 md:shrink-0 md:border-r md:border-surface-sunken md:bg-surface-raised md:h-dvh md:sticky md:top-0">
        <div className="px-5 pt-6 pb-4">
          <h1
            className="text-xl font-bold"
            style={{ fontFamily: "var(--font-display)" }}
          >
            灵记
          </h1>
          <p className="text-xs text-ink-tertiary mt-0.5">灵魂日记</p>
        </div>
        <div className="flex flex-col gap-1 px-3 flex-1">
          {tabs.map((tab) => {
            const isActive =
              tab.href === "/"
                ? pathname === "/"
                : pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-md)] text-sm transition ${
                  isActive
                    ? "bg-peach/10 text-peach font-medium"
                    : "text-ink-secondary hover:bg-surface-sunken hover:text-ink"
                }`}
              >
                <span className="text-lg">{tab.icon}</span>
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
        {/* Soul Portrait CTA at bottom of sidebar */}
        <div className="px-3 pb-4">
          <Link
            href="/cards"
            className="flex items-center gap-2 px-3 py-2.5 rounded-[var(--radius-md)] text-sm bg-gradient-to-r from-lavender/10 to-peach/10 text-ink-secondary hover:text-ink transition"
          >
            <span>🪞</span>
            <span>小灵眼中的你</span>
          </Link>
        </div>
      </nav>

      {/* Main Content */}
      <main className={`flex-1 ${hideTabBar ? "" : "pb-[calc(4rem+var(--safe-area-bottom))]"} md:pb-0`}>
        <div className="max-w-2xl mx-auto">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar — hidden on desktop + immersive sub-pages */}
      <nav className={`fixed bottom-0 left-0 right-0 bg-surface-raised/80 backdrop-blur-xl border-t border-surface-sunken pb-[var(--safe-area-bottom)] md:hidden ${hideTabBar ? "hidden" : ""}`}>
        <div className="flex justify-around items-center h-16">
          {tabs.map((tab) => {
            const isActive =
              tab.href === "/"
                ? pathname === "/"
                : pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 transition ${
                  isActive ? "text-peach" : "text-ink-tertiary"
                }`}
              >
                <span className="text-xl">{tab.icon}</span>
                <span className="text-[10px] font-medium">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
