import {
  computePreloadWindow,
  DEFAULT_PRELOAD_POLICY,
  hasPlayer,
  reelTier,
} from '../../src/features/foodfeed/preloadWindow';

describe('reel preload window', () => {
  it('classifies neighbours: active, 2 hot ahead, 1 kept behind, 5 posters ahead, rest released', () => {
    const tiers = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map((d) => reelTier(10 + d, 10));
    expect(tiers).toEqual(['released', 'released', 'kept', 'active', 'hot', 'hot', 'warm', 'warm', 'warm', 'released', 'released']);
  });

  it('never owns more than active + hotAhead + keepBehind players, wherever the user is', () => {
    const max = 1 + DEFAULT_PRELOAD_POLICY.hotAhead + DEFAULT_PRELOAD_POLICY.keepBehind;
    for (let active = 0; active < 100; active += 1) {
      const w = computePreloadWindow(active, 100);
      expect(w.players.length).toBeLessThanOrEqual(max);
      expect(w.players).toContain(active);
    }
  });

  it('prefetches posters for the next 5 reels (hot + warm) and clamps at the end of the list', () => {
    expect(computePreloadWindow(0, 100).posters).toEqual([1, 2, 3, 4, 5]);
    expect(computePreloadWindow(98, 100).posters).toEqual([99]);
    expect(computePreloadWindow(0, 1)).toEqual({ players: [0], posters: [], fetchMore: true });
  });

  it('asks for the next page when 5 or fewer reels remain', () => {
    expect(computePreloadWindow(0, 20).fetchMore).toBe(false);
    expect(computePreloadWindow(14, 20).fetchMore).toBe(true);
    expect(computePreloadWindow(0, 0).fetchMore).toBe(false);
  });

  it('only active / hot / kept tiers own a player', () => {
    expect(['active', 'hot', 'kept', 'warm', 'released'].map((t) => hasPlayer(t as any))).toEqual([true, true, true, false, false]);
  });
});

import { nextPageParam } from '../../src/api/pagination';
describe('nextPageParam', () => {
  const meta = { page: 1, limit: 6, total: 20, totalPages: 4 };
  it('prefers the keyset cursor, falls back to page + 1, stops at the end', () => {
    expect(nextPageParam({ items: [], meta: { ...meta, hasNextPage: true, nextCursor: 'abc' } })).toEqual({ cursor: 'abc' });
    expect(nextPageParam({ items: [], meta: { ...meta, hasNextPage: true } })).toEqual({ page: 2 });
    expect(nextPageParam({ items: [], meta: { ...meta, hasNextPage: false, nextCursor: null } })).toBeUndefined();
  });
});
