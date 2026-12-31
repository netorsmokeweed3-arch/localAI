import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchModels, sendChatCompletion } from "../services/aiClient";
import {
  DEFAULT_CONFIG,
  loadConfig,
  loadThreads,
  saveConfig,
  saveThreads,
} from "../services/storage";
import { Attachment, ChatMessage, ChatThread, GatewayConfig } from "../types/chat";

function createThread(index = 1): ChatThread {
  const now = Date.now();
  return {
    id: `t_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: `Новий чат ${index}`,
    messages: [],
    createdAt: now,
    updatedAt: now,
    pinned: false,
  };
}

export function useChatStore() {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [config, setConfig] = useState<GatewayConfig>(DEFAULT_CONFIG);
  const [maxTokens, setMaxTokens] = useState<number>(512);
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [loadingModels, setLoadingModels] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const configRef = useRef<GatewayConfig>(config);
  configRef.current = config;

  const threadsRef = useRef<ChatThread[]>(threads);
  threadsRef.current = threads;

  const activeIdRef = useRef<string>(activeId);
  activeIdRef.current = activeId;

  const sendingRef = useRef<boolean>(sending);
  sendingRef.current = sending;

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshInFlightRef = useRef<boolean>(false);
  const lastFetchedKeyRef = useRef<string>("");

  const refreshModels = useCallback(async (cfg?: GatewayConfig, force = false) => {
    const target = cfg ?? configRef.current;
    const base = (target.baseUrl ?? "").trim().replace(/\/+$/, "");
    const token = (target.token ?? "").trim();

    if (!base || !token) {
      setModels([]);
      return;
    }

    const key = `${base}|${token}`;
    if (!force && refreshInFlightRef.current) {
      return;
    }
    if (!force && key === lastFetchedKeyRef.current && refreshInFlightRef.current) {
      return;
    }

    refreshInFlightRef.current = true;
    setLoadingModels(true);
    try {
      const res = await fetchModels({ ...target, baseUrl: base, token });
      lastFetchedKeyRef.current = key;
      setModels(res.models);
      setSelectedModel((prev) => {
        if (prev && res.models.includes(prev)) return prev;
        return res.activeModel || res.models[0] || prev;
      });
    } finally {
      refreshInFlightRef.current = false;
      setLoadingModels(false);
    }
  }, []);

  const scheduleRefreshModels = useCallback(
    (cfg: GatewayConfig) => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = setTimeout(() => {
        void refreshModels(cfg, true);
      }, 650);
    },
    [refreshModels]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedThreads, loadedCfg] = await Promise.all([
        loadThreads(),
        loadConfig(),
      ]);
      if (!mounted) return;

      setConfig(loadedCfg);
      configRef.current = loadedCfg;
      if (loadedCfg.model) setSelectedModel(loadedCfg.model);

      if (loadedThreads.length > 0) {
        const normalized = loadedThreads.map((t) => ({
          ...t,
          createdAt: t.createdAt ?? t.updatedAt ?? Date.now(),
          pinned: Boolean(t.pinned),
        }));
        setThreads(normalized);
        setActiveId(normalized[0].id);
      } else {
        const initial = createThread(1);
        setThreads([initial]);
        setActiveId(initial.id);
        await saveThreads([initial]);
      }

      if (loadedCfg.baseUrl.trim() && loadedCfg.token.trim()) {
        await refreshModels(loadedCfg, true);
      }
    })();

    return () => {
      mounted = false;
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, [refreshModels]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? threads[0] ?? null,
    [threads, activeId]
  );

  const createNewChat = useCallback(async () => {
    const currentThreads = threadsRef.current;
    const fresh = createThread(currentThreads.length + 1);
    const next = [fresh, ...currentThreads];
    setThreads(next);
    setActiveId(fresh.id);
    setError(null);
    await saveThreads(next);
  }, []);

  const selectChat = useCallback((id: string) => {
    setActiveId(id);
    setError(null);
  }, []);

  const deleteChat = useCallback(async (id: string) => {
    const currentThreads = threadsRef.current;
    const filtered = currentThreads.filter((t) => t.id !== id);
    if (filtered.length === 0) {
      const fresh = createThread(1);
      setThreads([fresh]);
      setActiveId(fresh.id);
      await saveThreads([fresh]);
      return;
    }
    setThreads(filtered);
    if (activeIdRef.current === id) setActiveId(filtered[0].id);
    await saveThreads(filtered);
  }, []);

  const togglePinChat = useCallback(async (id: string) => {
    const next = threadsRef.current.map((t) =>
      t.id === id ? { ...t, pinned: !t.pinned } : t
    );
    setThreads(next);
    await saveThreads(next);
  }, []);

  const updateConfig = useCallback(
    async (nextCfg: GatewayConfig) => {
      const prev = configRef.current;
      const normalized: GatewayConfig = {
        ...nextCfg,
        baseUrl: (nextCfg.baseUrl ?? "").trim().replace(/\/+$/, ""),
        token: (nextCfg.token ?? "").trim(),
      };
      setConfig(normalized);
      configRef.current = normalized;
      await saveConfig(normalized);

      const connectionChanged =
        normalized.baseUrl !== prev.baseUrl || normalized.token !== prev.token;
      if (connectionChanged && normalized.baseUrl && normalized.token) {
        scheduleRefreshModels(normalized);
      } else if (!normalized.baseUrl || !normalized.token) {
        setModels([]);
      }
    },
    [scheduleRefreshModels]
  );

  const selectModel = useCallback(async (model: string) => {
    setSelectedModel(model);
    const nextCfg = { ...configRef.current, model };
    setConfig(nextCfg);
    configRef.current = nextCfg;
    await saveConfig(nextCfg);
  }, []);

  const sendMessage = useCallback(
    async (text: string, attachments: Attachment[] = []) => {
      const trimmed = text.trim();
      const currentThreads = threadsRef.current;
      const currentActive =
        currentThreads.find((t) => t.id === activeIdRef.current) ??
        currentThreads[0] ??
        null;

      if ((!trimmed && attachments.length === 0) || sendingRef.current || !currentActive) {
        return;
      }

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `m_${now}`,
        role: "user",
        content: trimmed || "[Вкладення]",
        attachments,
        createdAt: now,
      };

      const updatedMessages = [...currentActive.messages, userMsg];
      const nextTitle =
        currentActive.title.startsWith("Новий чат") && trimmed
          ? trimmed.slice(0, 32)
          : currentActive.title;

      const optimisticThreads = currentThreads.map((t) =>
        t.id === currentActive.id
          ? { ...t, title: nextTitle, messages: updatedMessages, updatedAt: now }
          : t
      );

      setThreads(optimisticThreads);
      sendingRef.current = true;
      setSending(true);
      setError(null);

      const cfg = configRef.current;

      try {
        const reply = await sendChatCompletion(
          cfg,
          updatedMessages,
          maxTokens,
          selectedModel || cfg.model,
          240000
        );
        const aiMsg: ChatMessage = {
          id: `m_${Date.now()}_ai`,
          role: "assistant",
          content: reply || "(порожня відповідь)",
          createdAt: Date.now(),
        };
        const finalThreads = optimisticThreads.map((t) =>
          t.id === currentActive.id
            ? {
                ...t,
                messages: [...updatedMessages, aiMsg],
                updatedAt: Date.now(),
              }
            : t
        );
        setThreads(finalThreads);
        await saveThreads(finalThreads);
      } catch (e) {
        await saveThreads(optimisticThreads);
        setError(e instanceof Error ? e.message : "Помилка запиту до шлюзу");
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [maxTokens, selectedModel]
  );

  return {
    threads,
    activeThread,
    config,
    maxTokens,
    models,
    selectedModel,
    loadingModels,
    sending,
    error,
    createNewChat,
    selectChat,
    deleteChat,
    togglePinChat,
    updateConfig,
    selectModel,
    refreshModels,
    setMaxTokens,
    sendMessage,
  };
}