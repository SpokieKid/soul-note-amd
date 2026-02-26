/**
 * [INPUT]: Soul Letter data (insight + code) from /api/referral/generate
 * [OUTPUT]: Exports SoulLetterCard — shareable 3:4 card for referral invitations
 * [POS]: Viral referral card rendered as DOM for html-to-image, sibling of soul-portrait.tsx
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

export interface SoulLetterData {
  insight: string;
  code: string;
}

interface SoulLetterCardProps {
  data: SoulLetterData;
}

export function SoulLetterCard({ data }: SoulLetterCardProps) {
  return (
    <div
      className="relative overflow-hidden"
      style={{
        width: 375,
        height: 500,
        fontFamily: '"LXGW WenKai", "PingFang SC", "Hiragino Sans GB", sans-serif',
      }}
    >
      {/* Background gradient — warm lavender-to-cream */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(160deg, #F8F0FF 0%, #FFFDF7 35%, #FFF5F0 65%, #F8F0FF 100%)",
        }}
      />

      {/* Paper texture */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23000' fill-opacity='1'%3E%3Cpath d='M5 0h1L0 5V4zM6 5v1H5z'/%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      {/* Decorative top arc */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2"
        style={{
          width: 200,
          height: 100,
          background: "radial-gradient(ellipse at center bottom, rgba(155,122,255,0.06) 0%, transparent 70%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col h-full px-10 py-12">
        {/* Header */}
        <div className="text-center mb-3">
          <p
            className="tracking-[0.3em]"
            style={{ fontSize: 12, color: "#B5AFA7" }}
          >
            ✦ 一张灵签 ✦
          </p>
        </div>

        {/* Decorative line */}
        <div className="flex items-center justify-center gap-3 mb-10">
          <div style={{ width: 40, height: 1, background: "#E8DCD5" }} />
          <div style={{ width: 4, height: 4, borderRadius: 2, background: "#D4C8BF" }} />
          <div style={{ width: 40, height: 1, background: "#E8DCD5" }} />
        </div>

        {/* Soul insight — the centerpiece */}
        <div className="flex-1 flex items-center justify-center">
          <p
            className="text-center leading-[2]"
            style={{
              fontSize: 20,
              color: "#2A2520",
              maxWidth: 260,
            }}
          >
            {data.insight}
          </p>
        </div>

        {/* Divider */}
        <div className="flex items-center justify-center gap-3 my-8">
          <div style={{ width: 60, height: 1, background: "#E8DCD5" }} />
          <div style={{ width: 60, height: 1, background: "#E8DCD5" }} />
        </div>

        {/* Invitation code */}
        <div className="text-center mb-3">
          <p style={{ fontSize: 11, color: "#B5AFA7", marginBottom: 6 }}>
            灵签邀请码
          </p>
          <p
            style={{
              fontSize: 18,
              color: "#9B7AFF",
              letterSpacing: "0.08em",
              fontWeight: 600,
            }}
          >
            {data.code}
          </p>
        </div>

        {/* URL guide */}
        <p
          className="text-center"
          style={{ fontSize: 12, color: "#9B7AFF", marginTop: 10, letterSpacing: "0.02em" }}
        >
          浏览器中输入 LingJi.One，遇见小灵
        </p>

        {/* Subtitle */}
        <p
          className="text-center"
          style={{ fontSize: 11, color: "#C4BAB2", marginTop: 4 }}
        >
          来自一位在意你的人
        </p>

        {/* Footer */}
        <div
          className="flex items-center justify-between mt-8 pt-4"
          style={{ borderTop: "1px solid rgba(232,220,213,0.5)" }}
        >
          <p style={{ fontSize: 10, color: "#B5AFA7" }}>
            72小时内有效
          </p>
          <p style={{ fontSize: 10, color: "#B5AFA7", letterSpacing: "0.1em" }}>
            灵记 LingJi
          </p>
        </div>
      </div>
    </div>
  );
}
