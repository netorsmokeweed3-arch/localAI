import { ChatMessage, GatewayConfig } from "../types/chat";

export interface ModelsResponse {
  models: string[];
  activeModel?: string;
}

type ContentPart = string | { type?: string; text?: string; content?: string };

interface CompletionMessage {
  content?: ContentPart | ContentPart[] | null;
  reasoning_content?: string | null;
  reasoning?: string | null;
  text?: string | null;
}

interface CompletionChoice {
  message?: CompletionMessage;
  text?: string;
  finish_reason?: string | null;
}

interface CompletionResponse {
  choices?: CompletionChoice[];
  output_text?: string;
  error?: { message?: string } | string;
}

function partsToText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object") {
          const p = part as { text?: unknown; content?: unknown };
          if (typeof p.text === "string") return p.text;
          if (typeof p.content === "string") return p.content;
        }
        return "";
      })
      .join("");
  }
  return "";
}

function extractAssistantText(data: CompletionResponse): {
  text: string;
  finishReason?: string | null;
  hadReasoningOnly: boolean;
} {
  const choice = data?.choices?.[0];
  const msg = choice?.message;
  const finishReason = choice?.finish_reason ?? null;

  const contentText = partsToText(msg?.content).trim();
  if (contentText) {
    return { text: contentText, finishReason, hadReasoningOnly: false };
  }

  const reasoningText = (
    partsToText(msg?.reasoning_content) ||
    partsToText(msg?.reasoning) ||
    ""
  ).trim();

  const fallbackText = (
    partsToText(msg?.text) ||
    partsToText(choice?.text) ||
    partsToText(data?.output_text) ||
    ""
  ).trim();

  if (fallbackText) {
    return { text: fallbackText, finishReason, hadReasoningOnly: false };
  }

  if (reasoningText) {
    return {
      text: "",
      finishReason,
      hadReasoningOnly: true,
    };
  }

  return { text: "", finishReason, hadReasoningOnly: false };
}

function stripThinkBlocks(text: string): string {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  return cleaned || text.trim();
}

export async function fetchModels(
  config: GatewayConfig,
  timeoutMs = 12000
): Promise<ModelsResponse> {
  const base = (config.baseUrl ?? "").replace(/\/+$/, "").trim();
  const token = (config.token ?? "").trim();
  if (!base || !token) return { models: [] };

  const url = `${base}/v1/models`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Cache-Control": "no-cache",
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return { models: [] };
    }

    const rawText = await res.text();
    if (!rawText.trim()) return { models: [] };

    let data: { data?: Array<{ id?: string }>; active_model?: string };
    try {
      data = JSON.parse(rawText);
    } catch {
      return { models: [] };
    }

    const list: string[] = Array.isArray(data?.data)
      ? data.data
          .map((item) => item?.id)
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];

    const activeModel =
      typeof data?.active_model === "string" ? data.active_model : list[0];

    return { models: list, activeModel };
  } catch {
    return { models: [] };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendChatCompletion(
  config: GatewayConfig,
  messages: ChatMessage[],
  maxTokens = 512,
  model?: string,
  timeoutMs = 240000
): Promise<string> {
  const base = (config.baseUrl ?? "").replace(/\/+$/, "").trim();
  const token = (config.token ?? "").trim();
  if (!base) {
    throw new Error("Не вказано адресу шлюзу (Base URL).");
  }
  if (!token) {
    throw new Error("Не вказано Bearer token.");
  }

  const url = `${base}/v1/chat/completions`;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const payloadMessages = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const selectedModel = (model || config.model || "").trim();

    const body: Record<string, unknown> = {
      messages: payloadMessages,
      max_tokens: maxTokens,
      stream: false,
    };
    if (selectedModel) {
      body.model = selectedModel;
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "Cache-Control": "no-cache",
      },
      signal: controller.signal,
      body: JSON.stringify(body),
    });

    const rawText = await res.text();

    if (!res.ok) {
      throw new Error(`Gateway ${res.status}: ${rawText || "порожня відповідь помилки"}`);
    }

    if (!rawText.trim()) {
      throw new Error("Шлюз повернув порожнє тіло відповіді (HTTP 200).");
    }

    let data: CompletionResponse;
    try {
      data = JSON.parse(rawText) as CompletionResponse;
    } catch {
      throw new Error(`Невалідний JSON від шлюзу: ${rawText.slice(0, 200)}`);
    }

    if (data?.error) {
      const errMsg =
        typeof data.error === "string"
          ? data.error
          : data.error.message || "Помилка генерації на шлюзі";
      throw new Error(errMsg);
    }

    const extracted = extractAssistantText(data);
    const finalText = stripThinkBlocks(extracted.text);

    if (!finalText) {
      if (extracted.hadReasoningOnly) {
        throw new Error(
          `Модель витратила весь ліміт (${maxTokens} токенів) на роздуми й не видала відповідь. Підніми ліміт токенів.`
        );
      }
      throw new Error(
        `Порожня відповідь від моделі (finish_reason: ${extracted.finishReason ?? "unknown"}).`
      );
    }

    return finalText;
  } catch (err) {
    if (timedOut) {
      throw new Error(`Таймаут очікування відповіді (${Math.round(timeoutMs / 1000)} с).`);
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error("Невідома помилка під час запиту до шлюзу.");
  } finally {
    clearTimeout(timer);
  }
}