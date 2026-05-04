/**
 * [INPUT]: lib/local-bridge.ts (Electron 或 Tauri 桌面壳)；当前用户 id
 * [OUTPUT]: 仅在桌面壳运行时渲染"今日灵签"卡片，否则返回 null
 * [POS]: dashboard 顶部的本地端入口；Web/Capacitor 构建无害（永远 null）
 * [PROTOCOL]: 字段形状与 lib/local-bridge.ts.LocalSoulNote 对齐
 */
"use client";

import { useEffect, useState } from "react";
import {
  isLocalShell,
  getRuntime,
  getTodaySoulNote,
  triggerGenerate,
  portraitSrc,
  type LocalSoulNote,
} from "@/lib/local-bridge";

interface Props {
  userId: string;
}

export default function TodaySoulNoteCard({ userId }: Props) {
  const [enabled, setEnabled] = useState(false);
  const [runtime, setRuntime] = useState<string | null>(null);
  const [note, setNote] = useState<LocalSoulNote | null>(null);
  const [portrait, setPortrait] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const refresh = async () => {
    const n = await getTodaySoulNote(userId);
    setNote(n);
    setPortrait(await portraitSrc(n?.portrait_path));
  };

  useEffect(() => {
    if (!isLocalShell()) {
      setEnabled(false);
      setLoading(false);
      return;
    }
    setEnabled(true);
    setRuntime(getRuntime());
    refresh().finally(() => setLoading(false));
  }, [userId]);

  if (!enabled) return null;

  const onGenerate = async () => {
    setGenerating(true);
    setStatus("正在生成（NPU + GPU + SDXL）…");
    const r = await triggerGenerate(true);
    if (r && (r.code === 0 || r.code === 1 || r.code === 2)) {
      await refresh();
      setStatus(null);
    } else {
      setStatus(`生成失败（exit=${r?.code ?? "?"}）`);
    }
    setGenerating(false);
  };

  return (
    <div className="bg-gradient-to-br from-[#FFF6E6] to-[#F0E8FF] rounded-[var(--radius-xl)] p-5 shadow-[var(--shadow-sm)] border border-lavender/15">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[10px] uppercase tracking-wide text-lavender">本地端 · Ryzen AI{runtime ? ` · ${runtime}` : ""}</p>
          <p className="text-base font-semibold mt-0.5" style={{ fontFamily: "var(--font-display)" }}>
            今日灵签
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={generating}
          className="text-xs px-3 py-1.5 rounded-full bg-lavender text-white disabled:opacity-50"
        >
          {generating ? "生成中…" : note ? "重跑" : "生成"}
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-ink-tertiary">加载中…</p>
      ) : note ? (
        <div>
          {portrait && (
            <img
              src={portrait}
              alt="今日灵签画像"
              className="w-full max-w-[260px] rounded-[var(--radius-lg)] mb-3"
            />
          )}
          <p className="text-xs text-ink-tertiary mb-1">{note.date}</p>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{note.body}</p>
          {note.piercing_quote && (
            <p className="mt-3 pl-3 border-l-2 border-peach text-sm italic text-ink-secondary">
              {note.piercing_quote}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {note.themes.map((t) => (
              <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-white/70 text-ink-secondary">
                {t}
              </span>
            ))}
          </div>
          {note.echo_from_past && (
            <p className="mt-3 text-xs text-ink-tertiary bg-white/40 rounded-lg p-2">
              ✨ {note.echo_from_past}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-ink-tertiary">还没有今日灵签。点击"生成"启动本地流水线。</p>
      )}

      {status && <p className="mt-3 text-xs text-ink-tertiary">{status}</p>}
    </div>
  );
}
