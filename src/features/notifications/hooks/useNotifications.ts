import {
  useInfiniteQuery, useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { notificationsApi, qk } from '@api';
import type { CustomerNotificationCategory, NotificationInbox } from '@api/types';
import { useAuthStore } from '@features/authentication/store/authStore';

const PAGE_SIZE = 20;

/** Unread badge for the Home bell. Cheap enough to re-check on a slow cadence. */
export function useUnreadNotificationCount() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery({
    queryKey: qk.notifications.unreadCount,
    queryFn: notificationsApi.unreadCount,
    enabled: Boolean(isAuthenticated),
    staleTime: 30_000,
    refetchInterval: 60_000,
    select: (data) => data.unreadCount,
  });
}

export function useNotificationInbox(category?: CustomerNotificationCategory) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useInfiniteQuery({
    queryKey: qk.notifications.inbox(category),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      notificationsApi.inbox({ page: pageParam as number, limit: PAGE_SIZE, category }),
    getNextPageParam: (lastPage: NotificationInbox) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
    enabled: Boolean(isAuthenticated),
    staleTime: 15_000,
  });
}

type InboxCache = InfiniteData<NotificationInbox>;

/** Applies `fn` to every cached inbox (All + each category tab). */
function patchInboxes(queryClient: QueryClient, fn: (page: NotificationInbox) => NotificationInbox) {
  queryClient.setQueriesData<InboxCache>({ queryKey: ['notifications', 'inbox'] }, (old) =>
    old ? { ...old, pages: old.pages.map(fn) } : old,
  );
}

/**
 * Marks one notification read. The row flips and the badges drop immediately;
 * the server's counts then replace the local guess.
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onMutate: (id) => {
      let wasUnread = false;
      queryClient
        .getQueriesData<InboxCache>({ queryKey: ['notifications', 'inbox'] })
        .forEach(([, cached]) =>
          cached?.pages.forEach((page) =>
            page.items.forEach((item) => {
              if (item.id === id && !item.isRead) wasUnread = true;
            }),
          ),
        );
      if (!wasUnread) return;
      patchInboxes(queryClient, (page) => ({
        ...page,
        unreadCount: Math.max(0, page.unreadCount - 1),
        items: page.items.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
      }));
      queryClient.setQueryData<{ unreadCount: number }>(qk.notifications.unreadCount, (old) =>
        old ? { unreadCount: Math.max(0, old.unreadCount - 1) } : old,
      );
    },
    onSuccess: (result) => {
      queryClient.setQueryData(qk.notifications.unreadCount, { unreadCount: result.unreadCount });
      patchInboxes(queryClient, (page) => ({ ...page, unreadCount: result.unreadCount }));
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: qk.notifications.all });
    },
  });
}

/**
 * Marks everything read, or just one category when a category tab is active.
 * The inbox re-fetches so every row flips to read.
 */
export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (category?: CustomerNotificationCategory) => notificationsApi.markAllRead(category),
    onSuccess: (result) => {
      queryClient.setQueryData(qk.notifications.unreadCount, { unreadCount: result.unreadCount });
      queryClient.invalidateQueries({ queryKey: qk.notifications.all });
    },
  });
}
