import { useCallback, useRef, useState } from 'react';
import { bhojuApi } from '@api/endpoints/bhoju.api';
import { friendlyApiError } from '@utils/apiErrors';
import { useAuthStore } from '@features/authentication/store/authStore';
import { useBhojuStore, type BhojuMessage } from '../store/bhojuStore';

export const BHOJU_MAX_CHARS = 500;
const HISTORY_TURNS = 6;

let seq = 0;
const nextId = () => `bhoju-${Date.now()}-${++seq}`;

/**
 * Drives the Bhoju conversation. Never throws: every failure becomes an inline
 * error and `isSending` always returns to false.
 */
export function useBhojuChat() {
  const messages = useBhojuStore((s) => s.messages);
  const suggestions = useBhojuStore((s) => s.suggestions);
  const error = useBhojuStore((s) => s.error);
  const city = useAuthStore((s) => s.location.city);
  const [isSending, setIsSending] = useState(false);
  const inFlight = useRef(false);

  const request = useCallback(
    async (text: string) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setIsSending(true);
      const store = useBhojuStore.getState();
      store.setError(null);
      store.setSuggestions([]);
      try {
        // History = successful turns before this message (the last item is the message itself).
        const prior = useBhojuStore
          .getState()
          .messages.filter((m) => !m.failed)
          .slice(0, -1)
          .slice(-HISTORY_TURNS)
          .map((m) => ({ role: m.role, text: m.text }));
        const res = await bhojuApi.chat({ message: text, history: prior, city: city || undefined });
        const reply = typeof res?.reply === 'string' && res.reply.trim() ? res.reply : null;
        if (!reply) throw new Error('empty');
        useBhojuStore.getState().setMessages((m) => [
          ...m,
          {
            id: nextId(),
            role: 'bhoju',
            text: reply,
            meals: Array.isArray(res.meals) && res.meals.length ? res.meals.slice(0, 3) : undefined,
          },
        ]);
        useBhojuStore.getState().setSuggestions(Array.isArray(res.suggestions) ? res.suggestions.slice(0, 3) : []);
      } catch (e) {
        useBhojuStore.getState().setMessages((m) => {
          const copy = [...m];
          const last = copy[copy.length - 1];
          if (last && last.role === 'user') copy[copy.length - 1] = { ...last, failed: true };
          return copy;
        });
        useBhojuStore
          .getState()
          .setError(friendlyApiError(e, "Bhoju couldn't answer just now. Check your connection and try again."));
      } finally {
        inFlight.current = false;
        setIsSending(false);
      }
    },
    [city],
  );

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim().slice(0, BHOJU_MAX_CHARS);
      if (!text || inFlight.current) return;
      const msg: BhojuMessage = { id: nextId(), role: 'user', text };
      // A failed message that was never answered is replaced by the new one.
      useBhojuStore.getState().setMessages((m) => [...m.filter((x) => !x.failed), msg]);
      void request(text);
    },
    [request],
  );

  const retry = useCallback(() => {
    const last = useBhojuStore.getState().messages.slice(-1)[0];
    if (!last || last.role !== 'user' || inFlight.current) return;
    useBhojuStore.getState().setMessages((m) => m.map((x) => (x.id === last.id ? { ...x, failed: false } : x)));
    void request(last.text);
  }, [request]);

  const clear = useCallback(() => {
    if (!inFlight.current) useBhojuStore.getState().clear();
  }, []);

  return { messages, suggestions, error, isSending, send, retry, clear };
}
