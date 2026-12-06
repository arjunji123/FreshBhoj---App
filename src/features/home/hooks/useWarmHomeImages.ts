import { useEffect } from 'react';
import type { Cuisine, HomeFeed, KitchenStoryGroup } from '@api/types';
import { prefetchImages, type PrefetchItem } from '@utils/imagePrefetch';
import { reelPosterUri } from '@features/foodfeed/reelPoster';
import { SCREEN_WIDTH } from '@utils/screen';

// Must match the sizes the rails render at (see ReelsRail / CuisineCarousel / CategoryGrid / KitchenStoriesRail),
// otherwise the prefetched Cloudinary derivative is not the one the screen asks for.
const REEL = { width: 166, height: 295 };
const CUISINE = { width: 112, height: 140 };
const CATEGORY = { width: 96, height: 96 };
const AVATAR = { width: 68, height: 68 };

/**
 * Startup warm-up: as soon as the Home data lands, pull the pictures the first
 * screens need into the native image cache, in priority order (what is on the
 * first screen first), so the rails never pop in picture by picture.
 */
export function useWarmHomeImages(
  home: HomeFeed | undefined,
  stories: KitchenStoryGroup[],
  cuisines: Cuisine[] | undefined,
): void {
  useEffect(() => {
    const items: PrefetchItem[] = [];
    stories.slice(0, 8).forEach((g) => items.push({ uri: g.kitchen.logoThumbUrl || g.kitchen.logoUrl || g.coverImage, ...AVATAR }));
    home?.categories?.forEach((c) => items.push({ uri: c.iconUrl, ...CATEGORY }));
    home?.banners?.slice(0, 3).forEach((b) => items.push({ uri: b.imageUrl, width: SCREEN_WIDTH - 40, height: 124 }));
    home?.trendingReels?.slice(0, 5).forEach((r) =>
      items.push({ uri: reelPosterUri(r, REEL.width, REEL.height), ...REEL }),
    );
    cuisines?.slice(0, 8).forEach((c) => items.push({ uri: c.imageUrl, ...CUISINE }));
    prefetchImages(items, 40);
  }, [home, stories, cuisines]);
}
