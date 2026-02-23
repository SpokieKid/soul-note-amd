/**
 * [INPUT]: Depends on react, lib/trial types
 * [OUTPUT]: Exports TrialProgressBar — compact progress display for trial usage
 * [POS]: Shown on dashboard for trial users, with color gradient by usage percentage
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import type { TrialStatus } from "@/lib/trial";

interface Props {
  status: TrialStatus;
  onUpgrade: () => void;
}

function ProgressSegment({
  label,
  used,
  limit,
  icon,
}: {
  label: string;
  used: number;
  limit: number;
  icon: string;
}) {
  const ratio = limit > 0 ? used / limit : 0;
  const pct = Math.min(ratio * 100, 100);

  // Color gradient: mint → orange → peach
  const barColor =
    ratio > 0.9
      ? "#FF8A8A"
      : ratio > 0.7
        ? "#F5A623"
        : "#93C293";

  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className="text-xs">{icon}</span>
        <span className="text-xs text-ink-secondary truncate">{label}</span>
        <span className="text-xs font-medium ml-auto shrink-0">
          {used}/{limit}
        </span>
      </div>
      <div className="h-2 bg-surface-sunken rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            minWidth: used > 0 ? "8px" : "0",
            backgroundColor: barColor,
          }}
        />
      </div>
    </div>
  );
}

export default function TrialProgressBar({ status, onUpgrade }: Props) {
  if (status.plan !== "trial") return null;

  return (
    <button
      onClick={onUpgrade}
      className="w-full bg-surface-raised rounded-[var(--radius-lg)] p-3.5 shadow-[var(--shadow-sm)] active:scale-[0.99] transition text-left"
    >
      <div className="flex gap-4">
        <ProgressSegment
          icon="📝"
          label="日记"
          used={status.diariesUsed}
          limit={status.diariesLimit}
        />
        <ProgressSegment
          icon="💬"
          label="小灵对话"
          used={status.chatsUsed}
          limit={status.chatsLimit}
        />
      </div>
      <p className="text-[10px] text-ink-tertiary mt-2 text-center">
        体验进度 · 点击了解完整版
      </p>
    </button>
  );
}
