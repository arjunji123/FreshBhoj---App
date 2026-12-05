import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk, referralApi } from '@api';
import type { ReferralHistory } from '@api/types';
import { useAuthStore } from '@features/authentication/store/authStore';

export function useReferralSummary() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery({
    queryKey: qk.referral.me,
    queryFn: referralApi.me,
    enabled: Boolean(isAuthenticated),
  });
}

/** Friends who joined with your code, newest first, plus lifetime totals. */
export function useReferralHistory() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useInfiniteQuery({
    queryKey: qk.referral.history,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => referralApi.history({ page: pageParam as number, limit: 20 }),
    getNextPageParam: (last: ReferralHistory) =>
      last.meta.hasNextPage ? last.meta.page + 1 : undefined,
    enabled: Boolean(isAuthenticated),
  });
}

export function useRedeemReferral() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (code: string) => referralApi.redeem(code),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.referral.me, data);
      queryClient.invalidateQueries({ queryKey: qk.referral.history });
    },
  });
}
