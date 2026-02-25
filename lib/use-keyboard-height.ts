/**
 * [INPUT]: Depends on window.visualViewport API
 * [OUTPUT]: Exports useKeyboardHeight hook (returns keyboard height in px)
 * [POS]: Reusable keyboard-avoidance primitive for any page with text input
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect } from "react";

/**
 * Detect on-screen keyboard height via the Visual Viewport API.
 * Returns 0 when keyboard is hidden, positive px value when visible.
 * Works on Android Chrome, iOS Safari, and WKWebView.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      const kbH = window.innerHeight - vv.height;
      setHeight(kbH > 50 ? kbH : 0);
    };

    vv.addEventListener("resize", update);
    return () => vv.removeEventListener("resize", update);
  }, []);

  return height;
}
