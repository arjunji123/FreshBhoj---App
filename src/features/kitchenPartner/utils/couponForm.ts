import type { KitchenCouponInput, KitchenCouponLimits } from '../api/kitchenPortal.api';

export interface CouponFormState {
  code: string;
  title: string;
  type: 'PERCENT' | 'FLAT';
  value: string;
  minOrderValue: string;
  maxDiscount: string;
  validFrom: string;
  validTill: string;
  usageLimit: string;
  perUserLimit: string;
}

const intOrNull = (v: string) => (v.trim() === '' ? null : Number(v));
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_LIMITS: KitchenCouponLimits = { maxPercent: 50, maxFlatRs: 200, maxMinOrderRs: 5000, maxValidityDays: 90, maxActive: 20 };

/** Same bounds the server enforces (the server stays the authority); null means the form can be sent. */
export function validateCoupon(f: CouponFormState, limits: KitchenCouponLimits, editing: boolean): string | null {
  if (!editing && !/^[A-Z0-9]{4,16}$/.test(f.code)) return 'Code must be 4 to 16 letters or digits.';
  if (f.title.trim().length < 3) return 'Give the offer a short title (at least 3 characters).';
  const value = intOrNull(f.value);
  if (value == null || !Number.isInteger(value) || value < 1) return 'Enter the discount as a whole number.';
  if (f.type === 'PERCENT' && value > limits.maxPercent) return `A percent coupon can be at most ${limits.maxPercent}%.`;
  if (f.type === 'FLAT' && value > limits.maxFlatRs) return `A flat coupon can be at most ₹${limits.maxFlatRs}.`;
  const min = intOrNull(f.minOrderValue) ?? 0;
  if (!Number.isInteger(min) || min < 0 || min > limits.maxMinOrderRs) return `Minimum order must be between ₹0 and ₹${limits.maxMinOrderRs}.`;
  if (f.type === 'FLAT' && min < value * 2) return `For a flat coupon, set a minimum order of at least ₹${value * 2} (twice the discount).`;
  if (f.type === 'PERCENT') {
    const cap = intOrNull(f.maxDiscount);
    if (cap == null || !Number.isInteger(cap) || cap < 1 || cap > limits.maxFlatRs) return `Set a maximum discount between ₹1 and ₹${limits.maxFlatRs}.`;
  }
  if (!DATE_RE.test(f.validFrom) || !DATE_RE.test(f.validTill)) return 'Dates must look like 2026-12-31.';
  if (f.validTill < f.validFrom) return 'The end date must be after the start date.';
  const days = (Date.parse(f.validTill) - Date.parse(f.validFrom)) / 86_400_000;
  if (days > limits.maxValidityDays) return `A coupon can be valid for at most ${limits.maxValidityDays} days.`;
  const lim = intOrNull(f.usageLimit);
  if (lim != null && (!Number.isInteger(lim) || lim < 1)) return 'Total uses must be a whole number, or leave it empty for no limit.';
  const per = intOrNull(f.perUserLimit);
  if (per == null || !Number.isInteger(per) || per < 1 || per > 10) return 'Uses per customer must be between 1 and 10.';
  return null;
}

/** Form to API body (IST day boundaries). */
export function couponBody(f: CouponFormState, editing: boolean): KitchenCouponInput {
  const body: KitchenCouponInput = {
    title: f.title.trim(),
    value: Number(f.value),
    minOrderValue: intOrNull(f.minOrderValue) ?? 0,
    maxDiscount: f.type === 'PERCENT' ? intOrNull(f.maxDiscount) : editing ? null : undefined,
    validFrom: new Date(`${f.validFrom}T00:00:00+05:30`).toISOString(),
    validTill: new Date(`${f.validTill}T23:59:59+05:30`).toISOString(),
    usageLimit: intOrNull(f.usageLimit),
    perUserLimit: intOrNull(f.perUserLimit) ?? 1,
  };
  if (!editing) {
    body.code = f.code;
    body.type = f.type;
    if (body.usageLimit === null) delete body.usageLimit;
  }
  return body;
}
