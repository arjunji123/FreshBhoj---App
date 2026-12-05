import { apiClient } from '../client';
import type {
  CustomerNotificationCategory,
  NotificationInbox,
  NotificationReadAllResult,
  NotificationReadResult,
} from '../types';

/** The customer notification inbox — derived server-side from orders, kitchen chat, wallet and subscriptions. */
export const notificationsApi = {
  inbox: (params: { page?: number; limit?: number; category?: CustomerNotificationCategory } = {}) =>
    apiClient.get<NotificationInbox>('/customer/notifications', {
      query: params as Record<string, unknown>,
    }),

  unreadCount: () => apiClient.get<{ unreadCount: number }>('/customer/notifications/unread-count'),

  /** Marks one notification as read; ids are exactly as the inbox list returns them. */
  markRead: (id: string) =>
    apiClient.post<NotificationReadResult>(`/customer/notifications/${encodeURIComponent(id)}/read`),

  /** Marks everything in the inbox (or just one category) as read. */
  markAllRead: (category?: CustomerNotificationCategory) =>
    apiClient.post<NotificationReadAllResult>(
      '/customer/notifications/read-all',
      category ? { category } : undefined,
    ),
};
