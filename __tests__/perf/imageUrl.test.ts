import { bucketPx, imageUrl, isCloudinaryUrl, videoPosterUrl } from '../../src/utils/imageUrl';

const BASE = 'https://res.cloudinary.com/demo/image/upload';
const STORED = `${BASE}/f_auto,q_auto/v1796541503/freshbhoj/demo/thali/rajma_chawal.jpg`;

describe('imageUrl', () => {
  it('returns empty string for null / undefined / empty', () => {
    expect(imageUrl(null)).toBe('');
    expect(imageUrl(undefined)).toBe('');
    expect(imageUrl('')).toBe('');
  });

  it('treats SVG / dicebear placeholders as no picture (Fresco cannot draw SVG)', () => {
    expect(imageUrl('https://api.dicebear.com/7.x/initials/svg?seed=x')).toBe('');
    expect(imageUrl('https://x.com/a.svg')).toBe('');
  });

  it('passes non-Cloudinary and local URIs through untouched', () => {
    const d = 'https://example.com/photo.jpg';
    expect(imageUrl(d, { width: 100, height: 100 })).toBe(d);
    expect(imageUrl('file:///data/user/0/x.jpg', { width: 50 })).toBe('file:///data/user/0/x.jpg');
    expect(isCloudinaryUrl(d)).toBe(false);
    expect(isCloudinaryUrl(STORED)).toBe(true);
  });

  it('merges into the stored f_auto,q_auto component instead of stacking a second one', () => {
    const out = imageUrl(STORED, { width: 100, height: 100, dpr: 2 });
    expect(out).toBe(`${BASE}/c_fill,g_auto,w_200,h_200,f_auto,q_auto/v1796541503/freshbhoj/demo/thali/rajma_chawal.jpg`);
    expect((out.match(/f_auto/g) ?? []).length).toBe(1);
    expect((out.match(/q_auto/g) ?? []).length).toBe(1);
  });

  it('adds f_auto,q_auto when the stored URL has no transformation', () => {
    const out = imageUrl(`${BASE}/v12/a/b.jpg`, { width: 100, dpr: 1 });
    expect(out).toBe(`${BASE}/c_limit,w_128,f_auto,q_auto/v12/a/b.jpg`);
  });

  it('is idempotent', () => {
    const once = imageUrl(STORED, { width: 120, height: 90, dpr: 2 });
    expect(imageUrl(once, { width: 120, height: 90, dpr: 2 })).toBe(once);
  });

  it('keeps the aspect ratio of the requested box and buckets widths', () => {
    const out = imageUrl(STORED, { width: 360, height: 225, dpr: 2 }); // 720 -> bucket 800
    expect(out).toContain('w_800');
    expect(out).toContain('h_500');
    expect(bucketPx(301)).toBe(320);
    expect(bucketPx(320)).toBe(320);
    expect(bucketPx(5000)).toBe(1440);
  });

  it('caps the pixel ratio at 3 and the width at 1440', () => {
    expect(imageUrl(STORED, { width: 1000, dpr: 5 })).toContain('w_1440');
    expect(imageUrl(STORED, { width: 100, dpr: 5 })).toContain('w_320'); // 100*3 -> 320
  });

  it('fit=none only normalises format/quality', () => {
    expect(imageUrl(STORED, { width: 100, height: 100, fit: 'none' })).toBe(STORED);
  });

  it('appends after an existing non-f/q component rather than clobbering it', () => {
    const url = `${BASE}/e_blur:200/v1/a.jpg`;
    const out = imageUrl(url, { width: 100, dpr: 1 });
    expect(out.startsWith(`${BASE}/e_blur:200/`)).toBe(true);
    expect(out).toContain('w_128');
  });
});

describe('videoPosterUrl', () => {
  const V = 'https://res.cloudinary.com/demo/video/upload/q_auto/v1796541619/freshbhoj/demo/southstreet/reel1.mp4';
  it('derives a jpg first-frame poster from a Cloudinary video', () => {
    const out = videoPosterUrl(V, { width: 166, height: 295, dpr: 2 });
    expect(out).toMatch(/\/video\/upload\/so_0,c_fill,g_auto,w_400,h_\d+,f_jpg,q_auto\/v1796541619\/.*reel1\.jpg$/);
  });
  it('returns null for non-Cloudinary / empty', () => {
    expect(videoPosterUrl('https://example.com/a.mp4')).toBeNull();
    expect(videoPosterUrl(null)).toBeNull();
  });
});

describe('reelPosterUri fallback chain', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { reelPosterUri } = require('../../src/features/foodfeed/reelPoster');
  const base = { thumbnailUrl: null, videoUrl: 'https://api.dicebear.com/x.svg', meal: { image: 'https://res.cloudinary.com/d/image/upload/v1/a.jpg' }, kitchen: { logoUrl: 'https://x.com/l.png' } };
  it('uses the stored thumbnail first', () => {
    expect(reelPosterUri({ ...base, thumbnailUrl: 'https://x.com/t.jpg' }, 100, 100)).toBe('https://x.com/t.jpg');
  });
  it('skips SVG placeholders and non-Cloudinary video, landing on the dish photo', () => {
    expect(reelPosterUri({ ...base, thumbnailUrl: 'https://api.dicebear.com/x.svg' }, 100, 100)).toBe(base.meal.image);
  });
  it('falls to the kitchen logo, then null', () => {
    expect(reelPosterUri({ ...base, meal: null }, 100, 100)).toBe('https://x.com/l.png');
    expect(reelPosterUri({ ...base, meal: null, kitchen: { logoUrl: null } }, 100, 100)).toBeNull();
  });
});
