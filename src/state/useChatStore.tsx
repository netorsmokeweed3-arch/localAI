import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchModels, streamChatCompletion } from "../services/aiClient";
import {
  buildDebateMessages,
  createDefaultDebateConfig,
  mergeGenerationParams,
} from "../services/debateRunner";
import {
  DEFAULT_CONFIG,
  loadConfig,
  loadThreads,
  saveConfig,
  saveThreads,
} from "../services/storage";
import {
  Attachment,
  ChatMessage,
  ChatMode,
  ChatThread,
  DebateConfig,
  GatewayConfig,
  GenerationParams,
} from "../types/chat";

function createThread(index = 1): ChatThread {
  const now = Date.now();
  return {
    id: `t_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: `Новий чат ${index}`,
    messages: [],
    createdAt: now,
    updatedAt: now,
    pinned: false,
    mode: "chat",
    systemPrompt: "",
    params: {
      temperature: 0.7,
      topP: 0.9,
      topK: 40,
      minP: 0.05,
      repeatPenalty: 1.1,
      presencePenalty: 0,
      frequencyPenalty: 0,
      maxTokens: 512,
      seed: null,
      stop: [],
    },
    debate: createDefaultDebateConfig(""),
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

  const abortStreamRef = useRef<(() => void) | null>(null);
  const debateStopRef = useRef<boolean>(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshInFlightRef = useRef<boolean>(false);
  const lastFetchedKeyRef = useRef<string>("");

  const stopStreaming = useCallback(() => {
    debateStopRef.current = true;
    abortStreamRef.current?.();
  }, []);

  const refreshModels = useCallback(async (cfg?: GatewayConfig, force = false) => {
    const target = cfg ?? configRef.current;
    const base = (target.baseUrl ?? "").trim().replace(/\/+$/, "");
    const token = (target.token ?? "").trim();

    if (!base || !token) {
      setModels([]);
      return;
    }

    const key = `${base}|${token}`;
    if (!force && refreshInFlightRef.current) return;
    if (!force && key === lastFetchedKeyRef.current && refreshInFlightRef.current) return;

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
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        void refreshModels(cfg, true);
      }, 650);
    },
    [refreshModels]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedThreads, loadedCfg] = await Promise.all([loadThreads(), loadConfig()]);
      if (!mounted) return;

      setConfig(loadedCfg);
      configRef.current = loadedCfg;
      if (loadedCfg.model) setSelectedModel(loadedCfg.model);

      if (loadedThreads.length > 0) {
        const normalized = loadedThreads.map((t) => ({
          ...t,
          createdAt: t.createdAt ?? t.updatedAt ?? Date.now(),
          pinned: Boolean(t.pinned),
          mode: t.mode ?? "chat",
          systemPrompt: t.systemPrompt ?? "",
          params: t.params ?? { maxTokens: 512 },
          debate: t.debate ?? createDefaultDebateConfig(""),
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
      debateStopRef.current = true;
      abortStreamRef.current?.();
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [refreshModels]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? threads[0] ?? null,
    [threads, activeId]
  );

  const persistThreads = useCallback(async (next: ChatThread[]) => {
    threadsRef.current = next;
    setThreads(next);
    await saveThreads(next);
  }, []);

  const createNewChat = useCallback(async () => {
    const currentThreads = threadsRef.current;
    const fresh = createThread(currentThreads.length + 1);
    const next = [fresh, ...currentThreads];
    setActiveId(fresh.id);
    setError(null);
    await persistThreads(next);
  }, [persistThreads]);

  const selectChat = useCallback((id: string) => {
    setActiveId(id);
    setError(null);
  }, []);

  const deleteChat = useCallback(
    async (id: string) => {
      const filtered = threadsRef.current.filter((t) => t.id !== id);
      if (filtered.length === 0) {
        const fresh = createThread(1);
        setActiveId(fresh.id);
        await persistThreads([fresh]);
        return;
      }
      if (activeIdRef.current === id) setActiveId(filtered[0].id);
      await persistThreads(filtered);
    },
    [persistThreads]
  );

  const togglePinChat = useCallback(
    async (id: string) => {
      const next = threadsRef.current.map((t) =>
        t.id === id ? { ...t, pinned: !t.pinned } : t
      );
      await persistThreads(next);
    },
    [persistThreads]
  );

  const updateThreadSettings = useCallback(
    async (
      threadId: string,
      patch: {
        mode?: ChatMode;
        systemPrompt?: string;
        params?: GenerationParams;
        debate?: DebateConfig;
      }
    ) => {
      const next = threadsRef.current.map((t) => {
        if (t.id !== threadId) return t;
        const mergedParams = { ...(t.params ?? {}), ...(patch.params ?? {}) };
        return {
          ...t,
          mode: patch.mode ?? t.mode ?? "chat",
          systemPrompt: patch.systemPrompt ?? t.systemPrompt ?? "",
          params: mergedParams,
          debate: patch.debate ?? t.debate ?? createDefaultDebateConfig(""),
          updatedAt: Date.now(),
        };
      });
      if (patch.params?.maxTokens && threadId === activeIdRef.current) {
        setMaxTokens(patch.params.maxTokens);
      }
      await persistThreads(next);
    },
    [persistThreads]
  );

  const setDebateAgentModel = useCallback(
    async (threadId: string, agentId: string, model: string) => {
      const next = threadsRef.current.map((t) => {
        if (t.id !== threadId) return t;
        const currentDebate = t.debate ?? createDefaultDebateConfig("");
        return {
          ...t,
          updatedAt: Date.now(),
          debate: {
            ...currentDebate,
            agents: currentDebate.agents.map((a) =>
              a.id === agentId ? { ...a, model } : a
            ),
          },
        };
      });
      await persistThreads(next);
    },
    [persistThreads]
  );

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

  const runSingleAssistantTurn = useCallback(
    async (
      threadId: string,
      messagesForApi: ChatMessage[],
      options: {
        model: string;
        params: GenerationParams;
        agentName?: string;
        aiMsgId: string;
      }
    ) => {
      const cfg = configRef.current;
      const updateAssistant = (content: string, isPartial?: boolean) => {
        const next = threadsRef.current.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            updatedAt: Date.now(),
            messages: t.messages.map((m) =>
              m.id === options.aiMsgId
                ? {
                    ...m,
                    content,
                    agentName: options.agentName ?? m.agentName,
                    isPartial,
                  }
                : m
            ),
          };
        });
        threadsRef.current = next;
        setThreads(next);
      };

      const handle = streamChatCompletion(
        cfg,
        messagesForApi,
        {
          model: options.model,
          maxTokens: options.params.maxTokens ?? maxTokens,
          temperature: options.params.temperature,
          topP: options.params.topP,
          topK: options.params.topK,
          minP: options.params.minP,
          repeatPenalty: options.params.repeatPenalty,
          presencePenalty: options.params.presencePenalty,
          frequencyPenalty: options.params.frequencyPenalty,
          seed: options.params.seed,
          stop: options.params.stop,
          timeoutMs: 240000,
        },
        {
          onDelta: (_delta, fullText) => {
            updateAssistant(fullText, true);
          },
        }
      );
      abortStreamRef.current = handle.abort;

      try {
        const finalReply = await handle.promise;
        const currentText =
          threadsRef.current
            .find((t) => t.id === threadId)
            ?.messages.find((m) => m.id === options.aiMsgId)?.content ?? "";
        const resolved =
          finalReply.trim() || currentText.trim() || "(порожня відповідь)";
        updateAssistant(resolved, false);
      } catch (e) {
        const currentText =
          threadsRef.current
            .find((t) => t.id === threadId)
            ?.messages.find((m) => m.id === options.aiMsgId)?.content ?? "";
        if (currentText.trim()) {
          updateAssistant(currentText.trim(), true);
        } else {
          const withoutEmpty = threadsRef.current.map((t) =>
            t.id === threadId
              ? { ...t, messages: t.messages.filter((m) => m.id !== options.aiMsgId) }
              : t
          );
          threadsRef.current = withoutEmpty;
          setThreads(withoutEmpty);
        }
        throw e;
      } finally {
        abortStreamRef.current = null;
      }
    },
    [maxTokens]
  );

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

      debateStopRef.current = false;
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `m_${now}`,
        role: "user",
        content: trimmed || "[Вкладення]",
        attachments,
        createdAt: now,
      };
      const aiMsgId = `m_${now}_ai`;
      const placeholderAiMsg: ChatMessage = {
        id: aiMsgId,
        role: "assistant",
        content: "",
        createdAt: now + 1,
        isPartial: true,
      };

      const isDebate = (currentActive.mode ?? "chat") === "debate";
      const debate = currentActive.debate ?? createDefaultDebateConfig("");
      const activeAgent =
        debate.agents[debate.activeAgentIndex % Math.max(1, debate.agents.length)];

      const nextTitle =
        currentActive.title.startsWith("Новий чат") && trimmed
          ? trimmed.slice(0, 32)
          : currentActive.title;

      const optimisticThreads = currentThreads.map((t) =>
        t.id === currentActive.id
          ? {
              ...t,
              title: nextTitle,
              messages: [...t.messages, userMsg, placeholderAiMsg],
              updatedAt: now,
            }
          : t
      );

      threadsRef.current = optimisticThreads;
      setThreads(optimisticThreads);
      sendingRef.current = true;
      setSending(true);
      setError(null);

      try {
        const baseParams: GenerationParams = {
          ...(currentActive.params ?? {}),
          maxTokens: currentActive.params?.maxTokens ?? maxTokens,
        };

        if (isDebate && activeAgent) {
          const merged = mergeGenerationParams(baseParams, activeAgent.paramsOverride);
          const history =
            threadsRef.current
              .find((t) => t.id === currentActive.id)
              ?.messages.filter((m) => m.id !== aiMsgId) ?? [];
          const payloadMessages = buildDebateMessages(debate, activeAgent, history);

          await runSingleAssistantTurn(currentActive.id, payloadMessages, {
            model: activeAgent.model || selectedModel || configRef.current.model || "",
            params: merged,
            agentName: activeAgent.name,
            aiMsgId,
          });

          const nextTurnCount = debate.turnCount + 1;
          const nextIndex = (debate.activeAgentIndex + 1) % debate.agents.length;
          const shouldContinueAuto =
            debate.autoRun &&
            !debateStopRef.current &&
            nextTurnCount < debate.maxTurns;

          await updateThreadSettings(currentActive.id, {
            debate: {
              ...debate,
              turnCount: nextTurnCount,
              activeAgentIndex: nextIndex,
              autoRun: shouldContinueAuto,
            },
          });

          if (shouldContinueAuto) {
            sendingRef.current = false;
            setSending(false);
            await sendMessage(
              `Продовж дебати на тему: ${debate.topic || "вільний діалог"}.`
            );
            return;
          }
        } else {
          const history =
            threadsRef.current
              .find((t) => t.id === currentActive.id)
              ?.messages.filter((m) => m.id !== aiMsgId) ?? [];
          const messagesForApi: ChatMessage[] = currentActive.systemPrompt?.trim()
            ? [
                {
                  id: `sys_${currentActive.id}`,
                  role: "system",
                  content: currentActive.systemPrompt.trim(),
                  createdAt: 0,
                },
                ...history,
              ]
            : history;

          await runSingleAssistantTurn(currentActive.id, messagesForApi, {
            model: selectedModel || configRef.current.model || "",
            params: baseParams,
            aiMsgId,
          });
        }

        await saveThreads(threadsRef.current);
      } catch (e) {
        await saveThreads(threadsRef.current);
        setError(e instanceof Error ? e.message : "Помилка запиту до шлюзу");
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [maxTokens, runSingleAssistantTurn, selectedModel, updateThreadSettings]
  );

  const runDebateStep = useCallback(async () => {
    const currentActive =
      threadsRef.current.find((t) => t.id === activeIdRef.current) ?? null;
    if (!currentActive || sendingRef.current) return;
    const topic = currentActive.debate?.topic?.trim() || "Продовж діалог.";
    await sendMessage(topic);
  }, [sendMessage]);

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
    updateThreadSettings,
    setDebateAgentModel,
    selectModel,
    refreshModels,
    setMaxTokens,
    sendMessage,
    runDebateStep,
    stopStreaming,
  };
}