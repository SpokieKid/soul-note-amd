/**
 * [INPUT]: Depends on React, Tailwind, Avatar
 * [OUTPUT]: Exports PersonaCard component for AI persona selection
 * [POS]: Molecule for persona gallery, onboarding persona picker
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { Avatar } from "./avatar";

interface PersonaCardProps {
  name: string;
  description: string;
  avatar?: string;
  emoji?: string;
  selected?: boolean;
  onClick?: () => void;
}

export function PersonaCard({
  name,
  description,
  avatar,
  emoji = "✨",
  selected,
  onClick,
}: PersonaCardProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 rounded-[var(--radius-xl)] transition-all duration-200 ${
        selected
          ? "bg-lavender/10 border-2 border-lavender shadow-[var(--shadow-glow)]"
          : "bg-surface-raised border-2 border-transparent shadow-[var(--shadow-sm)] active:scale-[0.97]"
      }`}
    >
      <div className="flex items-center gap-3">
        <Avatar src={avatar} fallback={emoji} size="lg" />
        <div className="min-w-0">
          <p className="font-medium text-sm truncate">{name}</p>
          <p className="text-xs text-ink-secondary mt-0.5 line-clamp-2">
            {description}
          </p>
        </div>
      </div>
    </button>
  );
}
