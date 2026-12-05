import { apiClient } from '../client';
import type { ReferralHistory, ReferralSummary, RedeemReferralResult } from '../types';

export const referralApi = {
  me: () => apiClient.get<ReferralSummary>('/referral/me'),

  history: (params: { page?: number; limit?: number } = {}) =>
    apiClient.get<ReferralHistory>('/referral/history', { query: params as Record<string, unknown> }),

  redeem: (code: string) => apiClient.post<RedeemReferralResult>('/referral/redeem', { code }),
};
