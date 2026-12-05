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

export interface BhojuMealCard {
  id: string;
  name: string;
  kitchenName: string;
  price: number;
  calories: number | null;
  protein: number | null;
  isVeg: boolean;
  imageUrl?: string;
}

export interface BhojuChatReply {
  reply: string;
  source: 'AI' | 'TEMPLATE';
  suggestions: string[];
  /** Real dishes (max 3), only on food questions. */
  meals?: BhojuMealCard[];
}

export const bhojuApi = {
  /** Public endpoint - guests and signed-in customers both use it. */
  chat: (input: BhojuChatInput) =>
    apiClient.post<BhojuChatReply>('/bhoju/chat', input, { skipAuth: true }),
};
