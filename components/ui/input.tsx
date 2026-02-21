/**
 * [INPUT]: Depends on React, Tailwind design tokens
 * [OUTPUT]: Exports Input component with 3 variants
 * [POS]: Core atom for text input, used in diary editor, search, forms
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { InputHTMLAttributes, forwardRef } from "react";

type Variant = "default" | "filled" | "minimal";

const variantStyles: Record<Variant, string> = {
  default:
    "bg-surface-sunken border border-transparent focus:border-peach/30 focus:ring-2 focus:ring-peach/10",
  filled:
    "bg-surface-raised border border-surface-sunken focus:border-peach/30 focus:ring-2 focus:ring-peach/10",
  minimal:
    "bg-transparent border-b border-surface-sunken focus:border-peach rounded-none",
};

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  variant?: Variant;
  label?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ variant = "default", label, className = "", ...props }, ref) => (
    <div className="w-full">
      {label && (
        <label className="block text-sm text-ink-secondary mb-1.5">
          {label}
        </label>
      )}
      <input
        ref={ref}
        className={`w-full px-4 py-3 rounded-[var(--radius-md)] text-ink placeholder:text-ink-tertiary outline-none transition ${variantStyles[variant]} ${className}`}
        {...props}
      />
    </div>
  )
);

Input.displayName = "Input";
