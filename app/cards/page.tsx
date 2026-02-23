/**
 * [INPUT]: Depends on /api/cards, components/cards/soul-portrait, lib/share
 * [OUTPUT]: Card generation + sharing page
 * [POS]: Entry point for the viral soul portrait feature
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useRef } from "react";
import { SoulPortraitCard, SoulPortraitData } from "@/components/cards/soul-portrait";
import { shareToXiaohongshu, generateSoulPortraitCaption } from "@/lib/share";
import { captureCardAsDataUrl } from "@/lib/card-generator";
import { Button } from "@/components/ui";
import Link from "next/link";
import { isNativeApp, shareCardNative, haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";

type Status = "idle" | "generating" | "ready" | "sharing" | "shared" | "error";

export default function CardsPage() {
  const [status, setStatus] = useState<Status>("idle");
  const [portrait, setPortrait] = useState<SoulPortraitData | null>(null);
  const [error, setError] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);

  async function generate() {
    setStatus("generating");
    setError("");

    try {
      const res = await fetch("/api/cards", { method: "POST" });
      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "生成失败");
        setStatus("error");
        return;
      }

      setPortrait(json.data);
      trackEvent("card_generate");
      setStatus("ready");
    } catch {
      setError("网络错误，请重试");
      setStatus("error");
    }
  }

  async function share() {
    if (!cardRef.current || !portrait) return;
    setStatus("sharing");
    const caption = generateSoulPortraitCaption(portrait.diaryCount, portrait.oneLiner);

    try {
      if (isNativeApp()) {
        const dataUrl = await captureCardAsDataUrl(cardRef.current);
        shareCardNative(dataUrl, caption);
        haptic("success");
      } else {
        await shareToXiaohongshu({ cardElement: cardRef.current, caption });
      }
      setStatus("shared");
    } catch {
      setStatus("shared");
    }
  }

  return (
    <div className="min-h-dvh bg-cream">
      {/* Back button */}
      <div className="px-4 pt-[calc(var(--safe-area-top)+0.75rem)] md:pt-6">
        <Link href="/" className="text-sm text-ink-secondary hover:text-ink transition">
          ← 返回
        </Link>
      </div>

      <div className="px-4 md:px-6 pt-4 pb-8 max-w-2xl mx-auto">
        {/* Header */}
        <h1
          className="text-2xl md:text-3xl font-bold text-center mb-2"
          style={{ fontFamily: "var(--font-display)" }}
        >
          小灵眼中的你
        </h1>
        <p className="text-sm text-ink-secondary text-center mb-8">
          基于你的日记，小灵为你生成灵魂画像
        </p>

        {/* Card Display — responsive scale wrapper */}
        {portrait && (
          <div className="flex justify-center mb-6">
            <div className="w-full max-w-[375px]">
              <div
                ref={cardRef}
                className="rounded-[var(--radius-xl)] overflow-hidden shadow-[var(--shadow-lg)]"
              >
                <SoulPortraitCard data={portrait} />
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col items-center gap-3 max-w-sm mx-auto">
          {status === "idle" && (
            <Button size="full" onClick={generate}>
              生成我的灵魂画像
            </Button>
          )}

          {status === "generating" && (
            <div className="flex flex-col items-center gap-3 py-16">
              <div className="w-8 h-8 border-2 border-peach border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-ink-secondary">
                小灵正在阅读你的日记...
              </p>
            </div>
          )}

          {status === "ready" && (
            <>
              {/* TODO: re-enable share when PWA save flow is resolved */}
              <Button size="full" variant="secondary" onClick={generate}>
                重新生成
              </Button>
            </>
          )}

          {/* TODO: re-enable sharing/shared states when PWA save flow is resolved */}

          {status === "error" && (
            <>
              <div className="bg-mood-angry/10 text-mood-angry rounded-[var(--radius-lg)] px-4 py-3 text-sm text-center w-full">
                {error}
              </div>
              <Button size="full" onClick={generate}>
                重试
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
