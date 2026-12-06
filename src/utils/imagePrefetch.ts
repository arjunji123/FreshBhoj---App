import { Image } from 'react-native';
import { imageUrl, type ImageUrlOptions } from './imageUrl';

/**
 * Warm the native (Fresco) disk cache for images that are about to be shown.
 * Uses the SAME `imageUrl()` the renderer uses, so the prefetched bytes are the
 * exact cache entry the visible <OptimizedImage> will request.
 */
export interface PrefetchItem extends ImageUrlOptions {
  uri: string | null | undefined;
}

const requested = new Set<string>();
const MAX_TRACKED = 600;

/** URLs handed to Image.prefetch this session (exposed for tests / diagnostics). */
export function prefetchedCount(): number {
  return requested.size;
}

export function resetPrefetchState(): void {
  requested.clear();
}

export function prefetchImages(items: Array<PrefetchItem | string | null | undefined>, limit = 12): void {
  let started = 0;
  for (const item of items) {
    if (started >= limit) break;
    if (!item) continue;
    const opts: PrefetchItem = typeof item === 'string' ? { uri: item } : item;
    const url = imageUrl(opts.uri, opts);
    if (!url || !/^https?:/i.test(url) || requested.has(url)) continue;
    if (requested.size >= MAX_TRACKED) requested.clear(); // bounded memory over very long sessions
    requested.add(url);
    started += 1;
    Image.prefetch(url).catch(() => requested.delete(url)); // allow a later retry
  }
}
