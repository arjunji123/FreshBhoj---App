#!/usr/bin/env node
/**
 * Contract test: every GET endpoint the app calls (derived from src/api/endpoints/*.api.ts)
 * must return 200 from a running backend with the fields the TypeScript types expect.
 * Read-only: no POST/PATCH/DELETE other than the dev OTP login.
 *
 *   API_URL=http://localhost:4021/api/v1 npm run test:contract
 *   CONTRACT_PHONE=9876543210 (customer with an ACTIVE profile), CONTRACT_OTP=123456
 *
 * Shape spec: 'string' | 'number' | 'boolean' | 'array' | 'object'; suffix '?' = may be null, '~' = may be absent.
 * `[]` wrapper = response is an array (checks first element), `{items}` = Paginated<T>.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = (process.env.API_URL || 'http://localhost:4021/api/v1').replace(/\/$/, '');
const PHONE = '+91' + (process.env.CONTRACT_PHONE || '9876543210').replace(/\D/g, '').slice(-10);
const OTP = process.env.CONTRACT_OTP || '123456';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (/:4000\b|vercel\.app|freshbhoj\.(com|in)/i.test(API) && !process.env.CONTRACT_ALLOW_LIVE) {
  console.error(`Refusing to run against ${API} (looks like a live/dev-shared backend). Set CONTRACT_ALLOW_LIVE=1 to override.`);
  process.exit(2);
}

// ── shapes (mirror src/api/types.ts) ────────────────────────────────────────
const page = (item) => ({ items: 'array', meta: 'object', _item: item });
const GOAL = { key: 'string', label: 'string' };
const MEAL = { id: 'string', name: 'string', price: 'number', foodType: 'string', goalTags: 'array', isAvailable: 'boolean', isFavorite: 'boolean', rating: 'number?' /* API sends null for unrated meals; UI guards with `> 0` */, kitchen: 'object?' };
const KITCHEN = { id: 'string', slug: 'string', name: 'string', isVerified: 'boolean', rating: 'number?', city: 'string', isOpenNow: 'boolean', prepTimeMins: 'number' };
const REEL = { id: 'string', videoUrl: 'string', stats: 'object', isLiked: 'boolean', kitchen: 'object' };
const ORDER = { id: 'string', orderNumber: 'string', status: 'string', totalAmount: 'number', kitchen: 'object' };
const SHAPES = {
  '/customer/addresses': ['[]', { id: 'string', line1: 'string', city: 'string', pincode: 'string', isDefault: 'boolean' }],
  '/customer/addresses/default': ['obj?', { id: 'string', line1: 'string', isDefault: 'boolean' }],
  '/auth/me': ['obj', { id: 'string', phone: 'string', status: 'string', fullName: 'string?' }],
  '/customer/profile': ['obj', { id: 'string', phone: 'string', status: 'string', fullName: 'string?', city: 'string?' }],
  '/customer/cart': ['obj', { id: 'string', isEmpty: 'boolean', itemCount: 'number', items: 'array', coupon: 'object', coins: 'object', pricing: 'object' }],
  '/customer/cart/count': ['obj', { itemCount: 'number', lineCount: 'number' }],
  '/coupons': ['[]', { code: 'string' }, { allowEmpty: true }],
  '/catalog/categories': ['[]', { id: 'string', slug: 'string', name: 'string' }],
  '/catalog/cuisines': ['[]', { id: 'string', slug: 'string', name: 'string', mealCount: 'number' }],
  '/catalog/goal-tags': ['[]', { key: 'string', label: 'string' }],
  '/catalog/areas': ['[]', { id: 'string', city: 'string', locality: 'string', pincode: 'string' }, { allowEmpty: true }],
  '/catalog/serviceability': ['obj', {}, { skip: 'needs lat/lng/pincode params' }],
  '/home/feed': ['obj', { greeting: 'string', currentSlot: 'string', goalTags: 'array', categories: 'array', trendingReels: 'array', activeOrders: 'array' }],
  '/home/banners': ['[]', { id: 'string', title: 'string', placement: 'string' }, { allowEmpty: true }],
  '/home/search-suggestions': ['obj', { trendingSearches: 'array', popularKitchens: 'array', goalTags: 'array' }],
  '/config': ['obj', {}],
  '/config/support': ['obj', {}],
  '/config/pricing': ['obj', { deliveryFeeRs: 'number~', paymentsEnabled: 'boolean~' }],
  '/config/filters': ['obj', {}],
  '/config/cities': ['[]', { city: 'string', state: 'string', areas: 'array' }],
  '/config/faqs': ['[]', { id: 'string', category: 'string', question: 'string', answer: 'string' }, { allowEmpty: true }],
  '/legal/:key': ['obj', { key: 'string', title: 'string', updatedAt: 'string', sections: 'array' }],
  '/kitchens': ['page', KITCHEN],
  '/kitchens/following': ['page', KITCHEN, { allowEmpty: true }],
  '/kitchens/:id': ['obj', { ...KITCHEN, address: 'object', counts: 'object', isFollowing: 'boolean' }],
  '/kitchens/:id/media': ['[]', { id: 'string' }, { allowEmpty: true }],
  '/kitchens/:id/menu': ['page', MEAL],
  '/kitchens/:id/reviews': ['page', { id: 'string', rating: 'number' }, { allowEmpty: true }],
  '/kitchens/:id/reviews/summary': ['obj', {}],
  '/kitchens/:id/subscription-plans': ['[]', { id: 'string' }, { allowEmpty: true }],
  '/customer/orders': ['page', ORDER, { allowEmpty: true }],
  '/customer/orders/active': ['[]', ORDER, { allowEmpty: true }],
  '/customer/orders/fit-streak': ['obj', { current: 'number', best: 'number', todayDone: 'boolean', week: 'array' }],
  '/customer/orders/:id': ['obj', { ...ORDER, paymentStatus: 'string', paymentMethod: 'string' }],
  '/customer/orders/:id/support': ['obj', { issueTypes: 'array', canOpen: 'boolean' }],
  '/customer/orders/schedule-slots': ['obj', { kitchenId: 'string', minLeadMins: 'number', maxDaysAhead: 'number', stepMins: 'number', days: 'array' }, { query: () => `?kitchenId=${ids['/kitchens/:id']}` }],
  '/config/app-status': ['obj', { maintenance: 'object', platforms: 'object', serverTime: 'string' }],
  '/customer/orders/:id/tracking': ['obj', { id: 'string', status: 'string' }],
  '/customer/orders/:id/messages': ['[]', { id: 'string' }, { allowEmpty: true }],
  '/customer/reviews/pending': ['[]', {}, { allowEmpty: true }],
  '/customer/notifications': ['page', { id: 'string' }, { allowEmpty: true, extra: { unreadCount: 'number' } }],
  '/customer/notifications/unread-count': ['obj', { unreadCount: 'number' }],
  '/meals/fit': ['obj', { proteinChampions: 'array', lightAndLean: 'array', kitchens: 'array' }],
  '/meals': ['page', MEAL],
  '/meals/trending-nearby': ['page', MEAL, { allowEmpty: true, query: '?lat=26.9124&lng=75.7873' }],
  '/meals/favorites': ['page', MEAL, { allowEmpty: true }],
  '/meals/:id': ['obj', { id: 'string', name: 'string', price: 'number', foodType: 'string', kitchen: 'object' }],
  '/meals/:id/similar': ['[]', MEAL, { allowEmpty: true }],
  '/meals/:id/reviews': ['page', { id: 'string', rating: 'number' }, { allowEmpty: true }],
  '/customer/wallet': ['obj', { balanceRs: 'number', totalCreditsRs: 'number', thisMonthSpentRs: 'number' }],
  '/customer/wallet/transactions': ['page', { id: 'string' }, { allowEmpty: true }],
  '/customer/wallet/withdrawals': ['page', { id: 'string' }, { allowEmpty: true }],
  '/customer/payment-methods': ['[]', { id: 'string', last4: 'string', brand: 'string' }, { allowEmpty: true }],
  '/customer/payment-methods/upi': ['[]', { id: 'string' }, { allowEmpty: true }],
  '/reels': ['page', REEL],
  '/reels/saved': ['page', REEL, { allowEmpty: true }],
  '/reels/:id': ['obj', REEL],
  '/referral/me': ['obj', { code: 'string', coinsBalance: 'number', invitesCount: 'number', hasRedeemed: 'boolean', referrerBonusCoins: 'number', refereeBonusCoins: 'number' }],
  '/referral/history': ['page', { }, { allowEmpty: true, extra: { totals: 'object' } }],
  '/stories': ['[]', { kitchen: 'object', items: 'array', hasUnseen: 'boolean' }, { allowEmpty: true }],
  '/stories/kitchens/:id': ['obj', { kitchen: 'object', items: 'array' }],
  '/support/notification-preferences': ['obj', { orderUpdates: 'boolean', promotions: 'boolean', newKitchens: 'boolean', reelActivity: 'boolean', whatsappUpdates: 'boolean', subscriptionReminders: 'boolean', dailyAiRecommendations: 'boolean' }],
  '/support/profile-stats': ['obj', { orderCount: 'number', favoriteCount: 'number', followingCount: 'number', addressCount: 'number' }],
  '/customer/subscriptions': ['[]', { id: 'string', planName: 'string', status: 'string', kitchen: 'object' }, { allowEmpty: true }],
  '/customer/subscriptions/:id': ['obj', { id: 'string', status: 'string' }],
};

