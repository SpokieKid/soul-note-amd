/**
 * [INPUT]: Depends on /api/profile, /api/profile/export, /api/referral/generate, /api/referral/codes, /api/trial,
 *          lib/supabase/client, lib/card-generator, lib/share, lib/native-bridge, lib/analytics,
 *          components/ui (Button, Avatar), components/cards/soul-letter-card
 * [OUTPUT]: Profile page with account info, 灵签 referral section (paid), diary export, logout, account deletion
 * [POS]: "我的" tab — user account management, referral distribution, and data portability
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import { Button, Avatar } from "@/components/ui";
import { SoulLetterCard, SoulLetterData } from "@/components/cards/soul-letter-card";
import { shareToXiaohongshu, generateSoulLetterCaption } from "@/lib/share";
import { captureCardAsDataUrl, captureCard, saveToGallery } from "@/lib/card-generator";
import { isNativeApp, shareCardNative, haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";

interface ProfileData {
  email: string;
  created_at: string;
}

interface ReferralCode {
  id: string;
  code: string;
  soul_insight: string;
  status: "active" | "redeemed" | "expired";
  created_at: string;
}

interface ReferralInfo {
  codes: ReferralCode[];
  monthly: { used: number; limit: number; remaining: number };
}

type LetterStatus = "idle" | "generating" | "ready" | "saving" | "sharing";

function buildInviteMessage(code: string): string {
  return `我在灵记写日记，小灵帮我看见了自己没注意到的情绪。推荐给你，也和自己的日记聊聊。\n\n邀请码：${code}\n\n浏览器输入 LingJi.One，开始聊聊`;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [plan, setPlan] = useState<string>("trial");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Referral state
  const [referral, setReferral] = useState<ReferralInfo | null>(null);
  const [letterStatus, setLetterStatus] = useState<LetterStatus>("idle");
  const [letterData, setLetterData] = useState<SoulLetterData | null>(null);
  const [letterError, setLetterError] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);

  // History card re-render for download
  const [historyCardData, setHistoryCardData] = useState<SoulLetterData | null>(null);
  const [downloadingCodeId, setDownloadingCodeId] = useState<string | null>(null);
  const historyCardRef = useRef<HTMLDivElement>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("/api/profile").then((r) => r.json()),
      fetch("/api/trial").then((r) => r.json()),
    ])
      .then(([profileJson, trialJson]) => {
        setProfile(profileJson.data);
        setPlan(trialJson.plan || "trial");
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Load referral codes for paid users
  useEffect(() => {
    if (plan !== "paid") return;
    fetch("/api/referral/codes")
      .then((r) => r.json())
      .then((json) => setReferral(json))
      .catch(() => {});
  }, [plan]);

  function refreshCodes() {
    fetch("/api/referral/codes")
      .then((r) => r.json())
      .then((json) => setReferral(json))
      .catch(() => {});
  }

  async function generateLetter() {
    setLetterStatus("generating");
    setLetterError("");

    try {
      const res = await fetch("/api/referral/generate", { method: "POST" });
      const json = await res.json();

      if (!res.ok) {
        setLetterError(json.error || "生成失败");
        setLetterStatus("idle");
        return;
      }

      setLetterData({ insight: json.insight, code: json.code });
      trackEvent("soul_letter_generate");
      setLetterStatus("ready");
      refreshCodes();
    } catch {
      setLetterError("网络错误，请重试");
      setLetterStatus("idle");
    }
  }

  async function downloadCard() {
    if (!cardRef.current) return;
    setLetterStatus("saving");

    try {
      if (isNativeApp()) {
        const dataUrl = await captureCardAsDataUrl(cardRef.current);
        shareCardNative(dataUrl, "");
        haptic("success");
      } else {
        const blob = await captureCard(cardRef.current);
        await saveToGallery(blob, "lingji-lingqian.png");
      }
      trackEvent("soul_letter_download");
      showToast("图片已保存");
    } catch {
      showToast("保存失败，请重试");
    }
    setLetterStatus("ready");
  }

  async function shareLetter() {
    if (!cardRef.current || !letterData) return;
    setLetterStatus("sharing");
    const caption = generateSoulLetterCaption(letterData.insight);

    try {
      if (isNativeApp()) {
        const dataUrl = await captureCardAsDataUrl(cardRef.current);
        shareCardNative(dataUrl, caption);
        haptic("success");
      } else {
        await shareToXiaohongshu({
          cardElement: cardRef.current,
          caption,
          filename: "lingji-lingqian.png",
        });
      }
      trackEvent("soul_letter_share");
      showToast("图片已保存，文案已复制");
    } catch {
      // Share failed silently
    }
    setLetterStatus("ready");
  }

  async function copyInviteMessage(code: string) {
    const msg = buildInviteMessage(code);
    try {
      await navigator.clipboard.writeText(msg);
      if (isNativeApp()) haptic("success");
      trackEvent("soul_letter_copy_code");
      showToast("已复制邀请信息");
    } catch {
      showToast("复制失败，请手动复制");
    }
  }

  async function downloadHistoryCard(c: ReferralCode) {
    setDownloadingCodeId(c.id);
    setHistoryCardData({ insight: c.soul_insight, code: c.code });

    // Wait for React to paint the hidden card
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    try {
      if (!historyCardRef.current) throw new Error("Card not rendered");

      if (isNativeApp()) {
        const dataUrl = await captureCardAsDataUrl(historyCardRef.current);
        shareCardNative(dataUrl, "");
        haptic("success");
      } else {
        const blob = await captureCard(historyCardRef.current);
        await saveToGallery(blob, "lingji-lingqian.png");
      }
      trackEvent("soul_letter_history_download");
      showToast("图片已保存");
    } catch {
      showToast("保存失败，请重试");
    }
    setDownloadingCodeId(null);
    setHistoryCardData(null);
  }

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch("/api/profile/export");
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.headers.get("Content-Disposition")
        ?.split("filename=")[1]
        ?.replace(/"/g, "") ?? "lingji-diary.json";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    const supabase = createBrowserClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch("/api/profile", { method: "DELETE" });
      if (!res.ok) {
        setDeleting(false);
        return;
      }
      const supabase = createBrowserClient();
      await supabase.auth.signOut();
      router.replace("/login");
    } catch {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="w-8 h-8 border-2 border-peach border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const createdDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  const isPaid = plan === "paid";
  const isBusy = letterStatus === "saving" || letterStatus === "sharing";

  return (
    <div className="px-4 md:px-6 pt-[calc(var(--safe-area-top)+1rem)] md:pt-8 pb-8 space-y-6">
      {/* Header */}
      <h1
        className="text-2xl font-bold"
        style={{ fontFamily: "var(--font-display)" }}
      >
        我的
      </h1>

      {/* Account Info */}
      <section className="bg-surface-raised rounded-[var(--radius-xl)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex items-center gap-4">
          <Avatar size="lg" fallback="👤" />
          <div className="min-w-0 flex-1">
            <p className="text-base font-medium text-ink truncate">
              {profile?.email ?? "..."}
            </p>
            {createdDate && (
              <p className="text-xs text-ink-tertiary mt-0.5">
                {createdDate} 加入
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 灵签 Section — paid users only */}
      {isPaid && (
        <section className="bg-surface-raised rounded-[var(--radius-xl)] shadow-[var(--shadow-sm)] overflow-hidden">
          {/* Section header */}
          <div className="px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-lg">🎋</span>
              <div>
                <p className="text-sm font-medium text-ink">灵签</p>
                <p className="text-[11px] text-ink-tertiary">分享给在意的人</p>
              </div>
            </div>
            {referral && (
              <span className="text-xs text-ink-tertiary">
                本月 {referral.monthly.remaining}/{referral.monthly.limit}
              </span>
            )}
          </div>

          <div className="border-t border-surface-sunken" />

          {/* Generate / Preview area */}
          <div className="px-5 py-4">
            {letterStatus === "idle" && (
              <div className="space-y-3">
                <Button size="full" onClick={generateLetter}>
                  生成灵签
                </Button>
                {letterError && (
                  <p className="text-xs text-mood-angry text-center">{letterError}</p>
                )}
              </div>
            )}

            {letterStatus === "generating" && (
              <div className="flex flex-col items-center gap-3 py-8">
                <div className="w-7 h-7 border-2 border-lavender border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-ink-secondary">
                  小灵正在感受你的文字...
                </p>
              </div>
            )}

            {letterStatus !== "idle" && letterStatus !== "generating" && letterData && (
              <div className="space-y-4">
                {/* Card preview */}
                <div className="flex justify-center">
                  <div className="w-full max-w-[375px]">
                    <div
                      ref={cardRef}
                      className="rounded-[var(--radius-xl)] overflow-hidden shadow-[var(--shadow-lg)]"
                    >
                      <SoulLetterCard data={letterData} />
                    </div>
                  </div>
                </div>

                {/* Primary action: save image */}
                <Button
                  size="full"
                  onClick={downloadCard}
                  disabled={isBusy}
                >
                  {letterStatus === "saving" ? "保存中..." : "保存图片"}
                </Button>

                {/* Secondary actions */}
                <div className="flex items-center justify-center gap-4 text-sm">
                  <button
                    onClick={() => { setLetterStatus("idle"); setLetterData(null); }}
                    className="text-ink-secondary hover:text-ink transition"
                    disabled={isBusy}
                  >
                    重新生成
                  </button>
                  <span className="text-ink-tertiary">·</span>
                  <button
                    onClick={shareLetter}
                    className="text-ink-secondary hover:text-ink transition"
                    disabled={isBusy}
                  >
                    {letterStatus === "sharing" ? "分享中..." : "分享到小红书"}
                  </button>
                </div>

                {/* Tappable code line — copies invite message */}
                <button
                  onClick={() => copyInviteMessage(letterData.code)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[var(--radius-md)] bg-surface-sunken active:bg-surface-sunken/80 transition"
                >
                  <span className="text-xs text-ink font-mono">{letterData.code}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ink-tertiary">
                    <rect x="9" y="9" width="13" height="13" rx="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  <span className="text-[11px] text-ink-tertiary">复制邀请信息</span>
                </button>
                <p className="text-[10px] text-ink-tertiary text-center">72小时内有效</p>
              </div>
            )}
          </div>

          {/* Previous codes list */}
          {referral && referral.codes.length > 0 && (
            <>
              <div className="border-t border-surface-sunken" />
              <div className="px-5 py-3">
                <p className="text-[11px] text-ink-tertiary mb-2">历史灵签</p>
                <div className="space-y-2">
                  {referral.codes.slice(0, 5).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-ink font-mono">{c.code}</span>
                      <div className="flex items-center gap-2">
                        {c.status === "active" && (
                          <>
                            {/* Copy */}
                            <button
                              onClick={() => copyInviteMessage(c.code)}
                              className="p-1 text-ink-tertiary hover:text-ink active:scale-90 transition"
                              title="复制邀请信息"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="9" y="9" width="13" height="13" rx="2" />
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                              </svg>
                            </button>
                            {/* Download */}
                            <button
                              onClick={() => downloadHistoryCard(c)}
                              disabled={downloadingCodeId === c.id}
                              className="p-1 text-ink-tertiary hover:text-ink active:scale-90 transition disabled:opacity-50"
                              title="保存图片"
                            >
                              {downloadingCodeId === c.id ? (
                                <div className="w-3.5 h-3.5 border border-ink-tertiary border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                  <polyline points="7 10 12 15 17 10" />
                                  <line x1="12" y1="15" x2="12" y2="3" />
                                </svg>
                              )}
                            </button>
                          </>
                        )}
                        <CodeStatusBadge status={c.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* Actions */}
      <section className="bg-surface-raised rounded-[var(--radius-xl)] shadow-[var(--shadow-sm)] divide-y divide-surface-sunken">
        {/* Export */}
        <button
          onClick={handleExport}
          disabled={exporting}
          className="w-full flex items-center justify-between px-5 py-4 active:bg-surface-sunken transition"
        >
          <div className="flex items-center gap-3">
            <span className="text-lg">📦</span>
            <span className="text-sm text-ink">导出所有日记</span>
          </div>
          <span className="text-xs text-ink-tertiary">
            {exporting ? "导出中..." : "JSON"}
          </span>
        </button>

        {/* Logout */}
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full flex items-center gap-3 px-5 py-4 active:bg-surface-sunken transition"
        >
          <span className="text-lg">🚪</span>
          <span className="text-sm text-ink">
            {loggingOut ? "退出中..." : "退出登录"}
          </span>
        </button>
      </section>

      {/* Danger Zone */}
      <section className="bg-surface-raised rounded-[var(--radius-xl)] shadow-[var(--shadow-sm)]">
        {showDelete ? (
          <div className="px-5 py-4 space-y-3">
            <p className="text-sm text-mood-angry font-medium">
              确认删除账号?
            </p>
            <p className="text-xs text-ink-secondary leading-relaxed">
              此操作将永久删除你的所有日记、打卡记录、对话历史等数据，且无法恢复。
            </p>
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowDelete(false)}
                disabled={deleting}
              >
                取消
              </Button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-3 py-1.5 text-sm font-medium text-white bg-mood-angry rounded-[var(--radius-md)] active:scale-[0.98] transition disabled:opacity-50"
              >
                {deleting ? "删除中..." : "确认删除"}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowDelete(true)}
            className="w-full flex items-center gap-3 px-5 py-4 active:bg-surface-sunken transition"
          >
            <span className="text-lg">⚠️</span>
            <span className="text-sm text-mood-angry">删除账号</span>
          </button>
        )}
      </section>

      {/* Hidden card for history re-download */}
      {historyCardData && (
        <div className="fixed -left-[9999px]" aria-hidden>
          <div ref={historyCardRef}>
            <SoulLetterCard data={historyCardData} />
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-[calc(var(--safe-area-bottom)+5rem)] left-1/2 -translate-x-1/2 z-50 bg-ink/80 text-white text-sm px-4 py-2 rounded-full shadow-[var(--shadow-md)] animate-[fadeInUp_0.2s_ease-out]">
          {toast}
        </div>
      )}
    </div>
  );
}

function CodeStatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; color: string }> = {
    active: { label: "有效", color: "var(--color-mint)" },
    redeemed: { label: "已使用", color: "var(--color-lavender)" },
    expired: { label: "已过期", color: "var(--color-ink-tertiary)" },
  };
  const { label, color } = config[status] || config.expired;
  return (
    <span
      className="px-1.5 py-0.5 rounded-full text-[10px]"
      style={{ color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}
    >
      {label}
    </span>
  );
}
