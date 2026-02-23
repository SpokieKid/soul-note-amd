/**
 * [INPUT]: Depends on react, lib/trial constants
 * [OUTPUT]: Exports TrialWelcomeModal — first-time welcome overlay for trial users
 * [POS]: One-time modal shown on dashboard, dismissed via localStorage flag
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect } from "react";
import { TRIAL_DIARY_LIMIT, TRIAL_CHAT_LIMIT } from "@/lib/trial";

const STORAGE_KEY = "lingji_trial_welcomed";

export default function TrialWelcomeModal() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEY)) {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-ink/30 backdrop-blur-sm"
        onClick={dismiss}
      />

      {/* Card */}
      <div className="relative w-full max-w-sm bg-surface-raised rounded-[var(--radius-xl)] p-8 shadow-[var(--shadow-lg)] text-center">
        <div className="text-5xl mb-4">✨</div>

        <h2
          className="text-xl font-bold mb-2"
          style={{ fontFamily: "var(--font-display)" }}
        >
          小灵准备了一份体验礼物
        </h2>

        <p className="text-sm text-ink-secondary leading-relaxed mb-6">
          在你决定之前，先和小灵相处一段时间吧
        </p>

        <div className="flex gap-3 mb-6">
          <div className="flex-1 bg-gradient-to-b from-[#FFE8E8] to-surface-raised rounded-[var(--radius-lg)] p-4">
            <p className="text-2xl mb-1">📝</p>
            <p
              className="text-lg font-bold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {TRIAL_DIARY_LIMIT} 篇
            </p>
            <p className="text-xs text-ink-tertiary">日记</p>
          </div>
          <div className="flex-1 bg-gradient-to-b from-[#F8F0FF] to-surface-raised rounded-[var(--radius-lg)] p-4">
            <p className="text-2xl mb-1">💬</p>
            <p
              className="text-lg font-bold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {TRIAL_CHAT_LIMIT} 次
            </p>
            <p className="text-xs text-ink-tertiary">和小灵对话</p>
          </div>
        </div>

        <button
          onClick={dismiss}
          className="w-full py-3 bg-peach text-white font-medium rounded-[var(--radius-lg)] active:scale-[0.98] transition"
        >
          开始体验
        </button>
      </div>
    </div>
  );
}