// ── derive GET list from the app's endpoint files ───────────────────────────
function deriveGets() {
  const dir = path.join(ROOT, 'src/api/endpoints');
  const out = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.api.ts'))) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of t.matchAll(/apiClient\.get<[\s\S]*?>\(\s*([`'])([^`']+)\1/g)) {
      out.add(m[2].replace(/\$\{[^}]*\}/g, ':id').replace(/^\/legal\/:id$/, '/legal/:key'));
    }
  }
  return [...out].sort();
}

// ── http ────────────────────────────────────────────────────────────────────
let token = null;
async function call(method, p, body, auth = true) {
  const res = await fetch(API + p, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, json };
}

function typeOk(spec, v) {
  const optional = spec.endsWith('~');
  const nullable = spec.endsWith('?');
  const base = spec.replace(/[?~]$/, '');
  if (v === undefined) return optional;
  if (v === null) return nullable || optional;
  if (base === 'array') return Array.isArray(v);
  if (base === 'object') return typeof v === 'object' && !Array.isArray(v);
  return typeof v === base;
}
function checkFields(obj, fields, where) {
  const errs = [];
  if (obj === null || typeof obj !== 'object') return [`${where}: expected object, got ${obj === null ? 'null' : typeof obj}`];
  for (const [k, spec] of Object.entries(fields)) {
    if (!typeOk(spec, obj[k])) errs.push(`${where}.${k}: expected ${spec}, got ${obj[k] === undefined ? 'MISSING' : Array.isArray(obj[k]) ? 'array' : obj[k] === null ? 'null' : typeof obj[k]}`);
  }
  return errs;
}

function validate(kind, fields, opts, data) {
  const errs = [];
  if (kind === 'obj?') return data === null ? errs : checkFields(data, fields, 'data');
  if (kind === 'obj') return checkFields(data, fields, 'data');
  const list = kind === 'page' ? data?.items : data;
  if (kind === 'page') {
    errs.push(...checkFields(data, { items: 'array', meta: 'object', ...(opts.extra || {}) }, 'data'));
  } else if (!Array.isArray(data)) return ['data: expected array'];
  if (Array.isArray(list)) {
    if (list.length === 0) { if (!opts.allowEmpty) errs.push('empty list (seed data missing?)'); }
    else errs.push(...checkFields(list[0], fields, 'data[0]'));
  }
  return errs;
}

// ── main ────────────────────────────────────────────────────────────────────
const results = [];
const record = (name, status, detail = '') => { results.push({ name, status, detail }); console.log(`${status.padEnd(5)} ${name}${detail ? '  -- ' + detail : ''}`); };

console.log(`Contract test against ${API} as ${PHONE}\n`);
const otp = await call('POST', '/auth/otp/send', { phone: PHONE }, false).catch((e) => ({ status: 0, json: { message: e.message } }));
if (otp.status !== 200 && otp.status !== 201) { console.error('Cannot send OTP:', otp.status, otp.json?.message); process.exit(2); }
const login = await call('POST', '/auth/otp/verify', { phone: PHONE, otp: OTP }, false);
token = login.json?.data?.tokens?.accessToken;
if (!token) { console.error('Login failed:', login.status, login.json?.message); process.exit(2); }
record('POST /auth/otp/verify (login)', 'PASS');

// discover ids for parameterised GETs
const first = async (p) => { const r = await call('GET', p); const d = r.json?.data; return Array.isArray(d) ? d[0] : d?.items?.[0]; };
const ids = {
  '/kitchens/:id': (await first('/kitchens'))?.id,
  '/meals/:id': (await first('/meals'))?.id,
  '/reels/:id': (await first('/reels'))?.id,
  '/stories/kitchens/:id': (await first('/stories'))?.kitchen?.id,
  '/customer/orders/:id': (await first('/customer/orders'))?.id,
  '/customer/subscriptions/:id': (await first('/customer/subscriptions'))?.id,
};
const idFor = (p) => {
  if (p.startsWith('/kitchens/')) return ids['/kitchens/:id'];
  if (p.startsWith('/meals/')) return ids['/meals/:id'];
  if (p.startsWith('/reels/')) return ids['/reels/:id'];
  if (p.startsWith('/customer/orders/')) return ids['/customer/orders/:id'];
  if (p.startsWith('/customer/subscriptions/')) return ids['/customer/subscriptions/:id'];
  if (p.startsWith('/stories/kitchens/')) return ids['/stories/kitchens/:id'];
  if (p.startsWith('/legal/')) return 'privacy';
  return undefined;
};

const gets = deriveGets();
console.log(`\nDerived ${gets.length} GET endpoints from src/api/endpoints\n`);
for (const tmpl of gets) {
  const spec = SHAPES[tmpl];
  if (!spec) { record(`GET ${tmpl}`, 'FAIL', 'no shape defined in scripts/contract-test.mjs SHAPES (new endpoint? add one)'); continue; }
  const [kind, fields, opts = {}] = spec;
  if (opts.skip) { record(`GET ${tmpl}`, 'SKIP', opts.skip); continue; }
  let url = tmpl;
  if (tmpl.includes(':')) {
    const id = idFor(tmpl);
    if (!id) { record(`GET ${tmpl}`, 'SKIP', 'no seed record available to resolve :id'); continue; }
    url = tmpl.replace(':key', id).replace(':id', id);
  }
  const r = await call('GET', url + (typeof opts.query === 'function' ? opts.query() : opts.query || ''));
  if (r.status !== 200) { record(`GET ${tmpl}`, 'FAIL', `HTTP ${r.status} ${r.json?.message ?? ''}`); continue; }
  if (r.json && 'success' in r.json && r.json.success === false) { record(`GET ${tmpl}`, 'FAIL', 'success=false'); continue; }
  const errs = validate(kind, fields, opts, r.json?.data);
  record(`GET ${tmpl}`, errs.length ? 'FAIL' : 'PASS', errs.slice(0, 5).join('; '));
}

const count = (s) => results.filter((r) => r.status === s).length;
console.log(`\n${count('PASS')} passed, ${count('FAIL')} failed, ${count('SKIP')} skipped`);
process.exit(count('FAIL') ? 1 : 0);
