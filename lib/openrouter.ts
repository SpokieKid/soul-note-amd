/**
 * [INPUT]: Depends on OPENROUTER_API_KEY env var
 * [OUTPUT]: Exports chatCompletion(), createEmbedding() for AI operations
 * [POS]: Central AI gateway, all LLM/embedding calls go through here
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

/**
 * Send a chat completion request to OpenRouter.
 * Returns a ReadableStream when stream=true, otherwise returns the full response.
 */
export async function chatCompletion(
  messages: ChatMessage[],
  options: ChatOptions = {}
) {
  const {
    model = "anthropic/claude-sonnet-4",
    temperature = 0.7,
    maxTokens = 2048,
    stream = false,
  } = options;

  const response = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
      "X-Title": "LingJi AI Diary",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenRouter API error: ${response.status} ${error}`);
  }

  if (stream) {
    return response.body;
  }

  const data = await response.json();
  return data.choices[0].message.content as string;
}

/**
 * Create an embedding vector for the given text.
 * Uses OpenAI-compatible embedding endpoint via OpenRouter.
 */
export async function createEmbedding(text: string): Promise<number[]> {
  const response = await fetch(`${OPENROUTER_BASE}/embeddings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/text-embedding-3-small",
      input: text,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenRouter Embedding error: ${response.status} ${error}`);
  }

  const data = await response.json();
  return data.data[0].embedding;
}
