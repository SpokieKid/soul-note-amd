/**
 * [INPUT]: Depends on react, lib/trial types
 * [OUTPUT]: Exports TrialLimitModal — upgrade prompt / limit-reached conversion modal
 * [POS]: Conversion touchpoint guiding users to Xiaohongshu note for purchase
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import type { TrialStatus } from "@/lib/trial";

interface Props {
  type: "diary" | "chat";
  status?: TrialStatus;
  onClose: () => void;
}

const XHS_NOTE_URL = "http://xhslink.com/o/5iNzEhAQYkF";

export default function TrialLimitModal({ type, status, onClose }: Props) {
  const diariesUsed = status?.diariesUsed ?? 0;
  const chatsUsed = status?.chatsUsed ?? 0;
  const diaryExhausted = status ? status.diariesUsed >= status.diariesLimit : true;
  const chatExhausted = status ? status.chatsUsed >= status.chatsLimit : true;
  const isExhausted = type === "diary" ? diaryExhausted : chatExhausted;

  const title = isExhausted
    ? (type === "diary" ? "日记体验已用完" : "对话体验已用完")
    : "解锁完整版灵记";

  const message = isExhausted
    ? (type === "diary"
        ? `小灵陪你写了 ${diariesUsed} 篇日记，见证了你的心路历程。`
        : `你和小灵聊了 ${chatsUsed} 次，小灵还有好多话想对你说。`)
    : (diariesUsed > 0 || chatsUsed > 0
        ? `小灵已经陪你写了 ${diariesUsed} 篇日记、聊了 ${chatsUsed} 次天，想继续？`
        : "解锁无限日记和对话，让小灵一直陪着你。");

  function openNote() {
    window.open(XHS_NOTE_URL, "_blank");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-ink/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Card */}
      <div className="relative w-full max-w-sm bg-surface-raised rounded-[var(--radius-xl)] p-8 shadow-[var(--shadow-lg)] text-center">
        <div className="text-4xl mb-4">🌸</div>

        <h2
          className="text-lg font-bold mb-2"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {title}
        </h2>

        <p className="text-sm text-ink-secondary leading-relaxed mb-6">
          {message}
        </p>

        {/* Purchase instructions */}
        <div className="bg-surface-sunken rounded-[var(--radius-md)] p-4 mb-5 text-left">
          <p className="text-xs text-ink-tertiary mb-2">购买方式</p>
          <div className="flex items-start gap-2 text-sm text-ink leading-relaxed">
            <span className="shrink-0">1.</span>
            <span>点击下方按钮，打开小红书笔记</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-ink leading-relaxed">
            <span className="shrink-0">2.</span>
            <span>下拉到底部，找到关联商品</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-ink leading-relaxed">
            <span className="shrink-0">3.</span>
            <span>购买后会收到邀请码，回来激活即可</span>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 text-ink-secondary text-sm rounded-[var(--radius-lg)] bg-surface-sunken active:scale-[0.98] transition"
          >
            稍后再说
          </button>
          <button
            onClick={openNote}
            className="flex-1 py-2.5 bg-peach text-white text-sm font-medium rounded-[var(--radius-lg)] active:scale-[0.98] transition"
          >
            去小红书购买
          </button>
        </div>
      </div>
    </div>
  );
}
