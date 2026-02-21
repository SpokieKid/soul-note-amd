/**
 * [INPUT]: Depends on React, next/image, Tailwind design tokens
 * [OUTPUT]: Exports Avatar component for user/persona display
 * [POS]: Atom for persona cards, chat bubbles, profile
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Image from "next/image";

const sizeMap = {
  sm: { className: "w-8 h-8 text-sm", px: 32 },
  md: { className: "w-10 h-10 text-base", px: 40 },
  lg: { className: "w-14 h-14 text-xl", px: 56 },
  xl: { className: "w-20 h-20 text-3xl", px: 80 },
};

interface AvatarProps {
  src?: string | null;
  fallback?: string;
  size?: keyof typeof sizeMap;
  className?: string;
}

export function Avatar({ src, fallback = "✨", size = "md", className = "" }: AvatarProps) {
  const { className: sizeClass, px } = sizeMap[size];

  if (src) {
    return (
      <Image
        src={src}
        alt=""
        width={px}
        height={px}
        className={`${sizeClass} rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-peach-light to-lavender-light flex items-center justify-center shrink-0 ${className}`}
    >
      {fallback}
    </div>
  );
}
