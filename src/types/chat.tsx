export type Role = "system" | "user" | "assistant";
export type ChatMode = "chat" | "debate";

export interface Attachment {
  id: string;
  uri: string;
  mimeType?: string;
  fileName?: string;
}

export interface GenerationParams {
  temperature?: number;
  topP?: number;
  topK?: number;
  minP?: number;
  repeatPenalty?: number;
  presencePenalty?: number;
  frequencyPenalty?: number;
  maxTokens?: number;
  seed?: number | null;
  stop?: string[];
}

export interface DebateAgentConfig {
  id: string;
  name: string;
  role: string;
  systemPrompt: string;
  model?: string;
  paramsOverride?: GenerationParams;
}

export interface DebateConfig {
  topic: string;
  autoRun: boolean;
  maxTurns: number;
  turnCount: number;
  activeAgentIndex: number;
  agents: DebateAgentConfig[];
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  attachments?: Attachment[];
  createdAt: number;
  agentName?: string;
  isPartial?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  mode?: ChatMode;
  systemPrompt?: string;
  params?: GenerationParams;
  debate?: DebateConfig;
}

export interface GatewayConfig {
  baseUrl: string; // наприклад, http://192.168.1.114:8000
  token: string;   // Bearer-токен шлюзу
  model?: string;  // обрана модель для відправки в запиті
}