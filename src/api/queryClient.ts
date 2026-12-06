import { AppState } from 'react-native';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

/**
 * Shared query client.
 *
 * The retry rule matters on mobile: a 4xx means the request was wrong and will
 * stay wrong, so retrying only burns battery and delays the error the user
 * needs to see. Network blips (statusCode 0) and 5xx are worth a second go.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60_000,
      // Must outlive the persisted cache's maxAge or restored entries get collected at once.
      gcTime: 24 * 60 * 60_000,
      retry: (failureCount, error) => {
        if (error instanceof ApiError) {
          if (error.statusCode >= 400 && error.statusCode < 500) return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: false,
    },
  },
});

// React Query only knows "focused" on the web. Without this, every refetchInterval (orders, chat,
// notifications, the partner dashboards) keeps polling while the app is in the background, burning
// battery and data. Wire it to AppState so polling pauses in the background and refetches on return.
focusManager.setEventListener((handleFocus) => {
  const sub = AppState.addEventListener('change', (state) => handleFocus(state === 'active'));
  return () => sub.remove();
});
