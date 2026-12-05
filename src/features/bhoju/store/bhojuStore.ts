import { create } from 'zustand';
import type { BhojuMealCard } from '@api/endpoints/bhoju.api';

export interface BhojuMessage {
  id: string;
  role: 'user' | 'bhoju';
  text: string;
  /** Dish cards attached to a Bhoju reply. */
  meals?: BhojuMealCard[];
  /** Set on a user message whose request failed. */
  failed?: boolean;
}

interface BhojuState {
  messages: BhojuMessage[];
  suggestions: string[];
  error: string | null;
  setMessages: (updater: (prev: BhojuMessage[]) => BhojuMessage[]) => void;
  setSuggestions: (s: string[]) => void;
  setError: (e: string | null) => void;
  clear: () => void;
}

/** In-memory only: the chat survives leaving the screen, not an app restart. */
export const useBhojuStore = create<BhojuState>((set) => ({
  messages: [],
  suggestions: [],
  error: null,
  setMessages: (updater) => set((s) => ({ messages: updater(s.messages) })),
  setSuggestions: (suggestions) => set({ suggestions }),
  setError: (error) => set({ error }),
  clear: () => set({ messages: [], suggestions: [], error: null }),
}));
