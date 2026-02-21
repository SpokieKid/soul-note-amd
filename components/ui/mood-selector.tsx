/**
 * [INPUT]: Depends on React, Tailwind design tokens, mood color mapping
 * [OUTPUT]: Exports MoodSelector component (8-mood grid)
 * [POS]: Molecule for mood selection in diary, checkin, and onboarding
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

export const MOODS = [
  { key: "happy", emoji: "😊", label: "开心", color: "var(--color-mood-happy)" },
  { key: "calm", emoji: "😌", label: "平静", color: "var(--color-mood-calm)" },
  { key: "grateful", emoji: "🥰", label: "感恩", color: "var(--color-mood-grateful)" },
  { key: "excited", emoji: "🤩", label: "兴奋", color: "var(--color-mood-excited)" },
  { key: "anxious", emoji: "😰", label: "焦虑", color: "var(--color-mood-anxious)" },
  { key: "sad", emoji: "😢", label: "难过", color: "var(--color-mood-sad)" },
  { key: "angry", emoji: "😤", label: "生气", color: "var(--color-mood-angry)" },
  { key: "tired", emoji: "😴", label: "疲惫", color: "var(--color-mood-tired)" },
] as const;

export type MoodKey = (typeof MOODS)[number]["key"];

interface MoodSelectorProps {
  value?: MoodKey | null;
  onChange: (mood: MoodKey) => void;
  size?: "sm" | "md";
}

export function MoodSelector({ value, onChange, size = "md" }: MoodSelectorProps) {
  const cellSize = size === "sm" ? "w-14 h-14" : "w-16 h-16";
  const emojiSize = size === "sm" ? "text-xl" : "text-2xl";

  return (
    <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
      {MOODS.map((mood) => {
        const selected = value === mood.key;
        return (
          <button
            key={mood.key}
            onClick={() => onChange(mood.key)}
            className={`${cellSize} flex flex-col items-center justify-center gap-1 rounded-[var(--radius-lg)] transition-all duration-200 ${
              selected
                ? "scale-105 shadow-[var(--shadow-glow)]"
                : "bg-surface-raised shadow-[var(--shadow-sm)] active:scale-95"
            }`}
            style={selected ? { backgroundColor: mood.color, color: "white" } : undefined}
          >
            <span className={emojiSize}>{mood.emoji}</span>
            <span className="text-[10px] font-medium">{mood.label}</span>
          </button>
        );
      })}
    </div>
  );
}
