/**
 * Image / video URL optimisation.
 *
 * Every remote image in the app goes through `imageUrl()` so Cloudinary serves
 * the pixels the screen actually needs (rendered dp x pixel ratio, bucketed so
 * the CDN cache is hit) instead of the 1080+ px original. The stored URLs already
 * carry `f_auto,q_auto`, so the transformation is MERGED into that first
 * component instead of stacking a second one. Non-Cloudinary URLs (dicebear,
 * local file:// previews, data URIs) pass through untouched.
 */
import { PixelRatio } from 'react-native';

export type ImageFit = 'fill' | 'limit' | 'none';

export interface ImageUrlOptions {
  /** Rendered width in dp. */
  width?: number;
  /** Rendered height in dp. */
  height?: number;
  /**
   * `fill` (default when both sizes are known): crop to the box with `g_auto`.
   * `limit`: only ever downscale, keep aspect (default when one size is known).
   * `none`: only add f_auto,q_auto.
   */
  fit?: ImageFit;
  /** Override the device pixel ratio (tests). */
  dpr?: number;
}

const WIDTH_BUCKETS = [48, 64, 96, 128, 160, 200, 256, 320, 400, 480, 640, 800, 1080, 1440];
const MAX_PX = 1440;
const MAX_DPR = 3;

const CLOUDINARY_RE = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/(?:image|video)\/upload\/)(.*)$/i;
// Tokens we own: an existing component made only of these is merged into (keeps the call idempotent).
const MERGEABLE = new Set(['f', 'q', 'c', 'g', 'w', 'h', 'dpr']);
const VERSION_RE = /^v\d+$/;
// A Cloudinary transformation component is `key_value,key_value,...` (e.g. `f_auto,q_auto`).
const TRANSFORM_RE = /^[a-z]{1,3}_[^/]*$/i;

/**
 * RN's Image (Fresco) cannot draw SVG. Dev uploads (no storage configured) come back as dicebear
 * `.svg` placeholders; treat those as "no picture" so the branded fallback shows at once instead of
 * after a failed request + retry.
 */
export function isDrawableImageUrl(url: string | null | undefined): boolean {
  return Boolean(url) && !/dicebear\.com|\.svg(\?|$)/i.test(url as string);
}

export function isCloudinaryUrl(url: string | null | undefined): boolean {
  return typeof url === 'string' && CLOUDINARY_RE.test(url);
}

/** Smallest bucket >= px (capped), so 301px and 320px share one CDN derivative. */
export function bucketPx(px: number): number {
  const capped = Math.min(Math.max(Math.round(px), 1), MAX_PX);
  return WIDTH_BUCKETS.find((b) => b >= capped) ?? MAX_PX;
}

function devicePixelRatio(dpr?: number): number {
  const raw = dpr ?? (typeof PixelRatio?.get === 'function' ? PixelRatio.get() : 2);
  return Math.min(Math.max(raw || 1, 1), MAX_DPR);
}

/** Split `a,b,c` into a key -> full-token map, keeping unknown tokens verbatim. */
function parseComponent(component: string): Map<string, string> {
  const map = new Map<string, string>();
  component.split(',').forEach((token) => {
    const key = token.split('_')[0];
    if (key) map.set(key, token);
  });
  return map;
}

function buildComponent(tokens: Map<string, string>): string {
  // Geometry first, then format/quality: Cloudinary applies a component as a single step anyway.
  const order = ['c', 'g', 'w', 'h', 'dpr'];
  const out: string[] = [];
  order.forEach((k) => {
    const t = tokens.get(k);
    if (t) out.push(t);
  });
  tokens.forEach((t, k) => {
    if (!order.includes(k) && k !== 'f' && k !== 'q') out.push(t);
  });
  out.push(tokens.get('f') ?? 'f_auto');
  out.push(tokens.get('q') ?? 'q_auto');
  return out.join(',');
}

/**
 * Optimised URL for an image rendered at `width` x `height` dp.
 * Returns '' for null/undefined/empty input so callers can branch to a fallback.
 */
export function imageUrl(url: string | null | undefined, options: ImageUrlOptions = {}): string {
  if (!url || typeof url !== 'string' || !isDrawableImageUrl(url)) return '';
  const match = CLOUDINARY_RE.exec(url);
  if (!match) return url;
  const [, prefix, rest] = match;
  const segments = rest.split('/');

  // Leading transformation components (everything before the version / public id).
  let firstIdx = 0;
  const existing: string[] = [];
  while (firstIdx < segments.length - 1 && !VERSION_RE.test(segments[firstIdx]) && TRANSFORM_RE.test(segments[firstIdx])) {
    existing.push(segments[firstIdx]);
    firstIdx += 1;
  }
  const tail = segments.slice(firstIdx).join('/');

  const ratio = devicePixelRatio(options.dpr);
  const { width, height } = options;
  const fit: ImageFit = options.fit ?? (width && height ? 'fill' : width || height ? 'limit' : 'none');

  const tokens = new Map<string, string>();
  // Merge into the first existing component only if it holds nothing but format/quality tokens.
  let kept = existing;
  if (existing.length) {
    const first = parseComponent(existing[0]);
    const onlyFq = [...first.keys()].every((k) => MERGEABLE.has(k));
    if (onlyFq) {
      first.forEach((t, k) => tokens.set(k, t));
      kept = existing.slice(1);
    }
  }

  if (fit !== 'none' && (width || height)) {
    const w = width ? bucketPx(width * ratio) : undefined;
    // Keep the aspect ratio of the requested box when cropping.
    const h = height ? (width && w ? Math.round((w * height) / width) : bucketPx(height * ratio)) : undefined;
    if (!tokens.has('c')) tokens.set('c', fit === 'fill' ? 'c_fill' : 'c_limit');
    if (fit === 'fill' && !tokens.has('g')) tokens.set('g', 'g_auto');
    if (w && !tokens.has('w')) tokens.set('w', `w_${w}`);
    if (h && !tokens.has('h')) tokens.set('h', `h_${h}`);
  }

  const component = buildComponent(tokens);
  return `${prefix}${[...kept, component].join('/')}/${tail}`;
}

/**
 * JPEG poster frame for a Cloudinary video URL (first frame, `so_0`), so a reel
 * or story with no stored thumbnail still shows a real picture. Null for
 * anything that is not a Cloudinary video.
 */
export function videoPosterUrl(videoUrl: string | null | undefined, options: ImageUrlOptions = {}): string | null {
  if (!videoUrl) return null;
  const m = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.*?)(\.[a-z0-9]+)?$/i.exec(videoUrl);
  if (!m) return null;
  const [, prefix, rest] = m;
  const segments = rest.split('/');
  let i = 0;
  while (i < segments.length - 1 && !VERSION_RE.test(segments[i]) && TRANSFORM_RE.test(segments[i])) i += 1;
  const tail = segments.slice(i).join('/');
  const ratio = devicePixelRatio(options.dpr);
  const w = options.width ? bucketPx(options.width * ratio) : 720;
  const h = options.height && options.width ? Math.round((w * options.height) / options.width) : undefined;
  const geo = h ? `c_fill,g_auto,w_${w},h_${h}` : `c_limit,w_${w}`;
  return `${prefix}so_0,${geo},f_jpg,q_auto/${tail}.jpg`;
}
