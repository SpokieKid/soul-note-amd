/**
 * [INPUT]: Depends on lib/supabase/client
 * [OUTPUT]: Forgot password page — sends Supabase recovery email
 * [POS]: Password reset step 1, linked from login page
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const valid = email.trim().length > 0;

  async function submit() {
    setLoading(true);
    setError("");

    const supabase = createBrowserClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo }
    );

    setLoading(false);

    if (resetError) {
      setError("操作失败，请稍后再试");
      return;
    }

    setSent(true);
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#FFE8E8] via-[#FFF3D6] to-[#F8F5FF]">
      <div className="mb-12 text-center">
        <h1
          className="text-4xl font-bold mb-3"
          style={{ fontFamily: "var(--font-display)" }}
        >
          找回密码
        </h1>
        <p className="text-ink-secondary text-base">
          输入注册邮箱，我们将发送重置链接
        </p>
      </div>

      <div className="w-full max-w-sm md:max-w-md bg-surface-raised rounded-[var(--radius-xl)] p-6 md:p-8 shadow-[var(--shadow-lg)]">
        {sent ? (
          <div className="text-center space-y-4">
            <p className="text-ink text-base">
              重置邮件已发送，请检查收件箱（包括垃圾邮件）
            </p>
            <Link
              href="/login"
              className="inline-block text-peach text-sm hover:underline"
            >
              返回登录
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-ink-secondary mb-1.5">
                注册邮箱
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full px-4 py-3 bg-surface-sunken rounded-[var(--radius-md)] text-ink placeholder:text-ink-tertiary outline-none focus:ring-2 focus:ring-peach/30 transition"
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
              {loading ? "发送中..." : "发送重置邮件"}
            </button>

            {error && (
              <p className="text-sm text-mood-angry text-center">{error}</p>
            )}

            <Link
              href="/login"
              className="block text-center text-ink-secondary text-sm hover:text-ink transition"
            >
              返回登录
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
