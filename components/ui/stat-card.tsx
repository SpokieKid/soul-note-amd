/**
 * [INPUT]: Depends on React, Tailwind design tokens
 * [OUTPUT]: Exports StatCard component for data insights display
 * [POS]: Molecule for insights page, dashboard stats
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

interface StatCardProps {
  label: string;
  value: string | number;
  unit?: string;
  icon?: string;
  className?: string;
}

export function StatCard({ label, value, unit, icon, className = "" }: StatCardProps) {
  return (
    <div
      className={`bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] ${className}`}
    >
      {icon && <span className="text-2xl mb-2 block">{icon}</span>}
      <p className="text-xs text-ink-secondary">{label}</p>
      <div className="flex items-baseline gap-1 mt-1">
        <span
          className="text-2xl font-bold"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {value}
        </span>
        {unit && <span className="text-xs text-ink-tertiary">{unit}</span>}
      </div>
    </div>
  );
}
