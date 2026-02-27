/**
 * [INPUT]: Depends on lib/supabase/client
 * [OUTPUT]: Reset password page — new password form after email link callback
 * [POS]: Password reset step 2, user arrives here with active session from /auth/callback
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const valid = password.length >= 6 && confirm.length >= 6;

  async function submit() {
    if (password !== confirm) {
      setError("两次输入的密码不一致");
      return;
    }

    setLoading(true);
    setError("");

    const supabase = createBrowserClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setLoading(false);
      setError(
        updateError.message.includes("same")
          ? "新密码不能与旧密码相同"
          : "重置失败，请重新发送重置邮件"
      );
      return;
    }

    // Sign out so user logs in fresh with new password
    await supabase.auth.signOut();
    setLoading(false);
    setDone(true);
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#FFE8E8] via-[#FFF3D6] to-[#F8F5FF]">
      <div className="mb-12 text-center">
        <h1
          className="text-4xl font-bold mb-3"
          style={{ fontFamily: "var(--font-display)" }}
        >
          设置新密码
        </h1>
        <p className="text-ink-secondary text-base">
          请输入你的新密码
        </p>
      </div>

      <div className="w-full max-w-sm md:max-w-md bg-surface-raised rounded-[var(--radius-xl)] p-6 md:p-8 shadow-[var(--shadow-lg)]">
        {done ? (
          <div className="text-center space-y-4">
            <p className="text-ink text-base">
              密码重置成功，请使用新密码登录
            </p>
            <Link
              href="/login"
              className="inline-block py-3 px-6 bg-peach text-white font-medium rounded-[var(--radius-lg)] hover:bg-peach-dark active:scale-[0.98] transition"
            >
              返回登录
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-ink-secondary mb-1.5">
                新密码
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位"
                className="w-full px-4 py-3 bg-surface-sunken rounded-[var(--radius-md)] text-ink placeholder:text-ink-tertiary outline-none focus:ring-2 focus:ring-peach/30 transition"
              />
            </div>
            <div>
              <label className="block text-sm text-ink-secondary mb-1.5">
                确认新密码
              </label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="再次输入新密码"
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
              {loading ? "重置中..." : "重置密码"}
            </button>

            {error && (
              <p className="text-sm text-mood-angry text-center">{error}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
