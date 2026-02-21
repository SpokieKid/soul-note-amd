/**
 * [INPUT]: Depends on React, Tailwind, Avatar component
 * [OUTPUT]: Exports MessageBubble component for AI chat
 * [POS]: Molecule for chat message display, AI (lavender) vs user (peach)
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { Avatar } from "./avatar";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  personaAvatar?: string;
  personaEmoji?: string;
  referencedDiaries?: { id: string; date: string }[];
}

export function MessageBubble({
  role,
  content,
  personaAvatar,
  personaEmoji = "✨",
  referencedDiaries,
}: MessageBubbleProps) {
  const isUser = role === "user";

  return (
    <div className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {!isUser && (
        <Avatar src={personaAvatar} fallback={personaEmoji} size="sm" />
      )}
      <div className={`max-w-[80%] ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-peach text-white rounded-[var(--radius-lg)] rounded-tr-[var(--radius-sm)]"
              : "bg-lavender/10 text-ink rounded-[var(--radius-lg)] rounded-tl-[var(--radius-sm)]"
          }`}
          style={!isUser ? { fontFamily: "var(--font-display)" } : undefined}
        >
          {content}
        </div>
        {referencedDiaries && referencedDiaries.length > 0 && (
          <div className="flex gap-1.5 mt-1 flex-wrap">
            {referencedDiaries.map((d) => (
              <span
                key={d.id}
                className="text-[10px] text-lavender bg-lavender/5 px-2 py-0.5 rounded-full"
              >
                参考了 {d.date} 的日记
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
