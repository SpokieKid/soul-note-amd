/**
 * [INPUT]: Depends on @/lib/native-bridge's isNativeApp detection
 * [OUTPUT]: Exports DevtoolsGuard component (renders nothing, applies side effects)
 * [POS]: Security component of ui/, suppresses console + blocks DevTools shortcuts in production
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native-bridge";

const noop = () => {};

export function DevtoolsGuard() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (isNativeApp()) return;

    /* Suppress console output (keep error for React error boundaries) */
    console.log = noop;
    console.warn = noop;
    console.info = noop;
    console.debug = noop;

    const handleContextMenu = (e: MouseEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F12") { e.preventDefault(); return; }
      if (e.ctrlKey && e.shiftKey && ["I", "J", "C"].includes(e.key)) {
        e.preventDefault(); return;
      }
      if (e.ctrlKey && e.key === "u") { e.preventDefault(); return; }
      if (e.metaKey && e.altKey && ["i", "j", "c"].includes(e.key)) {
        e.preventDefault(); return;
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return null;
}
