#!/usr/bin/env node
// HEADs every image/video URL returned by the dev API's main read endpoints and reports non-2xx.
// Usage: node scripts/check-media-urls.mjs [apiBase=http://localhost:4050/api/v1]
const base = process.argv[2] || 'http://localhost:4050/api/v1';
const get = async (p) => {
  try { const r = await fetch(base + p); return (await r.json()).data; } catch { return null; }
};
const paths = ['/home/feed', '/home/banners', '/reels?limit=50', '/stories', '/kitchens?limit=50', '/meals?limit=50',
  '/catalog/categories', '/catalog/cuisines', '/meals/trending-nearby'];
const urls = new Map();
const walk = (v, where, key = '') => {
  if (typeof v === 'string') { if (/^https?:\/\//.test(v) && /(image|video|dicebear|\.(jpe?g|png|webp|mp4|m3u8|svg))/i.test(v)) urls.set(v, `${where}.${key}`); }
  else if (Array.isArray(v)) v.forEach((x) => walk(x, where, key));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, where, k);
};
const nulls = {};
const walkNull = (v, where) => {
  if (Array.isArray(v)) v.forEach((x) => walkNull(x, where));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
    if (/(image|thumbnail|logo|cover|avatar|icon|photo).*(url)?$/i.test(k) && (x === null || x === '')) nulls[`${where}.${k}`] = (nulls[`${where}.${k}`] || 0) + 1;
    walkNull(x, where);
  }
};
for (const p of paths) { const d = await get(p); if (d) { walk(d, p); walkNull(d, p); } else console.log('skip (no data):', p); }
console.log(`${urls.size} unique media URLs`);
let bad = 0;
const list = [...urls.entries()];
for (let i = 0; i < list.length; i += 8) {
  await Promise.all(list.slice(i, i + 8).map(async ([u, w]) => {
    try {
      let r = await fetch(u, { method: 'HEAD' });
      if (r.status === 405) r = await fetch(u, { headers: { Range: 'bytes=0-0' } });
      if (!r.ok) { bad++; console.log(r.status, w, u); }
    } catch (e) { bad++; console.log('ERR', w, u, e.message); }
  }));
}
console.log('null/empty image fields (need fallback UI):', nulls);
console.log(bad ? `${bad} broken` : 'all resolve');
process.exit(bad ? 1 : 0);
