import { apiClient } from '../client';
import type { HomeBanner, HomeBannerPlacement, HomeFeed, SearchSuggestions } from '../types';

export const homeApi = {
  /** One call for everything above the Home meal feed. */
  feed: () => apiClient.get<HomeFeed>('/home/feed'),

  /** Server-driven promo banners. Public; hidden on the client when empty or failed. */
  banners: (placement: HomeBannerPlacement, city?: string) =>
    apiClient.get<HomeBanner[]>('/home/banners', {
      query: { placement, city: city || undefined },
    }),

  searchSuggestions: () => apiClient.get<SearchSuggestions>('/home/search-suggestions'),
};
