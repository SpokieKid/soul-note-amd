/**
 * [INPUT]: Depends on soul portrait data from /api/cards
 * [OUTPUT]: Exports SoulPortraitCard — the shareable 3:4 card component
 * [POS]: Core viral component — "小灵眼中的你" card rendered as DOM for html-to-image
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

export interface SoulPortraitData {
  nickname: string;
  oneLiner: string;
  emotionalTone: string;
  expressionStyle: string;
  thinkingPattern: string;
  hiddenTrait: string;
  piercingQuote: string;
  diaryCount: number;
  writingTimePattern?: string;
}

interface SoulPortraitCardProps {
  data: SoulPortraitData;
}

export function SoulPortraitCard({ data }: SoulPortraitCardProps) {
  return (
    <div
      className="relative overflow-hidden"
      style={{
        width: 375,
        height: 500,
        fontFamily: '"LXGW WenKai", "PingFang SC", "Hiragino Sans GB", sans-serif',
      }}
    >
      {/* Background gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(160deg, #FFF5F0 0%, #FFFDF7 30%, #F8F0FF 60%, #FFF5F0 100%)",
        }}
      />

      {/* Subtle paper texture */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23000' fill-opacity='1'%3E%3Cpath d='M5 0h1L0 5V4zM6 5v1H5z'/%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col h-full px-8 py-10">
        {/* Header */}
        <div className="text-center mb-8">
          <p className="text-sm text-[#B5AFA7] tracking-widest mb-2">
            ✦ 小灵眼中的你 ✦
          </p>
          <p className="text-lg text-[#2A2520]">
            {data.nickname} 的灵魂切片
          </p>
        </div>

        {/* One-liner */}
        <div className="mb-8 text-center">
          <p className="text-xl text-[#2A2520] leading-relaxed font-medium">
            {data.oneLiner}
          </p>
        </div>

        {/* Traits grid */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 mb-8">
          <TraitRow label="情绪底色" value={data.emotionalTone} />
          <TraitRow label="表达风格" value={data.expressionStyle} />
          <TraitRow label="思维模式" value={data.thinkingPattern} />
          <TraitRow label="隐藏属性" value={data.hiddenTrait} />
        </div>

        {/* Piercing quote */}
        <div className="flex-1 flex items-center">
          <div className="w-full py-4 px-5 rounded-2xl bg-white/50 backdrop-blur-sm">
            <p className="text-sm text-[#8C8580] italic leading-relaxed text-center">
              &ldquo;{data.piercingQuote}&rdquo;
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-[#E8DCD5]/50">
          <p className="text-[10px] text-[#B5AFA7]">
            基于 {data.diaryCount} 篇日记
            {data.writingTimePattern && ` · ${data.writingTimePattern}`}
          </p>
          <p className="text-[10px] text-[#B5AFA7] tracking-wider">
            灵记 LingJi
          </p>
        </div>
      </div>
    </div>
  );
}

function TraitRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-[#B5AFA7] mb-0.5">{label}</p>
      <p className="text-sm text-[#2A2520] font-medium">{value}</p>
    </div>
  );
}
