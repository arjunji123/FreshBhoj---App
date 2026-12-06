import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderSupportApi, qk } from '@api';
import type { SupportIssueType } from '@api/endpoints/orderSupport.api';

/** Replies from FreshBhoj support arrive while the screen is open, so an open ticket is re-read every 30 s. */
const SUPPORT_POLL_MS = 30_000;

export function useOrderSupport(orderId: string) {
  return useQuery({
    queryKey: qk.orders.support(orderId),
    queryFn: () => orderSupportApi.get(orderId),
    enabled: Boolean(orderId),
    refetchInterval: (q) => (q.state.data?.ticket?.status === 'OPEN' ? SUPPORT_POLL_MS : false),
  });
}

export function useSendOrderSupport(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ issueType, message, hasTicket }: { issueType?: SupportIssueType; message: string; hasTicket: boolean }) =>
      hasTicket || !issueType ? orderSupportApi.reply(orderId, message) : orderSupportApi.open(orderId, issueType, message),
    onSuccess: (thread) => queryClient.setQueryData(qk.orders.support(orderId), thread),
  });
}
