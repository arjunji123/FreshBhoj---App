import { apiClient } from '../client';

export interface BhojuHistoryTurn {
  role: 'user' | 'bhoju';
  text: string;
}

export interface BhojuChatInput {
  message: string;
  history?: BhojuHistoryTurn[];
  city?: string;
}

export interface BhojuChatReply {
  reply: string;
  source: 'AI' | 'TEMPLATE';
  suggestions: string[];
}

export const bhojuApi = {
  /** Public endpoint - guests and signed-in customers both use it. */
  chat: (input: BhojuChatInput) =>
    apiClient.post<BhojuChatReply>('/bhoju/chat', input, { skipAuth: true }),
};
