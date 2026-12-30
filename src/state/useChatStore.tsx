import { useCallback, useEffect, useMemo, useState } from "react";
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

  const refreshModels = useCallback(
    async (cfg: GatewayConfig = config) => {
      if (!cfg.baseUrl) return;
      setLoadingModels(true);
      try {
        const res = await fetchModels(cfg);
        setModels(res.models);
        setSelectedModel((prev) => {
          if (prev && res.models.includes(prev)) return prev;
          return res.activeModel || res.models[0] || prev;
        });
      } finally {
        setLoadingModels(false);
      }
    },
    [config]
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

      refreshModels(loadedCfg);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshModels]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? threads[0] ?? null,
    [threads, activeId]
  );

  const createNewChat = useCallback(async () => {
    const fresh = createThread(threads.length + 1);
    const next = [fresh, ...threads];
    setThreads(next);
    setActiveId(fresh.id);
    setError(null);
    await saveThreads(next);
  }, [threads]);

  const selectChat = useCallback((id: string) => {
    setActiveId(id);
    setError(null);
  }, []);

  const deleteChat = useCallback(
    async (id: string) => {
      const filtered = threads.filter((t) => t.id !== id);
      if (filtered.length === 0) {
        const fresh = createThread(1);
        setThreads([fresh]);
        setActiveId(fresh.id);
        await saveThreads([fresh]);
        return;
      }
      setThreads(filtered);
      if (activeId === id) setActiveId(filtered[0].id);
      await saveThreads(filtered);
    },
    [threads, activeId]
  );

  const togglePinChat = useCallback(
    async (id: string) => {
      const next = threads.map((t) =>
        t.id === id ? { ...t, pinned: !t.pinned } : t
      );
      setThreads(next);
      await saveThreads(next);
    },
    [threads]
  );

  const updateConfig = useCallback(
    async (nextCfg: GatewayConfig) => {
      setConfig(nextCfg);
      await saveConfig(nextCfg);
      refreshModels(nextCfg);
    },
    [refreshModels]
  );

  const selectModel = useCallback(
    async (model: string) => {
      setSelectedModel(model);
      const nextCfg = { ...config, model };
      setConfig(nextCfg);
      await saveConfig(nextCfg);
    },
    [config]
  );

  const sendMessage = useCallback(
    async (text: string, attachments: Attachment[] = []) => {
      const trimmed = text.trim();
      if ((!trimmed && attachments.length === 0) || sending || !activeThread) {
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

      const updatedMessages = [...activeThread.messages, userMsg];
      const nextTitle =
        activeThread.title.startsWith("Новий чат") && trimmed
          ? trimmed.slice(0, 32)
          : activeThread.title;

      const optimisticThreads = threads.map((t) =>
        t.id === activeThread.id
          ? { ...t, title: nextTitle, messages: updatedMessages, updatedAt: now }
          : t
      );

      setThreads(optimisticThreads);
      setSending(true);
      setError(null);

      try {
        const reply = await sendChatCompletion(
          config,
          updatedMessages,
          maxTokens,
          selectedModel || config.model
        );
        const aiMsg: ChatMessage = {
          id: `m_${Date.now()}_ai`,
          role: "assistant",
          content: reply || "(порожня відповідь)",
          createdAt: Date.now(),
        };
        const finalThreads = optimisticThreads.map((t) =>
          t.id === activeThread.id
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
        setSending(false);
      }
    },
    [activeThread, config, maxTokens, selectedModel, sending, threads]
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