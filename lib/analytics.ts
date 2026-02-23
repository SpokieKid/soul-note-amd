/**
 * [INPUT]: Depends on NEXT_PUBLIC_GA_MEASUREMENT_ID env var, window.gtag global
 * [OUTPUT]: Exports initGA, trackPageView, trackEvent for GA4 analytics
 * [POS]: Analytics layer — all GA4 interaction goes through this module
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

/* ── Types ────────────────────────────────────────────────────────── */

type GtagCommand = "config" | "event" | "set";

declare global {
  interface Window {
    gtag: (command: GtagCommand, target: string, params?: Record<string, unknown>) => void;
    dataLayer: unknown[];
  }
}

/* ── State ────────────────────────────────────────────────────────── */

let initialized = false;

/* ── Init ─────────────────────────────────────────────────────────── */

export function initGA(measurementId: string) {
  if (initialized || typeof window === "undefined" || !measurementId) return;

  /* dataLayer bootstrap */
  window.dataLayer = window.dataLayer || [];
  window.gtag = function (...args: [GtagCommand, string, Record<string, unknown>?]) {
    window.dataLayer.push(args);
  };
  window.gtag("set", "linker", { accept_incoming: true });

  /* Load gtag.js through our reverse proxy (bypasses GFW) */
  const script = document.createElement("script");
  script.async = true;
  script.src = `/ga/js?id=${measurementId}`;
  document.head.appendChild(script);

  /* Configure: route collection through proxy too */
  window.gtag("config", measurementId, {
    transport_url: `${window.location.origin}/ga`,
    first_party_collection: true,
    send_page_view: false,
  });

  initialized = true;
}

/* ── Track ────────────────────────────────────────────────────────── */

export function trackPageView(path: string) {
  if (!initialized) return;
  window.gtag("event", "page_view", { page_path: path });
}

export function trackEvent(name: string, params?: Record<string, unknown>) {
  if (!initialized) return;
  window.gtag("event", name, params);
}
