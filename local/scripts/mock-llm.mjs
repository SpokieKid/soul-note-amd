// 离线烟雾测试：起一个最小 OpenAI 兼容 server，让 generate-soulnote.ts 跑通整条链路。
// 不替代真模型，只用于：
//   - CI 上回归 schema / 字段映射
//   - 没装 LM Studio 的开发机做交互调试
// 用法：
//   node scripts/mock-llm.mjs &              # 默认 :1234
//   PORT=8000 node scripts/mock-llm.mjs &    # NPU/SDXL 通道
//   npm run soulnote:once -- --diary-file fixtures/sample-diaries.json --no-portrait

import { createServer } from "node:http";
import { createHash } from "node:crypto";

const PORT = parseInt(process.env.PORT ?? "1234", 10);
const EMBED_DIM = parseInt(process.env.EMBED_DIM ?? "768", 10);

// 1×1 透明 PNG（base64）
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=";

function deterministicVec(text, dim) {
  const h = createHash("sha256").update(text).digest();
  const out = new Array(dim);
  for (let i = 0; i < dim; i++) {
    const b = h[i % h.length];
    out[i] = (b / 255) * 2 - 1; // [-1, 1]
  }
  // 单位化，更接近真实 embedding 的分布
  const norm = Math.sqrt(out.reduce((s, v) => s + v * v, 0)) || 1;
  return out.map((v) => v / norm);
}

function mockSoulNote(prompt) {
  const isDraft = /3-5 个主题词/.test(prompt) && /oneLine/.test(prompt);
  if (isDraft) {
    return JSON.stringify({
      themes: ["疲惫", "牵挂", "告别"],
      oneLine: "在地铁与离别之间，把今天放慢一点。",
    });
  }
  return JSON.stringify({
    body:
      "我把昨日折回原处。地铁里那个抱布娃娃的小孩、楼下咖啡里同事说要离开的那句话——它们没有结成一句话，只在窗玻璃上各自留了一个雾印。今天我不急着安慰自己，先承认一下：我有点舍不得。",
    themes: ["告别", "疲惫", "回望"],
    piercingQuote: "今天我不急着安慰自己。",
    moodArc: { from: "tired", to: "sad", drift: "工作疲惫一路滑入告别的钝痛" },
    echoFromPast: "去年此时你也写过空荡办公室带来的安心，今天它换了形状。",
  });
}

createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    res.setHeader("Content-Type", "application/json");

    if (req.url === "/v1/models") {
      res.end(JSON.stringify({ data: [{ id: "mock-llm" }, { id: "mock-embed" }] }));
      return;
    }

    if (req.url === "/v1/embeddings") {
      const { input } = JSON.parse(body || "{}");
      const text = Array.isArray(input) ? input.join(" ") : String(input ?? "");
      const v = deterministicVec(text, EMBED_DIM);
      res.end(JSON.stringify({ data: [{ embedding: v, index: 0 }], model: "mock-embed" }));
      return;
    }

    if (req.url === "/v1/chat/completions") {
      const req_body = JSON.parse(body || "{}");
      const userMsg = req_body.messages?.find((m) => m.role === "user")?.content ?? "";
      const sysMsg = req_body.messages?.find((m) => m.role === "system")?.content ?? "";
      const content = mockSoulNote(sysMsg + "\n" + userMsg);
      res.end(
        JSON.stringify({
          id: "mock-chat-1",
          choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
          usage: { prompt_tokens: 256, completion_tokens: 256, total_tokens: 512 },
        })
      );
      return;
    }

    if (req.url === "/v1/images/generations") {
      res.end(
        JSON.stringify({
          created: Math.floor(Date.now() / 1000),
          data: [{ b64_json: TINY_PNG_B64 }],
        })
      );
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: "not found", url: req.url }));
  });
}).listen(PORT, () => {
  process.stderr.write(`[mock-llm] listening on http://localhost:${PORT} (embed dim=${EMBED_DIM})\n`);
});
