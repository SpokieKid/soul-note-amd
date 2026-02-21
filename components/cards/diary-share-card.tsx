/**
 * [INPUT]: Depends on diary entry data (content, mood, date, word count)
 * [OUTPUT]: Exports DiaryShareCard — shareable diary card with light/dark theme
 * [POS]: Sibling of soul-portrait.tsx — the diary-specific share card for html-to-image capture
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

type MoodKey =
  | "happy"
  | "calm"
  | "grateful"
  | "excited"
  | "anxious"
  | "sad"
  | "angry"
  | "tired";

/* Hardcoded hex values — html-to-image cannot resolve CSS custom properties */
const MOOD_MAP: Record<MoodKey, { emoji: string; label: string; color: string }> = {
  happy:    { emoji: "\u{1F60A}", label: "\u5F00\u5FC3", color: "#FFD93D" },
  calm:     { emoji: "\u{1F60C}", label: "\u5E73\u9759", color: "#93C293" },
  grateful: { emoji: "\u{1F970}", label: "\u611F\u6069", color: "#FF8A8A" },
  excited:  { emoji: "\u{1F929}", label: "\u5174\u594B", color: "#FF6B6B" },
  anxious:  { emoji: "\u{1F630}", label: "\u7126\u8651", color: "#9B7AFF" },
  sad:      { emoji: "\u{1F622}", label: "\u96BE\u8FC7", color: "#7BA7BC" },
  angry:    { emoji: "\u{1F624}", label: "\u751F\u6C14", color: "#FF9B50" },
  tired:    { emoji: "\u{1F634}", label: "\u7B2B\u60EB", color: "#B5AFA7" },
};

/*
 * Dynamic height strategy:
 *   Width: fixed 375px (Xiaohongshu optimal)
 *   Height: grows with content, min 480px
 *   At 3x pixelRatio: 1125 x ~2700 = ~3M pixels — well within iOS Safari's 16.7M canvas limit
 *   Beyond MAX_CONTENT_CHARS, content truncates with gradient fade + word count indicator
 */
const MIN_CARD_HEIGHT = 480;
const MAX_CONTENT_CHARS = 800;

const PAPER_TEXTURE =
  "url(\"data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23000' fill-opacity='1'%3E%3Cpath d='M5 0h1L0 5V4zM6 5v1H5z'/%3E%3C/g%3E%3C/svg%3E\")";

/* Matches --font-display from globals.css exactly */
const FONT_STACK = '"LXGW WenKai", "PingFang SC", "Hiragino Sans GB", sans-serif';

const THEMES = {
  light: {
    background: "#FFFDF7",
    fadeEnd: "#FFFDF7",
    textPrimary: "#2A2520",
    textSecondary: "#8C8580",
    textTertiary: "#B5AFA7",
    divider: "rgba(232, 220, 213, 0.5)",
    textureOpacity: 0.03,
  },
  dark: {
    background: "#1A1714",
    fadeEnd: "#1A1714",
    textPrimary: "#FFFDF7",
    textSecondary: "#B5AFA7",
    textTertiary: "#8C8580",
    divider: "rgba(139, 133, 128, 0.3)",
    textureOpacity: 0.02,
  },
} as const;

export type CardTheme = keyof typeof THEMES;

export interface DiaryShareCardProps {
  content: string;
  mood?: MoodKey | null;
  writtenAt: string;
  wordCount?: number;
  theme?: CardTheme;
}

export function DiaryShareCard({
  content,
  mood,
  writtenAt,
  wordCount,
  theme = "light",
}: DiaryShareCardProps) {
  const t = THEMES[theme];
  const moodData = mood ? MOOD_MAP[mood] : null;
  const truncated = content.length > MAX_CONTENT_CHARS;
  const displayContent = truncated ? content.slice(0, MAX_CONTENT_CHARS) : content;

  const date = new Date(writtenAt);
  const dateStr = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;

  return (
    <div
      className="relative overflow-hidden"
      style={{
        width: 375,
        minHeight: MIN_CARD_HEIGHT,
        fontFamily: FONT_STACK,
        backgroundColor: t.background,
      }}
    >
      {/* Paper texture */}
      <div
        className="absolute inset-0"
        style={{ backgroundImage: PAPER_TEXTURE, opacity: t.textureOpacity }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col" style={{ padding: "48px 36px 32px" }}>
        {/* Diary content — grows naturally with text */}
        <div style={{ position: "relative" }}>
          <p
            style={{
              color: t.textPrimary,
              fontSize: 18,
              lineHeight: 1.8,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {displayContent}
          </p>

          {/* Gradient fade for truncated content */}
          {truncated && (
            <div
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                height: 64,
                background: `linear-gradient(transparent, ${t.fadeEnd})`,
                pointerEvents: "none",
              }}
            />
          )}
        </div>

        {/* Truncation indicator */}
        {truncated && (
          <p
            style={{
              color: t.textTertiary,
              fontSize: 12,
              textAlign: "center",
              marginTop: 12,
            }}
          >
            {"\u00B7\u00B7\u00B7"} {"\u5168\u6587\u5171"} {wordCount ?? content.length} {"\u5B57"}
          </p>
        )}

        {/* Spacer before footer */}
        <div style={{ marginTop: 32 }} />

        {/* Mood + Date row */}
        <div
          style={{
            borderTop: `1px solid ${t.divider}`,
            paddingTop: 16,
            paddingBottom: 16,
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center" style={{ gap: 8 }}>
              {moodData && (
                <>
                  <span
                    className="flex items-center"
                    style={{
                      gap: 4,
                      fontSize: 12,
                      color: moodData.color,
                      fontWeight: 500,
                    }}
                  >
                    {moodData.emoji} {moodData.label}
                  </span>
                  <span style={{ color: t.textTertiary, fontSize: 12 }}>{"\u00B7"}</span>
                </>
              )}
              <span style={{ color: t.textSecondary, fontSize: 12 }}>{dateStr}</span>
            </div>
          </div>
        </div>

        {/* Brand footer */}
        <div
          className="flex items-center justify-between"
          style={{
            borderTop: `1px solid ${t.divider}`,
            paddingTop: 12,
          }}
        >
          <span
            style={{
              color: t.textTertiary,
              fontSize: 10,
              letterSpacing: "0.05em",
            }}
          >
            {"\u7075\u8BB0"} LingJi
          </span>
          {wordCount != null && (
            <span style={{ color: t.textTertiary, fontSize: 10 }}>
              {wordCount} {"\u5B57"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
