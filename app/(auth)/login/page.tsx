/**
 * [INPUT]: Depends on lib/supabase/client
 * [OUTPUT]: Login/signup page with email + password authentication
 * [POS]: Entry point for unauthenticated users
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import { notifyAuthStateChanged } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";
import Link from "next/link";

type Mode = "login" | "signup";

const AUTH_ERROR_MAP: Record<string, string> = {
  "Invalid login credentials": "邮箱或密码错误",
  "Email not confirmed": "邮箱尚未验证，请检查收件箱",
  "User already registered": "该邮箱已注册，请直接登录",
  "Password should be at least 6 characters": "密码至少需要 6 个字符",
  "Email rate limit exceeded": "操作过于频繁，请稍后再试",
  "For security purposes, you can only request this once every 60 seconds": "操作过于频繁，请 60 秒后再试",
};

function translateAuthError(msg: string): string {
  return AUTH_ERROR_MAP[msg] ?? "操作失败，请稍后再试";
}

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const valid = email.trim().length > 0 && password.length >= 6;

  async function submit() {
    setLoading(true);
    setError("");

    const supabase = createBrowserClient();

    const { error: authError } =
      mode === "signup"
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });

    setLoading(false);

    if (authError) {
      setError(translateAuthError(authError.message));
      return;
    }

    trackEvent(mode === "signup" ? "signup" : "login");

    const { data: { session } } = await supabase.auth.getSession();
    notifyAuthStateChanged(
      session?.user?.id ?? null,
      session?.access_token ?? null
    );

    window.location.href = "/";
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#FFE8E8] via-[#FFF3D6] to-[#F8F5FF]">
      {/* Logo */}
      <div className="mb-12 text-center">
        <h1
          className="text-5xl font-bold mb-3"
          style={{ fontFamily: "var(--font-display)" }}
        >
          灵记
        </h1>
        <p className="text-ink-secondary text-lg">
          写日记，让小灵读懂你的灵魂
        </p>
      </div>

      {/* Auth Card */}
      <div className="w-full max-w-sm md:max-w-md bg-surface-raised rounded-[var(--radius-xl)] p-6 md:p-8 shadow-[var(--shadow-lg)]">
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-ink-secondary mb-1.5">
              邮箱 / 用户名
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              className="w-full px-4 py-3 bg-surface-sunken rounded-[var(--radius-md)] text-ink placeholder:text-ink-tertiary outline-none focus:ring-2 focus:ring-peach/30 transition"
            />
          </div>
          <div>
            <label className="block text-sm text-ink-secondary mb-1.5">
              密码
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少 6 位"
              className="w-full px-4 py-3 bg-surface-sunken rounded-[var(--radius-md)] text-ink placeholder:text-ink-tertiary outline-none focus:ring-2 focus:ring-peach/30 transition"
              onKeyDown={(e) => {
                if (e.key === "Enter" && valid) submit();
              }}
            />
          </div>
          {mode === "login" && (
            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-sm text-ink-secondary hover:text-ink transition"
              >
                忘记密码？
              </Link>
            </div>
          )}
          <button
            onClick={submit}
            disabled={loading || !valid}
            className="w-full py-3 bg-peach text-white font-medium rounded-[var(--radius-lg)] hover:bg-peach-dark active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading
              ? mode === "signup" ? "注册中..." : "登录中..."
              : mode === "signup" ? "注册" : "登录"}
          </button>
        </div>

        {error && (
          <p className="mt-3 text-sm text-mood-angry text-center">{error}</p>
        )}

        <button
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError("");
          }}
          className="w-full mt-4 py-2 text-ink-secondary text-sm hover:text-ink transition"
        >
          {mode === "login" ? "没有账号？注册" : "已有账号？登录"}
        </button>
      </div>

      {/* Footer */}
      <p className="mt-8 text-xs text-ink-tertiary">
        登录即表示同意
        <span className="text-ink-secondary"> 用户协议 </span>和
        <span className="text-ink-secondary"> 隐私政策</span>
      </p>
    </div>
  );
}
