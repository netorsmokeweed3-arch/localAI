import { ChatMessage, GatewayConfig } from "../types/chat";

export interface ModelsResponse {
  models: string[];
  activeModel?: string;
}

export interface StreamChatOptions {
  maxTokens?: number;
  model?: string;
  temperature?: number;
  topP?: number;
  topK?: number;
  minP?: number;
  repeatPenalty?: number;
  presencePenalty?: number;
  frequencyPenalty?: number;
  seed?: number | null;
  stop?: string[];
  timeoutMs?: number;
}

export interface StreamChatCallbacks {
  onDelta: (deltaText: string, fullText: string) => void;
  onDone?: (finishReason?: string | null) => void;
  onError?: (message: string) => void;
}

export interface StreamChatHandle {
  promise: Promise<string>;
  abort: () => void;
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
      text: reasoningText,
      finishReason,
      hadReasoningOnly: true,
    };
  }

  return { text: "", finishReason, hadReasoningOnly: false };
}

function formatStreamText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const withoutThink = trimmed.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  if (withoutThink) return withoutThink;
  return trimmed.replace(/<\/?think>/gi, "").trim();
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

    if (!res.ok) return { models: [] };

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
  options: StreamChatOptions = {}
): Promise<string> {
  const base = (config.baseUrl ?? "").replace(/\/+$/, "").trim();
  const token = (config.token ?? "").trim();
  if (!base) throw new Error("Не вказано адресу шлюзу (Base URL).");
  if (!token) throw new Error("Не вказано Bearer token.");

  const url = `${base}/v1/chat/completions`;
  const timeoutMs = options.timeoutMs ?? 240000;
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
    const selectedModel = (options.model || config.model || "").trim();

    const body: Record<string, unknown> = {
      messages: payloadMessages,
      max_tokens: options.maxTokens ?? 512,
      stream: false,
    };
    if (selectedModel) body.model = selectedModel;
    if (typeof options.temperature === "number") body.temperature = options.temperature;
    if (typeof options.topP === "number") body.top_p = options.topP;
    if (typeof options.topK === "number") body.top_k = options.topK;
    if (typeof options.minP === "number") body.min_p = options.minP;
    if (typeof options.repeatPenalty === "number") body.repeat_penalty = options.repeatPenalty;
    if (typeof options.presencePenalty === "number") body.presence_penalty = options.presencePenalty;
    if (typeof options.frequencyPenalty === "number") body.frequency_penalty = options.frequencyPenalty;
    if (typeof options.seed === "number") body.seed = options.seed;
    if (options.stop && options.stop.length > 0) body.stop = options.stop;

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

    const data = JSON.parse(rawText) as CompletionResponse;
    if (data?.error) {
      const errMsg =
        typeof data.error === "string"
          ? data.error
          : data.error.message || "Помилка генерації на шлюзі";
      throw new Error(errMsg);
    }

    const extracted = extractAssistantText(data);
    const finalText = formatStreamText(extracted.text);
    if (!finalText) {
      return `(порожня відповідь, finish_reason: ${extracted.finishReason ?? "unknown"})`;
    }
    return extracted.hadReasoningOnly ? `[Думки] ${finalText}` : finalText;
  } catch (err) {
    if (timedOut) {
      throw new Error(`Таймаут очікування відповіді (${Math.round(timeoutMs / 1000)} с).`);
    }
    if (err instanceof Error) throw err;
    throw new Error("Невідома помилка під час запиту до шлюзу.");
  } finally {
    clearTimeout(timer);
  }
}

