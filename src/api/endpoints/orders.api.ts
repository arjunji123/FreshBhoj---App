import { apiClient } from '../client';
import type { Cart, OrderCard, OrderDetail, OrderStatus, Paginated, PaymentMethod } from '../types';

export interface PlaceOrderInput {
  addressId: string;
  paymentMethod?: PaymentMethod;
  slotType?: 'NOW' | 'SCHEDULED';
  scheduledFor?: string;
  /** Optional tip in whole rupees (0 to the configured max). */
  tipAmount?: number;
  orderNotes?: string;
}

/** Delivery-later slot grid from `GET /customer/orders/schedule-slots` (IST days, validated like placement). */
export interface ScheduleSlots {
  kitchenId: string;
  minLeadMins: number;
  maxDaysAhead: number;
  stepMins: number;
  days: Array<{ date: string; label: string; slots: Array<{ at: string; label: string }> }>;
}

export interface FitStreak {
  current: number;
  best: number;
  todayDone: boolean;
  /** Oldest first, ending today (IST, YYYY-MM-DD). */
  week: Array<{ date: string; done: boolean }>;
}

export const ordersApi = {
  place: (input: PlaceOrderInput) => apiClient.post<OrderDetail>('/customer/orders', input),

  scheduleSlots: (kitchenId: string) =>
    apiClient.get<ScheduleSlots>('/customer/orders/schedule-slots', { query: { kitchenId } }),

  history: (params: { page?: number; limit?: number; status?: OrderStatus[] } = {}) =>
    apiClient.get<Paginated<OrderCard>>('/customer/orders', { query: params as Record<string, unknown> }),

  active: () => apiClient.get<OrderDetail[]>('/customer/orders/active'),

  /** Short-lived (15 min) signed link to the printable invoice / order receipt of a delivered order. */
  invoiceLink: (id: string) =>
    apiClient.post<{ path: string; expiresAt: string }>(`/customer/orders/${id}/invoice-link`, {}),

  fitStreak: () => apiClient.get<FitStreak>('/customer/orders/fit-streak'),

  detail: (id: string) => apiClient.get<OrderDetail>(`/customer/orders/${id}`),

  /** Polled every ~15s while the tracking screen is open. */
  tracking: (id: string) =>
    apiClient.get<
      Pick<
        OrderDetail,
        | 'id'
        | 'orderNumber'
        | 'status'
        | 'statusLabel'
        | 'canCancel'
        | 'tracking'
        | 'eta'
        | 'kitchen'
        | 'deliveryPartner'
        | 'support'
        | 'refund'
        | 'slot'
      > & { hasUnreadKitchenMessages: boolean }
    >(`/customer/orders/${id}/tracking`),

  confirmPayment: (id: string, paymentRef?: string) =>
    apiClient.post<OrderDetail>(`/customer/orders/${id}/confirm-payment`, { paymentRef }),

  failPayment: (id: string) => apiClient.post<OrderDetail>(`/customer/orders/${id}/fail-payment`),

  cancel: (id: string, reason?: string) =>
    apiClient.post<OrderDetail>(`/customer/orders/${id}/cancel`, { reason }),

  reorder: (id: string) =>
    apiClient.post<{ cart: Cart; addedCount: number; skippedItems: string[] }>(
      `/customer/orders/${id}/reorder`,
    ),

  /** Development helper that walks an order through the tracking stepper. */
  simulateStatus: (id: string, status: OrderStatus) =>
    apiClient.post<OrderDetail>(`/customer/orders/${id}/simulate/${status}`),
};
