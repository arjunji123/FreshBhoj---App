import { useQuery } from '@tanstack/react-query';
import { configApi, qk } from '@api';
import type { ConfigOption, ConfigPaymentMethod } from '@api/endpoints/config.api';

/** Server-owned public config (`GET /config`): pricing, filters, support, cities, FAQs. */
export function useAppConfig() {
  return useQuery({
    queryKey: qk.config,
    queryFn: configApi.get,
    staleTime: 10 * 60_000,
    retry: 1,
  });
}

/**
 * True only when the server explicitly says a real payment gateway is live.
 * While loading, failed or unknown it is false, so money-moving CTAs
 * (top-up, withdraw, premium purchase, ad boost, paid filing) stay hidden.
 */
export function usePaymentsEnabled(): boolean {
  const { data } = useAppConfig();
  return data?.pricing?.paymentsEnabled === true;
}

/** Payment methods the server marks usable. Empty until config loads (COD is then assumed by the caller). */
export function useAvailablePaymentMethods(): ConfigPaymentMethod[] {
  const { data } = useAppConfig();
  return (data?.pricing?.paymentMethods ?? []).filter((m) => m.available);
}

/** Platform commission kept from kitchens, in percent; undefined when unknown (hide the text). */
export function useCommissionPercent(): number | undefined {
  const { data } = useAppConfig();
  const value = data?.pricing?.partnerCommissionPercent;
  return typeof value === 'number' ? value : undefined;
}

/**
 * Meal sort and food-type options from the server. `undefined` means the
 * config is not available and the caller should use its built-in fallback.
 */
export function useFilterOptions(): {
  mealSortOptions?: ConfigOption[];
  foodTypes?: ConfigOption[];
  slots?: ConfigOption[];
} {
  const { data } = useAppConfig();
  const f = data?.filters;
  return {
    mealSortOptions: f?.mealSortOptions?.length ? f.mealSortOptions : undefined,
    foodTypes: f?.foodTypes?.length ? f.foodTypes : undefined,
    slots: f?.slots?.length ? f.slots : undefined,
  };
}
