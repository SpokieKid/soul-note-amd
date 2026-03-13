/**
 * [INPUT]: Depends on lib/supabase/server, URL param [code]
 * [OUTPUT]: Public landing page for Soul Letter recipients
 * [POS]: Viral entry point — unauthenticated users land here from shared Soul Letter cards
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
export const dynamic = 'force-static';
export const revalidate = 0;

import { createServerClient } from "@/lib/supabase/server";
import Link from "next/link";

// Required for static export - no pages pre-generated, all rendered at request time
export function generateStaticParams() {
  return [];
}

interface PageProps {
  params: Promise<{ code: string }>;
}
}

export default async function SoulLetterPage({ params }: PageProps) {
  const { code } = await params;
  const supabase = await createServerClient();

  const { data: codeRow } = await supabase
    .from("invitation_codes")
    .select("code, soul_insight, used_count, max_uses, expires_at, plan_type")
    .eq("code", decodeURIComponent(code))
    .eq("plan_type", "referral_trial")
    .maybeSingle();

  if (!codeRow) {
    return <LetterShell title="找不到这封灵签" subtitle="链接可能有误，请检查后重试" />;
  }

  const now = new Date();
  const expired = codeRow.expires_at ? new Date(codeRow.expires_at) <= now : false;
  const redeemed = codeRow.used_count >= codeRow.max_uses;

  if (redeemed) {
    return <LetterShell title="这封灵签已被领取" subtitle="每封灵签只能使用一次" />;
  }

  if (expired) {
    return <LetterShell title="这封灵签已过期" subtitle="灵签的有效期为 72 小时" />;
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#F8F0FF] via-[#FFFDF7] to-[#FFF5F0]">
      {/* Decorative header */}
      <p className="text-xs tracking-[0.3em] text-[#B5AFA7] mb-6">
        ✦ 一张灵签 ✦
      </p>

      {/* Soul insight */}
      <div className="w-full max-w-sm md:max-w-md bg-white/60 backdrop-blur-sm rounded-[24px] p-8 md:p-10 shadow-[0_8px_24px_rgba(42,37,32,0.08)]">
        <p
          className="text-xl md:text-2xl text-center leading-[2] text-[#2A2520]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {codeRow.soul_insight}
        </p>

        {/* Divider */}
        <div className="flex items-center justify-center gap-3 my-6">
          <div className="w-10 h-px bg-[#E8DCD5]" />
          <div className="w-1 h-1 rounded-full bg-[#D4C8BF]" />
          <div className="w-10 h-px bg-[#E8DCD5]" />
        </div>

        <p className="text-center text-sm text-[#8C8580]">
          来自一位在意你的人
        </p>
      </div>

      {/* Invitation code */}
      <div className="mt-8 text-center">
        <p className="text-xs text-[#B5AFA7] mb-2">你的灵签邀请码</p>
        <p
          className="text-lg font-semibold tracking-wider"
          style={{ color: "#9B7AFF", fontFamily: "var(--font-display)" }}
        >
          {codeRow.code}
        </p>
      </div>

      {/* CTA */}
      <div className="mt-10 w-full max-w-sm space-y-3">
        <Link
          href="/login"
          className="block w-full py-3.5 bg-[#FF8A8A] text-white font-medium text-center rounded-[16px] hover:bg-[#E87777] active:scale-[0.98] transition shadow-[0_4px_12px_rgba(255,138,138,0.3)]"
        >
          开始你的灵魂日记
        </Link>
        <p className="text-[11px] text-[#B5AFA7] text-center">
          注册后输入邀请码，即可免费体验 7 天完整版
        </p>
      </div>

      {/* Footer */}
      <p
        className="mt-12 text-[11px] tracking-[0.1em] text-[#C4BAB2]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        灵记 LingJi
      </p>
    </div>
  );
}

function LetterShell({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#F8F0FF] via-[#FFFDF7] to-[#FFF5F0]">
      <p
        className="text-xl text-[#2A2520] mb-2"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {title}
      </p>
      <p className="text-sm text-[#8C8580] mb-8">{subtitle}</p>
      <Link
        href="/login"
        className="px-6 py-3 bg-[#FF8A8A] text-white font-medium rounded-[16px] hover:bg-[#E87777] active:scale-[0.98] transition"
      >
        前往灵记
      </Link>
    </div>
  );
}
