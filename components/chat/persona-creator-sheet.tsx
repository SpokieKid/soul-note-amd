/**
 * [INPUT]: Depends on components/ui (Button, Input, Textarea), /api/persona, lib/native-bridge, lib/analytics
 * [OUTPUT]: Exports PersonaCreatorSheet — bottom sheet for creating custom AI personas
 * [POS]: Sub-component of ChatView, enables user-defined chat personas
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState } from "react";
import { Button, Input, Textarea } from "@/components/ui";
import { haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";

const EMOJI_OPTIONS = [
  "🌟", "🐱", "🌸", "🎭", "🦊", "🌙",
  "🔮", "🎵", "🍀", "🦋", "🐻", "🌈",
];

interface PersonaCreatorSheetProps {
  onCreated: (persona: { id: string; name: string; emoji: string }) => void;
  onClose: () => void;
}

export function PersonaCreatorSheet({ onCreated, onClose }: PersonaCreatorSheetProps) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🌟");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleCreate() {
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    if (!trimmedName || !trimmedDesc) return;

    setSaving(true);
    setError("");

    const systemPrompt = [
      `你是「${trimmedName}」。以下是你的角色设定：`,
      "",
      trimmedDesc,
      "",
      "请始终以这个角色与用户对话。你可以参考用户的日记内容来更好地理解他们，给予回应和陪伴。保持角色的一致性，用符合角色设定的语气和方式说话。",
    ].join("\n");

    try {
      const res = await fetch("/api/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          description: trimmedDesc.slice(0, 100),
          systemPrompt,
          emoji,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "创建失败");
      }

      const { data } = await res.json();
      trackEvent("persona_created", { name: data.name });
      haptic("success");
      onCreated({ id: data.id, name: data.name, emoji: data.emoji });
    } catch (e) {
      setError(e instanceof Error ? e.message : "创建失败，请重试");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={saving ? undefined : onClose}
      />

      {/* Bottom sheet */}
      <div className="mt-auto relative z-10 bg-cream rounded-t-[var(--radius-xl)] pt-5 pb-[calc(var(--safe-area-bottom)+1.5rem)] md:pb-6 max-h-[85dvh] flex flex-col">
        <div className="px-5 flex-1 overflow-y-auto">
          {/* Title */}
          <h3
            className="text-base font-medium mb-5"
            style={{ fontFamily: "var(--font-display)" }}
          >
            创建自定义角色
          </h3>

          {/* Emoji selector */}
          <p className="text-sm text-ink-secondary mb-2">选择头像</p>
          <div className="flex flex-wrap gap-2 mb-5">
            {EMOJI_OPTIONS.map((e) => (
              <button
                key={e}
                onClick={() => setEmoji(e)}
                className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition ${
                  emoji === e
                    ? "bg-lavender/20 ring-2 ring-lavender scale-110"
                    : "bg-surface-sunken active:scale-95"
                }`}
              >
                {e}
              </button>
            ))}
          </div>

          {/* Name */}
          <p className="text-sm text-ink-secondary mb-2">角色名称</p>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：温暖学姐"
            maxLength={20}
            className="mb-5"
          />

          {/* Description / character definition */}
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-ink-secondary">角色设定</p>
            <span className="text-[10px] text-ink-tertiary">
              {description.length}/500
            </span>
          </div>
          <Textarea
            value={description}
            onChange={(e) => {
              if (e.target.value.length <= 500) setDescription(e.target.value);
            }}
            placeholder={"描述角色的性格、说话方式、身份背景等...\n例如：你是一个温暖的学姐，说话轻柔体贴，善于倾听和鼓励"}
            className="text-sm min-h-[18vh] mb-4"
          />

          {error && (
            <div className="bg-mood-angry/10 text-mood-angry rounded-[var(--radius-lg)] px-4 py-2.5 text-sm text-center mb-4">
              {error}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-5">
          <Button
            size="full"
            variant="ai"
            onClick={handleCreate}
            disabled={!name.trim() || !description.trim() || saving}
          >
            {saving ? "创建中..." : "创建角色"}
          </Button>
          <button
            onClick={onClose}
            disabled={saving}
            className="w-full text-center text-sm text-ink-tertiary mt-3 py-2 active:opacity-60 transition disabled:opacity-30"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
}
