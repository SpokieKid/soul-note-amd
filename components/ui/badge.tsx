/**
 * [INPUT]: Depends on React, Tailwind design tokens
 * [OUTPUT]: Exports Badge component for counts and status indicators
 * [POS]: Atom for notifications, streak counts, achievement indicators
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

interface BadgeProps {
  children: React.ReactNode;
  variant?: "peach" | "lavender" | "mint" | "neutral";
  className?: string;
}

const variantStyles = {
  peach: "bg-peach/10 text-peach-dark",
  lavender: "bg-lavender/10 text-lavender-dark",
  mint: "bg-mint/10 text-mint",
  neutral: "bg-surface-sunken text-ink-secondary",
};

export function Badge({ children, variant = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center justify-center min-w-[1.25rem] px-1.5 py-0.5 text-xs font-bold rounded-[var(--radius-full)] ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
