import { apiClient } from '../client';

export type SupportIssueType = 'LATE' | 'MISSING_ITEM' | 'WRONG_ITEM' | 'QUALITY' | 'PAYMENT_REFUND' | 'OTHER';

export interface OrderSupportThread {
  issueTypes: Array<{ value: SupportIssueType; label: string }>;
  canOpen: boolean;
  ticket: null | {
    id: string;
    status: 'OPEN' | 'RESOLVED';
    issueType: SupportIssueType | null;
    createdAt: string;
    resolvedAt: string | null;
    resolutionNote: string | null;
    messages: Array<{ id: string; sender: 'CUSTOMER' | 'SUPPORT'; body: string; createdAt: string }>;
  };
}

/** "Get help with this order": one open ticket per order, replies from FreshBhoj support show up in the thread. */
export const orderSupportApi = {
  get: (orderId: string) => apiClient.get<OrderSupportThread>(`/customer/orders/${orderId}/support`),
  open: (orderId: string, issueType: SupportIssueType, message: string) =>
    apiClient.post<OrderSupportThread & { created: boolean }>(`/customer/orders/${orderId}/support`, { issueType, message }),
  reply: (orderId: string, message: string) =>
    apiClient.post<OrderSupportThread>(`/customer/orders/${orderId}/support/messages`, { message }),
};
