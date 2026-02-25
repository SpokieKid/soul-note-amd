/**
 * [INPUT]: None (pure utility)
 * [OUTPUT]: Exports generatePoeticCode() — creates 灵-[4 Chinese chars]-[2 digits] format codes
 * [POS]: Code generator for Soul Letter referral system, consumed by /api/referral/generate
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

const FRAGMENTS = [
  "星河", "入梦", "听风", "落雪", "念远", "拾光",
  "归途", "浮生", "若水", "清欢", "烟雨", "月明",
  "花间", "云深", "竹影", "松涛", "泉声", "山色",
  "晨曦", "暮云", "微澜", "长歌", "短笛", "疏影",
  "暗香", "春深", "秋水", "夏萤", "冬雪", "梦蝶",
  "知秋", "望月", "寻光", "听雨", "折柳", "踏莎",
  "临风", "揽月", "拂晓", "初见", "重逢", "别离",
  "相思", "无忧", "自在", "随缘", "忘忧", "清风",
  "明月", "白露", "青衫", "素笺", "墨痕", "琴音",
  "棋局", "书卷", "画意", "诗情", "酒盏", "茶烟",
  "灯火", "窗前", "檐下", "庭院", "溪畔", "林间",
  "海上", "天涯", "故人", "新知", "旧梦", "来信",
  "远方", "归期", "晚风", "朝露", "夕照", "霜降",
  "惊蛰", "谷雨", "小满", "芒种", "白昼", "深夜",
  "黎明", "黄昏", "破晓", "日暮", "潮汐", "涟漪",
  "回声", "余温", "微光", "萤火", "星辰", "银河",
  "流年", "光阴", "岁月", "时光", "须臾", "刹那",
  "永恒", "瞬间", "悠然", "怡然", "欣然", "淡然",
  "释然", "坦然", "安然", "泰然", "恬静", "闲适",
  "逍遥", "自得", "畅怀", "舒展", "绽放", "盛开",
] as const;

function pick(): string {
  return FRAGMENTS[Math.floor(Math.random() * FRAGMENTS.length)];
}

/**
 * Generate a poetic invitation code in format: 灵-[AB]-[NN]
 * where A and B are 2-char Chinese poetic fragments, NN is 2-digit number.
 * Example: 灵-星河入梦-07
 */
export function generatePoeticCode(): string {
  const a = pick();
  const b = pick();
  const num = String(Math.floor(Math.random() * 100)).padStart(2, "0");
  return `灵-${a}${b}-${num}`;
}
