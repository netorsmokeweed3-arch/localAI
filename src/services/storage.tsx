import { createMMKV, type MMKV } from "react-native-mmkv";
import { ChatThread, GatewayConfig } from "../types/chat";
import { PatternId, ThemeId } from "../theme/themes";

export interface UiPrefs {
  themeId: ThemeId;
  patternId: PatternId;
  activeThreadId: string;
  maxTokens: number;
}

export const DEFAULT_GATEWAY_TOKEN = "change-me-secret-token";

export const DEFAULT_CONFIG: GatewayConfig = {
  baseUrl: "",
  token: DEFAULT_GATEWAY_TOKEN,
  model: "",
};

export const DEFAULT_UI_PREFS: UiPrefs = {
  themeId: "crimsonGlass",
  patternId: "geometry",
  activeThreadId: "",
  maxTokens: 512,
};

const KEYS = {
  config: "gateway_config_v1",
  threads: "chat_threads_v1",
  uiPrefs: "ui_prefs_v1",
} as const;

let memoryThreads: ChatThread[] = [];
let memoryConfig: GatewayConfig = { ...DEFAULT_CONFIG };
let memoryUiPrefs: UiPrefs = { ...DEFAULT_UI_PREFS };

let mmkv: MMKV | null = null;
try {
  mmkv = createMMKV({ id: "local_ai_storage" });
} catch {
  mmkv = null;
}

function readString(key: string): string | undefined {
  if (!mmkv) return undefined;
  return mmkv.getString(key);
}

function writeString(key: string, value: string): void {
  if (!mmkv) return;
  mmkv.set(key, value);
}

export async function loadThreads(): Promise<ChatThread[]> {
  try {
    const raw = readString(KEYS.threads);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryThreads = parsed as ChatThread[];
        return memoryThreads;
      }
    }
  } catch {
    // падаємо на фолбек у пам'яті
  }
  return memoryThreads;
}

export async function saveThreads(threads: ChatThread[]): Promise<void> {
  memoryThreads = threads;
  try {
    writeString(KEYS.threads, JSON.stringify(threads));
  } catch {
    // ігноруємо помилку запису
  }
}

export async function loadConfig(): Promise<GatewayConfig> {
  try {
    const raw = readString(KEYS.config);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GatewayConfig>;
      memoryConfig = {
        baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl.trim() : "",
        token:
          typeof parsed.token === "string" && parsed.token.trim()
            ? parsed.token.trim()
            : DEFAULT_CONFIG.token,
        model: typeof parsed.model === "string" ? parsed.model : "",
      };
      return { ...memoryConfig };
    }
  } catch {
    // падаємо на дефолт/пам'ять
  }
  return { ...memoryConfig };
}

export async function saveConfig(config: GatewayConfig): Promise<void> {
  const normalized: GatewayConfig = {
    baseUrl: (config.baseUrl ?? "").trim(),
    token: (config.token ?? "").trim(),
    model: config.model ?? "",
  };
  memoryConfig = normalized;
  try {
    writeString(KEYS.config, JSON.stringify(normalized));
  } catch {
    // ігноруємо помилку запису
  }
}

export function loadUiPrefs(): UiPrefs {
  try {
    const raw = readString(KEYS.uiPrefs);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UiPrefs>;
      memoryUiPrefs = {
        themeId: (parsed.themeId as ThemeId) || DEFAULT_UI_PREFS.themeId,
        patternId: (parsed.patternId as PatternId) || DEFAULT_UI_PREFS.patternId,
        activeThreadId:
          typeof parsed.activeThreadId === "string" ? parsed.activeThreadId : "",
        maxTokens:
          typeof parsed.maxTokens === "number"
            ? parsed.maxTokens
            : DEFAULT_UI_PREFS.maxTokens,
      };
      return memoryUiPrefs;
    }
  } catch {
    // падаємо на дефолт/пам'ять
  }
  return { ...memoryUiPrefs };
}

export function saveUiPrefs(patch: Partial<UiPrefs>): void {
  memoryUiPrefs = { ...memoryUiPrefs, ...patch };
  try {
    writeString(KEYS.uiPrefs, JSON.stringify(memoryUiPrefs));
  } catch {
    // ігноруємо помилку запису
  }
}