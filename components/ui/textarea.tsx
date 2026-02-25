/**
 * [INPUT]: Depends on React, Tailwind design tokens
 * [OUTPUT]: Exports Textarea component for diary writing
 * [POS]: Core atom for multi-line text, primary use in diary editor
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { TextareaHTMLAttributes, forwardRef, useEffect, useRef } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  autoResize?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ autoResize = true, className = "", ...props }, ref) => {
    const innerRef = useRef<HTMLTextAreaElement | null>(null);

    useEffect(() => {
      const el = innerRef.current;
      if (!el || !autoResize) return;

      const resize = () => {
        const scrollY = window.scrollY;
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
        window.scrollTo(0, scrollY);
      };

      resize();
      el.addEventListener("input", resize);
      return () => el.removeEventListener("input", resize);
    }, [autoResize]);

    return (
      <textarea
        ref={(node) => {
          innerRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        className={`w-full px-4 py-3 bg-transparent text-ink placeholder:text-ink-tertiary outline-none resize-none transition ${className}`}
        style={{ fontFamily: "var(--font-display)", lineHeight: 1.8 }}
        {...props}
      />
    );
  }
);

Textarea.displayName = "Textarea";
