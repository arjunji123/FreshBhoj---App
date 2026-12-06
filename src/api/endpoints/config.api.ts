import { apiClient } from '../client';
import type { FaqItem, SupportContact } from '../types';

/** `value`/`label` pair used by every option list the server owns. */
export interface ConfigOption {
  value: string;
  label: string;
}

export interface ConfigPaymentMethod {
  value: 'COD' | 'UPI' | 'CARD' | 'WALLET' | string;
  label: string;
  available: boolean;
}

export interface PricingConfig {
  currency?: string;
  deliveryFeeRs?: number;
  freeDeliveryAboveRs?: number;
  taxRatePercent?: number;
  minOrderValueRs?: number;
  coins?: { minOrderValueRs: number; maxRedeemablePerOrder: number; coinValueRs: number };
  /** Platform commission kept from kitchen partners, in percent. */
  partnerCommissionPercent?: number;
  /** False while the backend has no live payment gateway (COD-only). */
  paymentsEnabled?: boolean;
  paymentMethods?: ConfigPaymentMethod[];
  tip?: { maxRs: number; chips: number[] };
  scheduling?: { maxDaysAhead: number; bufferMins: number };
}

export interface FiltersConfig {
  goalTags?: Array<{ key?: string; value?: string; label: string }>;
  foodTypes?: ConfigOption[];
  slots?: ConfigOption[];
  mealSortOptions?: ConfigOption[];
  kitchenSortOptions?: ConfigOption[];
}

export interface ConfigCity {
  city: string;
  state: string;
  areas: Array<{ locality: string; pincode: string }>;
}

export type SupportConfig = SupportContact;

/**
 * Everything is optional: each block fails independently on the server and
 * the whole call can fail, in which case the matching UI hides or falls back
 * to the minimum the API itself guarantees.
 */
export interface AppConfig {
  support?: SupportConfig;
  pricing?: PricingConfig;
  filters?: FiltersConfig;
  cities?: ConfigCity[];
  faqs?: FaqItem[];
  [key: string]: unknown;
}

export const configApi = {
  get: () => apiClient.get<AppConfig>('/config', { skipAuth: true }),
  support: () => apiClient.get<SupportConfig>('/config/support', { skipAuth: true }),
  pricing: () => apiClient.get<PricingConfig>('/config/pricing', { skipAuth: true }),
  filters: () => apiClient.get<FiltersConfig>('/config/filters', { skipAuth: true }),
  cities: () => apiClient.get<ConfigCity[]>('/config/cities', { skipAuth: true }),
  faqs: (category?: string) =>
    apiClient.get<FaqItem[]>('/config/faqs', { skipAuth: true, query: { category } }),
};
