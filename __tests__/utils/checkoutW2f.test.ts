import { parseTip, DEFAULT_TIP_MAX } from '../../src/features/cart/tip';
import { isTerminalStatus, nextPollDelay, trackingSignature, POLL_MAX_MS } from '../../src/features/orders/trackingPolling';
import { HELP_MAX_LENGTH, validateHelp } from '../../src/features/orders/helpValidation';
import { cleanGstin, gstinError } from '../../src/features/kitchenPartner/utils/gstin';
import { couponBody, DEFAULT_LIMITS, validateCoupon, type CouponFormState } from '../../src/features/kitchenPartner/utils/couponForm';
import { WHATS_NEW } from '../../src/features/profile/data/whatsNew';

describe('tip', () => {
  it('accepts whole rupees within the max and treats empty as no tip', () => {
    expect(parseTip('', 200)).toEqual({ amount: 0, error: null });
    expect(parseTip(' 35 ', 200)).toEqual({ amount: 35, error: null });
    expect(parseTip('200', 200).amount).toBe(200);
  });
  it('rejects over-max, decimals and junk with amount 0 so nothing invalid is sent', () => {
    expect(parseTip('201', 200)).toMatchObject({ amount: 0 });
    expect(parseTip('201', 200).error).toMatch(/at most ₹200/);
    expect(parseTip('9.5', 200).error).toBeTruthy();
    expect(parseTip('-5', 200).error).toBeTruthy();
    expect(parseTip('12345', 200).error).toBeTruthy();
    expect(DEFAULT_TIP_MAX).toBe(200);
  });
});

describe('tracking polling', () => {
  it('starts at 10 s, backs off x1.5 per unchanged poll and caps at 60 s', () => {
    expect(nextPollDelay(0)).toBe(10_000);
    expect(nextPollDelay(1)).toBe(15_000);
    expect(nextPollDelay(2)).toBe(22_500);
    expect(nextPollDelay(50)).toBe(POLL_MAX_MS);
  });
  it('doubles for every consecutive failure, still capped', () => {
    expect(nextPollDelay(0, 1)).toBe(20_000);
    expect(nextPollDelay(0, 2)).toBe(40_000);
    expect(nextPollDelay(0, 5)).toBe(POLL_MAX_MS);
  });
  it('stops at terminal statuses only', () => {
    expect(isTerminalStatus('DELIVERED')).toBe(true);
    expect(isTerminalStatus('CANCELLED')).toBe(true);
    expect(isTerminalStatus('SCHEDULED')).toBe(false);
    expect(isTerminalStatus(undefined)).toBe(false);
  });
  it('signature changes when a step completes or a partner is assigned', () => {
    const base = { status: 'PLACED' as const, tracking: { steps: [{ isDone: true }, { isDone: false }] }, deliveryPartner: null };
    const next = { ...base, tracking: { steps: [{ isDone: true }, { isDone: true }] } };
    expect(trackingSignature(base)).not.toBe(trackingSignature(next));
    expect(trackingSignature(base)).toBe(trackingSignature({ ...base }));
    expect(trackingSignature({ ...base, deliveryPartner: { id: 'p1' } })).not.toBe(trackingSignature(base));
  });
});

describe('order help form', () => {
  it('needs an issue for a new ticket but not for a reply', () => {
    expect(validateHelp(false, null, 'Food was cold')).toMatch(/Choose what went wrong/);
    expect(validateHelp(true, null, 'Any update?')).toBeNull();
    expect(validateHelp(false, 'LATE', 'Food was cold')).toBeNull();
  });
  it('enforces message length', () => {
    expect(validateHelp(true, null, ' a ')).toMatch(/little more/);
    expect(validateHelp(true, null, 'x'.repeat(HELP_MAX_LENGTH + 1))).toMatch(/under/);
  });
});

describe('GSTIN', () => {
  it('matches the backend pattern', () => {
    expect(gstinError('08AABCU9603R1ZX')).toBeNull();
    expect(gstinError('')).toBeNull();
    expect(gstinError('08AABCU9603R1Z')).toBeTruthy();
    expect(gstinError('XXAABCU9603R1ZX')).toBeTruthy();
  });
  it('cleans input to 15 uppercase alphanumerics', () => {
    expect(cleanGstin('08aabcu-9603 r1zx99')).toBe('08AABCU9603R1ZX');
  });
});

describe('kitchen coupon form', () => {
  const base: CouponFormState = { code: 'WELCOME10', title: 'Ten off', type: 'PERCENT', value: '10', minOrderValue: '0', maxDiscount: '100', validFrom: '2026-12-10', validTill: '2027-01-09', usageLimit: '', perUserLimit: '1' };
  it('accepts a sane percent coupon', () => expect(validateCoupon(base, DEFAULT_LIMITS, false)).toBeNull());
  it('enforces the configured bounds', () => {
    expect(validateCoupon({ ...base, value: '80' }, DEFAULT_LIMITS, false)).toMatch(/at most 50%/);
    expect(validateCoupon({ ...base, maxDiscount: '' }, DEFAULT_LIMITS, false)).toMatch(/maximum discount/);
    expect(validateCoupon({ ...base, maxDiscount: '500' }, DEFAULT_LIMITS, false)).toMatch(/maximum discount/);
    expect(validateCoupon({ ...base, type: 'FLAT', value: '300', minOrderValue: '900' }, DEFAULT_LIMITS, false)).toMatch(/at most ₹200/);
    expect(validateCoupon({ ...base, type: 'FLAT', value: '100', minOrderValue: '150' }, DEFAULT_LIMITS, false)).toMatch(/at least ₹200/);
    expect(validateCoupon({ ...base, validTill: '2027-06-01' }, DEFAULT_LIMITS, false)).toMatch(/at most 90 days/);
    expect(validateCoupon({ ...base, validTill: '2026-12-01' }, DEFAULT_LIMITS, false)).toMatch(/after the start/);
    expect(validateCoupon({ ...base, code: 'ab' }, DEFAULT_LIMITS, false)).toMatch(/4 to 16/);
    expect(validateCoupon({ ...base, code: 'ab' }, DEFAULT_LIMITS, true)).toBeNull(); // code is immutable on edit
  });
  it('builds a create body with IST day bounds and omits code/type on edit', () => {
    const create = couponBody(base, false);
    expect(create).toMatchObject({ code: 'WELCOME10', type: 'PERCENT', value: 10, maxDiscount: 100, perUserLimit: 1 });
    expect(create.validFrom).toBe('2026-12-09T18:30:00.000Z');
    expect(create.usageLimit).toBeUndefined();
    const edit = couponBody({ ...base, type: 'FLAT', value: '50', minOrderValue: '100' }, true);
    expect(edit.code).toBeUndefined();
    expect(edit.maxDiscount).toBeNull();
  });
});

describe("What's New", () => {
  it('lists the checkout features', () => {
    const titles = WHATS_NEW[0].items.map((i) => i.title);
    expect(titles).toEqual(expect.arrayContaining(['Add a tip for the kitchen', 'Order for later', 'Get help with an order']));
  });
});
