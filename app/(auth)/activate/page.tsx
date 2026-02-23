/**
 * [INPUT]: Depends on lib/supabase/client, api/activate
 * [OUTPUT]: Invitation code entry page — gate between signup and full access
 * [POS]: Auth flow step after signup, before main app access. Code's plan_type determines trial vs paid.
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import { trackEvent } from "@/lib/analytics";

export default function ActivatePage() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const valid = code.trim().length > 0;

  async function submit() {
    setLoading(true);
    setError("");

    const res = await fetch("/api/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.trim() }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Activation failed");
      return;
    }

    trackEvent("activate", { method: "invitation_code", plan: data.plan });
    window.location.href = "/";
  }

  async function logout() {
    const supabase = createBrowserClient();
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#FFE8E8] via-[#FFF3D6] to-[#F8F5FF]">
      <div className="mb-12 text-center">
        <h1
          className="text-5xl font-bold mb-3"
          style={{ fontFamily: "var(--font-display)" }}
        >
          灵记
        </h1>
        <p className="text-ink-secondary text-lg">
          输入邀请码，开启你的灵魂日记
        </p>
      </div>

      <div className="w-full max-w-sm md:max-w-md bg-surface-raised rounded-[var(--radius-xl)] p-6 md:p-8 shadow-[var(--shadow-lg)]">
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-ink-secondary mb-1.5">
              邀请码
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="请输入邀请码"
              autoCapitalize="characters"
              className="w-full px-4 py-3 bg-surface-sunken rounded-[var(--radius-md)] text-ink placeholder:text-ink-tertiary outline-none focus:ring-2 focus:ring-peach/30 transition text-center tracking-widest text-lg font-mono"
              onKeyDown={(e) => {
                if (e.key === "Enter" && valid) submit();
              }}
            />
          </div>
          <button
            onClick={submit}
            disabled={loading || !valid}
            className="w-full py-3 bg-peach text-white font-medium rounded-[var(--radius-lg)] hover:bg-peach-dark active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "验证中..." : "激活"}
          </button>
        </div>

        {error && (
          <p className="mt-3 text-sm text-mood-angry text-center">{error}</p>
        )}

        <button
          onClick={logout}
          className="w-full mt-4 py-2 text-ink-secondary text-sm hover:text-ink transition"
        >
          切换账号
        </button>
      </div>

      {/* Purchase guide */}
      <div className="mt-8 w-full max-w-sm md:max-w-md text-center">
        <p className="text-xs text-ink-tertiary mb-2">没有邀请码？</p>
        <a
          href="http://xhslink.com/o/5iNzEhAQYkF"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-surface-raised rounded-[var(--radius-lg)] shadow-[var(--shadow-sm)] text-sm text-ink active:scale-[0.98] transition"
        >
          <span>🛒</span>
          <span>去小红书购买邀请码</span>
        </a>
        <p className="text-[10px] text-ink-tertiary mt-2 leading-relaxed">
          打开笔记 → 下拉找到关联商品 → 购买后获得邀请码
        </p>
      </div>
    </div>
  );
}
