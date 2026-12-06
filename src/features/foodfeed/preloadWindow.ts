/**
 * Reel preload-window policy (pure, unit-tested).
 *
 * Given the reel the user is on, decide what each neighbouring reel gets:
 *
 *   active   the one on screen: video mounted + playing
 *   hot      the next `hotAhead` reels: video mounted but PAUSED, so the native
 *            player has already prepared and buffered the first seconds
 *   kept     the previous `keepBehind` reel: video stays mounted paused so a
 *            swipe back is instant
 *   warm     poster image prefetched for the next `posterAhead` reels (no player)
 *   released everything else: no player, no decoder, poster only
 *
 * Players alive at once = 1 + hotAhead + keepBehind (4 by default), constant no
 * matter how many reels the user scrolls through, so memory does not grow.
 */
export interface PreloadPolicy {
  hotAhead: number;
  keepBehind: number;
  posterAhead: number;
}

export const DEFAULT_PRELOAD_POLICY: PreloadPolicy = { hotAhead: 2, keepBehind: 1, posterAhead: 5 };

export type ReelTier = 'active' | 'hot' | 'kept' | 'warm' | 'released';

export function reelTier(index: number, activeIndex: number, policy: PreloadPolicy = DEFAULT_PRELOAD_POLICY): ReelTier {
  const delta = index - activeIndex;
  if (delta === 0) return 'active';
  if (delta > 0 && delta <= policy.hotAhead) return 'hot';
  if (delta < 0 && -delta <= policy.keepBehind) return 'kept';
  if (delta > 0 && delta <= policy.posterAhead) return 'warm';
  return 'released';
}

/** True when the tier owns a native video player. */
export function hasPlayer(tier: ReelTier): boolean {
  return tier === 'active' || tier === 'hot' || tier === 'kept';
}

export interface PreloadWindow {
  /** Indexes that should have a mounted (paused or playing) video player. */
  players: number[];
  /** Indexes whose poster image should be prefetched. */
  posters: number[];
  /** True when the user is close enough to the end that the next page should be requested. */
  fetchMore: boolean;
}

export function computePreloadWindow(
  activeIndex: number,
  total: number,
  policy: PreloadPolicy = DEFAULT_PRELOAD_POLICY,
  fetchMoreWhenRemaining = 5,
): PreloadWindow {
  const players: number[] = [];
  const posters: number[] = [];
  const start = Math.max(0, activeIndex - policy.keepBehind);
  const end = Math.min(total - 1, activeIndex + Math.max(policy.hotAhead, policy.posterAhead));
  for (let i = start; i <= end; i += 1) {
    const tier = reelTier(i, activeIndex, policy);
    if (hasPlayer(tier)) players.push(i);
    if (tier === 'hot' || tier === 'warm') posters.push(i);
  }
  return { players, posters, fetchMore: total > 0 && total - 1 - activeIndex <= fetchMoreWhenRemaining };
}
