/**
 * [INPUT]: Depends on lib/native-bridge (isNativeApp detection)
 * [OUTPUT]: Exports PWAInstallPrompt — first-time onboarding bottom sheet
 * [POS]: Guides mobile browser users to add PWA to home screen, auto-hides in standalone/native
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect } from "react";
import { isNativeApp } from "@/lib/native-bridge";

const STORAGE_KEY = "lingji-pwa-prompt-dismissed";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as /* eslint-disable-line */ any).standalone === true
  );
}

function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export function PWAInstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(true);

  useEffect(() => {
    if (isNativeApp() || isStandalone()) return;
    if (localStorage.getItem(STORAGE_KEY)) return;

    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (!isMobile) return;

    setIos(isIOS());
    const timer = setTimeout(() => setVisible(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  const dismiss = () => {
    setVisible(false);
    localStorage.setItem(STORAGE_KEY, "1");
  };

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      onClick={dismiss}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm animate-[fadeIn_0.2s_ease]" />

      {/* Sheet */}
      <div
        className="relative bg-cream w-full max-w-lg rounded-t-[28px] px-6 pt-6 pb-[calc(1.5rem+var(--safe-area-bottom))] animate-[slideUp_0.35s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle bar */}
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-ink-tertiary/40" />

        {/* Header */}
        <div className="text-center mb-5 mt-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-[var(--radius-xl)] bg-gradient-to-br from-peach/20 to-lavender/20 mb-3">
            <span className="text-3xl">📲</span>
          </div>
          <h2
            className="text-lg font-bold"
            style={{ fontFamily: "var(--font-display)" }}
          >
            把灵记添加到桌面
          </h2>
          <p className="text-sm text-ink-secondary mt-1">
            像 App 一样打开，全屏体验更沉浸
          </p>
        </div>

        {/* Steps */}
        <div className="space-y-3 mb-5">
          {ios ? (
            <>
              <Step
                num={1}
                icon={
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1="12" y1="2" x2="12" y2="15" />
                  </svg>
                }
                text="点击 Safari 底部的"
                highlight="分享按钮"
              />
              <Step
                num={2}
                icon={<span className="text-lg leading-none">+</span>}
                text="向下滑动，选择"
                highlight="添加到主屏幕"
              />
              <Step
                num={3}
                icon={<span className="text-base leading-none">✓</span>}
                text="点击右上角"
                highlight="添加"
              />
            </>
          ) : (
            <>
              <Step
                num={1}
                icon={<span className="text-lg font-bold leading-none">⋮</span>}
                text="点击浏览器右上角"
                highlight="菜单按钮"
              />
              <Step
                num={2}
                icon={<span className="text-lg leading-none">+</span>}
                text="选择"
                highlight="添加到主屏幕"
              />
              <Step
                num={3}
                icon={<span className="text-base leading-none">✓</span>}
                text="点击"
                highlight="安装"
              />
            </>
          )}
        </div>

        {/* CTA */}
        <button
          onClick={dismiss}
          className="w-full py-3.5 bg-peach text-white font-medium rounded-[var(--radius-lg)] active:scale-[0.98] transition shadow-[var(--shadow-md)]"
        >
          我知道了
        </button>
      </div>
    </div>
  );
}

function Step({
  num,
  icon,
  text,
  highlight,
}: {
  num: number;
  icon: React.ReactNode;
  text: string;
  highlight: string;
}) {
  return (
    <div className="flex items-center gap-3 bg-surface-raised rounded-[var(--radius-md)] p-3 shadow-[var(--shadow-sm)]">
      <div className="w-8 h-8 rounded-full bg-peach/10 text-peach flex items-center justify-center shrink-0">
        {icon}
      </div>
      <p className="text-sm text-ink-secondary">
        <span className="text-ink-tertiary mr-1">{num}.</span>
        {text}
        <span className="font-medium text-ink ml-0.5">{highlight}</span>
      </p>
    </div>
  );
}
