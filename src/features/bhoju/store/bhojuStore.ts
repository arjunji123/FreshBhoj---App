import { create } from 'zustand';

export interface BhojuMessage {
  id: string;
  role: 'user' | 'bhoju';
  text: string;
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
}

/** In-memory only: the chat survives leaving the screen, not an app restart. */
export const useBhojuStore = create<BhojuState>((set) => ({
  messages: [],
  suggestions: [],
  error: null,
  setMessages: (updater) => set((s) => ({ messages: updater(s.messages) })),
  setSuggestions: (suggestions) => set({ suggestions }),
  setError: (error) => set({ error }),
}));
