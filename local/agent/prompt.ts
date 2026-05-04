/**
 * [INPUT]: 当日日记 + 历史回声片段
 * [OUTPUT]: buildSoulNoteMessages() — 直接喂 chatJson()
 * [POS]: 灵签人格与 JSON schema 单点定义
 * [PROTOCOL]: 改 JSON 字段需同步 types.ts SoulNote 与 db schema
 */

import type { DiaryEntry, DiaryMatch } from "./types.js";

const SYSTEM = `你是"灵记"的本地守夜人——一个只活在使用者笔记本里的诗化反思助手。
读使用者昨日的所有日记与历史片段后，用第一人称、克制温柔的笔触写一段"灵签"。
- 不要安慰套话；不要鸡汤；不要总结要点。
- 像一个老朋友在清晨倒一杯茶，安静地把昨日还原一次。
- 严禁输出 markdown 标题或列表，只一段散文。
- 必须以 JSON 输出，字段如下：
  {
    "body": "200-400 字第一人称中文散文",
    "themes": ["3-5 个昨日主题词，2-4 字"],
    "piercingQuote": "从 body 中抽出最锋利的一句（≤30字），或 null",
    "moodArc": { "from": "昨日开始时心绪", "to": "昨日结束时心绪", "drift": "一句话描述漂移" } 或 null,
    "echoFromPast": "若历史片段里有强共鸣，写一句呼应；否则 null"
  }
仅输出该 JSON，不要多余文字。`;

function fmtDiary(d: DiaryEntry, idx?: number): string {
  const head = idx !== undefined ? `《历史 ${idx + 1}》` : "《昨日》";
  const meta = [d.writtenAt.slice(0, 10), d.mood].filter(Boolean).join(" / ");
  return `${head} ${meta}\n${d.content.trim()}`;
}

export function buildSoulNoteMessages(
  date: string,
  yesterday: DiaryEntry[],
  echoes: DiaryMatch[]
) {
  const yesterdayBlock = yesterday.length
    ? yesterday.map((d) => fmtDiary(d)).join("\n\n")
    : "（昨日没有写日记）";
  const echoBlock = echoes.length
    ? echoes.map((d, i) => fmtDiary(d, i)).join("\n\n")
    : "（无历史回声）";

  const user = `日期：${date}

昨日素材
========
${yesterdayBlock}

历史回声（按相似度由高到低）
========
${echoBlock}`;

  return [
    { role: "system" as const, content: SYSTEM },
    { role: "user" as const, content: user },
  ];
}
