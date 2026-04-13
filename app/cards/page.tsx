/**
 * [INPUT]: Depends on /api/cards, components/cards/soul-portrait, lib/card-generator, lib/native-bridge
 * [OUTPUT]: Card generation + save-to-local page
 * [POS]: Entry point for the viral soul portrait feature
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useRef } from "react";
import { SoulPortraitCard, SoulPortraitData } from "@/components/cards/soul-portrait";
import { captureCardAsDataUrl, captureCard, saveToGallery } from "@/lib/card-generator";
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

  async function saveImage() {
    if (!cardRef.current) return;
    setStatus("sharing");

    try {
      if (isNativeApp()) {
        const dataUrl = await captureCardAsDataUrl(cardRef.current);
        shareCardNative(dataUrl, "");
        haptic("success");
      } else {
        const blob = await captureCard(cardRef.current);
        await saveToGallery(blob, "lingji-soul-portrait.png");
      }
      trackEvent("card_save");
      setStatus("shared");
    } catch {
      setError("保存失败，请重试");
      setStatus("error");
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
              <Button size="full" onClick={saveImage}>
                保存图片
              </Button>
              <Button size="full" variant="secondary" onClick={generate}>
                重新生成
              </Button>
            </>
          )}

          {status === "sharing" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="w-6 h-6 border-2 border-peach border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-ink-secondary">保存中...</p>
            </div>
          )}

          {status === "shared" && (
            <>
              <div className="bg-mint/10 text-mint rounded-[var(--radius-lg)] px-4 py-3 text-sm text-center w-full">
                图片已保存
              </div>
              <Button size="full" onClick={saveImage}>
                再次保存
              </Button>
              <Button size="full" variant="secondary" onClick={generate}>
                重新生成
              </Button>
            </>
          )}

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
