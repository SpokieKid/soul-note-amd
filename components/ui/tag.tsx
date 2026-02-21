/**
 * [INPUT]: Depends on React, Tailwind design tokens
 * [OUTPUT]: Exports Tag component with 3 variants
 * [POS]: Atom for labels, mood tags, diary tags
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

type Variant = "default" | "mood" | "outline";

const variantStyles: Record<Variant, string> = {
  default: "bg-surface-sunken text-ink-secondary",
  mood: "text-white",
  outline: "bg-transparent border border-surface-sunken text-ink-secondary",
};

interface TagProps {
  children: React.ReactNode;
  variant?: Variant;
  color?: string;
  className?: string;
}

export function Tag({ children, variant = "default", color, className = "" }: TagProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-[var(--radius-full)] ${variantStyles[variant]} ${className}`}
      style={color ? { backgroundColor: color } : undefined}
    >
      {children}
    </span>
  );
}
