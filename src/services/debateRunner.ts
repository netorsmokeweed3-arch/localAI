import { ChatMessage, DebateAgentConfig, DebateConfig, GenerationParams } from "../types/chat";

export function createDefaultDebateAgents(): DebateAgentConfig[] {
  return [
    {
      id: "agent_a",
      name: "Агент 1",
      role: "Скептик / аналітик",
      systemPrompt:
        "Ти береш участь у дебатах. Відповідай чітко, аргументовано й по суті, спираючись на факти та логіку.",
      paramsOverride: {},
    },
    {
      id: "agent_b",
      name: "Агент 2",
      role: "Опонент / практик",
      systemPrompt:
        "Ти береш участь у дебатах. Оспорюй слабкі місця попередньої репліки, наводь приклади з практики й тримай темп.",
      paramsOverride: {},
    },
  ];
}

export function createDefaultDebateConfig(topic = ""): DebateConfig {
  return {
    topic,
    autoRun: false,
    maxTurns: 8,
    turnCount: 0,
    activeAgentIndex: 0,
    agents: createDefaultDebateAgents(),
  };
}

export function mergeGenerationParams(
  base: GenerationParams | undefined,
  override: GenerationParams | undefined
): GenerationParams {
  return {
    temperature: override?.temperature ?? base?.temperature,
    topP: override?.topP ?? base?.topP,
    topK: override?.topK ?? base?.topK,
    minP: override?.minP ?? base?.minP,
    repeatPenalty: override?.repeatPenalty ?? base?.repeatPenalty,
    presencePenalty: override?.presencePenalty ?? base?.presencePenalty,
    frequencyPenalty: override?.frequencyPenalty ?? base?.frequencyPenalty,
    maxTokens: override?.maxTokens ?? base?.maxTokens ?? 512,
    seed: override?.seed !== undefined ? override.seed : base?.seed,
    stop: override?.stop && override.stop.length > 0 ? override.stop : base?.stop,
  };
}

export function buildDebateMessages(
  debate: DebateConfig,
  agent: DebateAgentConfig,
  history: ChatMessage[]
): ChatMessage[] {
  const topicLine = debate.topic.trim()
    ? `Тема діалогу/спору: ${debate.topic.trim()}`
    : "Формат: вільний діалог без жорсткої теми.";

  const roleLine = agent.role.trim() ? `Твоя роль: ${agent.role.trim()}.` : "";
  const systemContent = [agent.systemPrompt.trim(), roleLine, topicLine]
    .filter(Boolean)
    .join("\n");

  const mappedHistory: ChatMessage[] = history
    .filter((m) => m.role !== "system" && m.content.trim().length > 0)
    .map((m) => {
      if (m.role === "user") {
        return { ...m, role: "user" };
      }
      const speaker = m.agentName || "Інший агент";
      const isSelf = speaker === agent.name;
      return {
        ...m,
        role: isSelf ? "assistant" : "user",
        content: isSelf ? m.content : `[${speaker}]: ${m.content}`,
      };
    });

  return [
    {
      id: `sys_${agent.id}`,
      role: "system",
      content: systemContent,
      createdAt: 0,
    },
    ...mappedHistory,
  ];
}