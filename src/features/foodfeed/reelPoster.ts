import type { Reel } from '@api/types';
import { isDrawableImageUrl, videoPosterUrl } from '@utils/imageUrl';

/**
 * The picture shown for a reel before (and under) its video, best first:
 * stored thumbnail -> first frame of the Cloudinary video -> the dish photo -> the kitchen logo.
 * Reels uploaded while Cloudinary is off (dev) have no thumbnail and a non-Cloudinary video URL;
 * falling through to the dish photo keeps their tile from ever being an empty box.
 */
export function reelPosterUri(reel: Pick<Reel, 'thumbnailUrl' | 'posterUrl' | 'videoUrl' | 'meal' | 'kitchen'>, width: number, height: number): string | null {
  const candidates = [
    reel.posterUrl,
    reel.thumbnailUrl,
    videoPosterUrl(reel.videoUrl, { width, height }),
    reel.meal?.image,
    reel.kitchen?.logoUrl,
  ];
  return candidates.find((uri) => isDrawableImageUrl(uri)) ?? null;
}
