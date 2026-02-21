/**
 * [INPUT]: Depends on /api/profile, /api/profile/export, lib/supabase/client, components/ui (Button, Avatar)
 * [OUTPUT]: Profile page with account info, diary export, logout, account deletion
 * [POS]: "我的" tab — user account management and data portability
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import { Button, Avatar } from "@/components/ui";

interface ProfileData {
  email: string;
  created_at: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((json) => setProfile(json.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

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
                className="px-3 py-1.5 text-sm font-medium text-white bg-mood-angry rounded-[var(--radius-md)] active:scale-[0.97] transition disabled:opacity-50"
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
    </div>
  );
}
