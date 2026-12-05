import { useQuery } from '@tanstack/react-query';
import { homeApi, qk } from '@api';
import type { HomeBannerPlacement } from '@api/types';

/** Promo banners for one Home slot, scoped to the customer's city. Empty on failure. */
export function useHomeBanners(placement: HomeBannerPlacement, city?: string) {
  return useQuery({
    queryKey: qk.home.banners(placement, city),
    queryFn: () => homeApi.banners(placement, city),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
