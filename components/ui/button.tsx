/**
 * [INPUT]: Depends on React, Tailwind design tokens
 * [OUTPUT]: Exports Button component with 4 variants
 * [POS]: Core atom of the design system, used everywhere
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "ai";

const variantStyles: Record<Variant, string> = {
  primary:
    "bg-peach text-white hover:bg-peach-dark active:scale-[0.97] shadow-[var(--shadow-sm)]",
  secondary:
    "bg-surface-raised text-ink border border-surface-sunken hover:bg-surface-sunken active:scale-[0.97]",
  ghost:
    "bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-sunken active:scale-[0.97]",
  ai:
    "bg-lavender text-white hover:bg-lavender-dark active:scale-[0.97] shadow-[var(--shadow-sm)]",
};

const sizeStyles = {
  sm: "px-3 py-1.5 text-sm rounded-[var(--radius-md)]",
  md: "px-5 py-2.5 text-sm rounded-[var(--radius-lg)]",
  lg: "px-6 py-3 text-base rounded-[var(--radius-lg)]",
  full: "w-full py-3 text-base rounded-[var(--radius-lg)]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof sizeStyles;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", className = "", children, ...props }, ref) => (
    <button
      ref={ref}
      className={`font-medium transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
);

Button.displayName = "Button";
