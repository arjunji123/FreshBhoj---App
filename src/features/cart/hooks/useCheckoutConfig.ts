import { useQuery } from '@tanstack/react-query';
import { configApi, ordersApi, qk } from '@api';
import { DEFAULT_TIP_CHIPS, DEFAULT_TIP_MAX } from '../tip';

/** Tip chips / bounds from the owner-editable config, with safe defaults while it loads or if it fails. */
export function useTipConfig() {
  const { data } = useQuery({ queryKey: qk.pricingConfig, queryFn: configApi.pricing, staleTime: 5 * 60_000 });
  return { max: data?.tip?.maxRs ?? DEFAULT_TIP_MAX, chips: data?.tip?.chips?.length ? data.tip.chips : DEFAULT_TIP_CHIPS };
}

/** Delivery-later grid for one kitchen (hours, holidays, prep-time lead and max days ahead enforced server-side). */
export function useScheduleSlots(kitchenId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: qk.scheduleSlots(kitchenId ?? ''),
    queryFn: () => ordersApi.scheduleSlots(kitchenId as string),
    enabled: Boolean(kitchenId) && enabled,
    staleTime: 60_000,
  });
}
