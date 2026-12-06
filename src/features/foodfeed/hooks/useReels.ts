import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk, reelsApi } from '@api';
import type { ReelFeedType } from '@api/endpoints/reels.api';
import type { Paginated, Reel } from '@api/types';
import { nextPageParam, type PageParam } from '@api/pagination';
import { useAuthStore } from '@features/authentication/store/authStore';
import { useAuthGatedMutate } from '@features/authentication/hooks/useRequireAuth';

export function useReelFeed(feed: ReelFeedType = 'for_you', kitchenId?: string, cuisineId?: string, q?: string) {
  return useInfiniteQuery({
    queryKey: qk.reels.feed(feed, kitchenId, cuisineId, q),
    initialPageParam: { page: 1 } as PageParam,
    queryFn: ({ pageParam }) =>
      reelsApi.feed({ feed, kitchenId, cuisineId, q: q || undefined, ...(pageParam as PageParam), limit: 6 }),
    getNextPageParam: nextPageParam<Reel>,
    staleTime: 60_000,
  });
}

export function useSavedReels() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({ queryKey: qk.reels.saved, queryFn: () => reelsApi.saved(), enabled: Boolean(isAuthenticated) });
}

/**
 * Likes update every cached page in place. A reel can appear in the For You
 * feed, a kitchen's feed and the saved list at once — patching the caches keeps
 * the heart consistent without refetching three lists.
 */
export function useToggleReelLike() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (reelId: string) => reelsApi.toggleLike(reelId),
    onMutate: async (reelId) => {
      await queryClient.cancelQueries({ queryKey: qk.reels.all });
      patchReelCaches(queryClient, reelId, (reel) => ({
        ...reel,
        isLiked: !reel.isLiked,
        stats: {
          ...reel.stats,
          likes: Math.max(0, reel.stats.likes + (reel.isLiked ? -1 : 1)),
        },
      }));
    },
    onError: (_error, reelId) => {
      // Revert by flipping back; the next refetch reconciles exact counts.
      patchReelCaches(queryClient, reelId, (reel) => ({
        ...reel,
        isLiked: !reel.isLiked,
        stats: {
          ...reel.stats,
          likes: Math.max(0, reel.stats.likes + (reel.isLiked ? -1 : 1)),
        },
      }));
    },
  });

  // A guest sees the login sheet instead of an optimistic flip that would just 401.
  const mutate = useAuthGatedMutate(mutation);
  return { ...mutation, mutate };
}

export function useToggleReelSave() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (reelId: string) => reelsApi.toggleSave(reelId),
    onMutate: async (reelId) => {
      await queryClient.cancelQueries({ queryKey: qk.reels.all });
      patchReelCaches(queryClient, reelId, (reel) => ({ ...reel, isSaved: !reel.isSaved }));
    },
    onError: (_error, reelId) => {
      patchReelCaches(queryClient, reelId, (reel) => ({ ...reel, isSaved: !reel.isSaved }));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: qk.reels.saved }),
  });

  const mutate = useAuthGatedMutate(mutation);
  return { ...mutation, mutate };
}

/** Fire-and-forget: a dropped view ping is not worth surfacing to the user. */
export function recordReelView(reelId: string): void {
  reelsApi.recordView(reelId).catch(() => undefined);
}

export function recordReelShare(reelId: string): void {
  reelsApi.recordShare(reelId).catch(() => undefined);
}

function patchReelCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  reelId: string,
  updater: (reel: Reel) => Reel,
) {
  queryClient.setQueriesData({ queryKey: qk.reels.all }, (old: any) => {
    if (!old) return old;

    // Infinite queries store `pages`; the saved list is a plain Paginated.
    if (old.pages) {
      return {
        ...old,
        pages: old.pages.map((page: Paginated<Reel>) => ({
          ...page,
          items: page.items.map((reel) => (reel.id === reelId ? updater(reel) : reel)),
        })),
      };
    }

    if (old.items) {
      return {
        ...old,
        items: old.items.map((reel: Reel) => (reel.id === reelId ? updater(reel) : reel)),
      };
    }

    if (old.id === reelId) return updater(old);
    return old;
  });
}
