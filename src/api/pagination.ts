import type { Paginated } from './types';

/** Either the keyset cursor (preferred) or the page number (older servers). */
export type PageParam = { page?: number; cursor?: string };

/**
 * Next page for an infinite query: use the server's `meta.nextCursor` when present (stable under
 * inserts, no duplicate rows), otherwise fall back to page + 1.
 */
export function nextPageParam<T>(lastPage: Paginated<T>): PageParam | undefined {
  const { meta } = lastPage;
  if (!meta.hasNextPage) return undefined;
  return meta.nextCursor ? { cursor: meta.nextCursor } : { page: meta.page + 1 };
}