export function streamChatCompletion(
  config: GatewayConfig,
  messages: ChatMessage[],
  options: StreamChatOptions = {},
  callbacks: StreamChatCallbacks
): StreamChatHandle {
  const base = (config.baseUrl ?? "").replace(/\/+$/, "").trim();
  const token = (config.token ?? "").trim();
  const timeoutMs = options.timeoutMs ?? 240000;

  let aborted = false;
  let settled = false;
  let xhr: XMLHttpRequest | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const abort = () => {
    if (settled) return;
    aborted = true;
    cleanup();
    try {
      xhr?.abort();
    } catch {
      // ignore
    }
  };

  const promise = new Promise<string>((resolve, reject) => {
    if (!base) {
      settled = true;
      reject(new Error("Не вказано адресу шлюзу (Base URL)."));
      return;
    }
    if (!token) {
      settled = true;
      reject(new Error("Не вказано Bearer token."));
      return;
    }

    const url = `${base}/v1/chat/completions`;
    const payloadMessages = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const selectedModel = (options.model || config.model || "").trim();
    const body: Record<string, unknown> = {
      messages: payloadMessages,
      max_tokens: options.maxTokens ?? 512,
      stream: true,
    };
    if (selectedModel) body.model = selectedModel;
    if (typeof options.temperature === "number") body.temperature = options.temperature;
    if (typeof options.topP === "number") body.top_p = options.topP;
    if (typeof options.topK === "number") body.top_k = options.topK;
    if (typeof options.minP === "number") body.min_p = options.minP;
    if (typeof options.repeatPenalty === "number") body.repeat_penalty = options.repeatPenalty;
    if (typeof options.presencePenalty === "number") body.presence_penalty = options.presencePenalty;
    if (typeof options.frequencyPenalty === "number") body.frequency_penalty = options.frequencyPenalty;
    if (typeof options.seed === "number") body.seed = options.seed;
    if (options.stop && options.stop.length > 0) body.stop = options.stop;

    xhr = new XMLHttpRequest();
    let cursor = 0;
    let sseBuffer = "";
    let fullContent = "";
    let fullReasoning = "";
    let finishReason: string | null = null;

    const buildCurrentText = () => {
      const contentClean = formatStreamText(fullContent);
      if (contentClean) return contentClean;
      const reasoningClean = formatStreamText(fullReasoning);
      if (reasoningClean) return `[Думки] ${reasoningClean}`;
      return "";
    };

    const fail = (msg: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      callbacks.onError?.(msg);
      reject(new Error(msg));
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const cleaned = buildCurrentText();
      callbacks.onDone?.(finishReason);
      resolve(cleaned);
    };

    const consumeSseChunk = (block: string) => {
      const lines = block.split("\n");
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith(":") || !line.startsWith("data:")) continue;
        const dataStr = line.slice(5).trim();
        if (!dataStr) continue;
        if (dataStr === "[DONE]") {
          finish();
          return;
        }
        try {
          const parsed = JSON.parse(dataStr) as {
            error?: { message?: string } | string;
            choices?: Array<{
              delta?: {
                content?: ContentPart | ContentPart[] | null;
                reasoning_content?: ContentPart | ContentPart[] | null;
                reasoning?: ContentPart | ContentPart[] | null;
                text?: ContentPart | ContentPart[] | null;
              };
              finish_reason?: string | null;
            }>;
          };

          if (parsed.error) {
            const errMsg =
              typeof parsed.error === "string"
                ? parsed.error
                : parsed.error.message || "Помилка стріму на шлюзі";
            fail(errMsg);
            return;
          }

          const choice = parsed.choices?.[0];
          if (choice?.finish_reason) finishReason = choice.finish_reason;

          const deltaContent =
            partsToText(choice?.delta?.content) || partsToText(choice?.delta?.text) || "";
          const deltaReasoning =
            partsToText(choice?.delta?.reasoning_content) ||
            partsToText(choice?.delta?.reasoning) ||
            "";

          if (deltaContent) fullContent += deltaContent;
          if (deltaReasoning) fullReasoning += deltaReasoning;

          if (deltaContent || deltaReasoning) {
            const current = buildCurrentText();
            callbacks.onDelta(deltaContent || deltaReasoning, current);
          }
        } catch {
          // чекаємо повний JSON
        }
      }
    };

    const processProgress = () => {
      if (!xhr || aborted || settled) return;
      const text = xhr.responseText || "";
      if (text.length <= cursor) return;
      const slice = text.slice(cursor);
      cursor = text.length;

      sseBuffer += slice.replace(/\r\n/g, "\n");
      const parts = sseBuffer.split("\n\n");
      sseBuffer = parts.pop() ?? "";
      for (const part of parts) {
        consumeSseChunk(part);
        if (settled) return;
      }
    };

    timer = setTimeout(() => {
      aborted = true;
      try {
        xhr?.abort();
      } catch {
        // ignore
      }
      fail(`Таймаут очікування відповіді (${Math.round(timeoutMs / 1000)} с).`);
    }, timeoutMs);

    xhr.open("POST", url, true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Cache-Control", "no-cache");

    xhr.onprogress = processProgress;
    xhr.onreadystatechange = () => {
      if (!xhr) return;
      if (xhr.readyState >= 3) processProgress();
      if (xhr.readyState === 4) {
        if (aborted) {
          finish();
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          if (sseBuffer.trim()) {
            consumeSseChunk(sseBuffer);
            sseBuffer = "";
          }
          finish();
        } else {
          const errText = (xhr.responseText || "").slice(0, 300);
          fail(`Gateway ${xhr.status}: ${errText || "помилка стріму"}`);
        }
      }
    };

    xhr.onerror = () => {
      if (aborted) {
        finish();
        return;
      }
      fail("Мережева помилка під час SSE-стрімінгу.");
    };

    xhr.send(JSON.stringify(body));
  });

  return { promise, abort };
}