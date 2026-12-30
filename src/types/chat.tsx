export type Role = "system" | "user" | "assistant";

export interface Attachment {
  id: string;
  uri: string;
  mimeType?: string;
  fileName?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  attachments?: Attachment[];
  createdAt: number;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  systemPrompt?: string;
}

export interface GatewayConfig {
  baseUrl: string; // наприклад, http://192.168.1.114:8000
  token: string;   // Bearer-токен шлюзу
  model?: string;  // обрана модель для відправки в запиті
}