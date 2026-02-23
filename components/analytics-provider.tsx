/**
 * [INPUT]: Depends on lib/analytics (initGA, trackPageView), lib/native-bridge (isNativeApp)
 * [OUTPUT]: Exports AnalyticsProvider — client component that initializes GA4 + tracks routes
 * [POS]: Global wrapper in root layout, fires page_view on every navigation
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { initGA, trackPageView } from "@/lib/analytics";
import { isNativeApp } from "@/lib/native-bridge";

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";

export function AnalyticsProvider() {
  const pathname = usePathname();
  const prevPath = useRef<string>("");

  /* Initialize GA4 once */
  useEffect(() => {
    if (!GA_ID) return;
    initGA(GA_ID);

    /* Set platform user property for native vs web segmentation */
    if (typeof window !== "undefined" && window.gtag) {
      window.gtag("set", "user_properties", {
        platform: isNativeApp() ? "ios" : "web",
      });
    }
  }, []);

  /* Track route changes */
  useEffect(() => {
    if (!GA_ID || pathname === prevPath.current) return;
    prevPath.current = pathname;
    trackPageView(pathname);
  }, [pathname]);

  return null;
}
