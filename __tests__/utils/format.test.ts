import { formatCurrency, formatCompact, formatPhone, getInitials, humanizeEnum, formatRelativeTime, formatDate } from '@utils/format';
import { friendlyApiError } from '@utils/apiErrors';
import { toE164 } from '@api/endpoints/auth.api';
import { formatSignedPct, formatFieldName, formatLongDate } from '@features/kitchenPartner/utils/format';

describe('format', () => {
  it('currency uses Indian grouping, rounds, never shows paise, tolerates null/NaN', () => {
    expect(formatCurrency(1234567)).toBe('₹12,34,567');
    expect(formatCurrency(99.6)).toBe('₹100');
    expect(formatCurrency(0)).toBe('₹0');
    expect(formatCurrency(null)).toBe('₹0');
    expect(formatCurrency(NaN)).toBe('₹0');
    expect(formatCurrency(undefined)).toBe('₹0');
  });
  it('compact counters', () => {
    expect(formatCompact(999)).toBe('999');
    expect(formatCompact(1000)).toBe('1K');
    expect(formatCompact(12400)).toBe('12.4K');
    expect(formatCompact(150000)).toBe('1.5L');
    expect(formatCompact(20000000)).toBe('2Cr');
    expect(formatCompact(null)).toBe('0');
  });
  it('phone + E.164', () => {
    expect(formatPhone('+919876543210')).toBe('+91 98765 43210');
    expect(formatPhone('12345')).toBe('12345');
    expect(formatPhone(null)).toBe('');
    expect(toE164('98765 43210')).toBe('+919876543210');
    expect(toE164('+91 98765-43210')).toBe('+919876543210');
  });
  it('initials / enum humanizer', () => {
    expect(getInitials('Arjun Mehta')).toBe('AM');
    expect(getInitials('  priya  ')).toBe('P');
    expect(getInitials('')).toBe('FB');
    expect(humanizeEnum('HIGH_PROTEIN')).toBe('High Protein');
    expect(humanizeEnum(null)).toBe('');
  });
  it('relative time buckets', () => {
    const ago = (ms: number) => new Date(Date.now() - ms);
    expect(formatRelativeTime(ago(5_000))).toBe('Just now');
    expect(formatRelativeTime(ago(60_000))).toBe('1 min ago');
    expect(formatRelativeTime(ago(3 * 3600_000))).toBe('3 hours ago');
    expect(formatRelativeTime(ago(30 * 3600_000))).toBe('Yesterday');
    expect(formatRelativeTime(ago(3 * 86400_000))).toBe('3 days ago');
    expect(formatRelativeTime(ago(14 * 86400_000))).toBe('2 weeks ago');
    expect(formatRelativeTime(ago(400 * 86400_000))).toBe('1 year ago');
    expect(formatRelativeTime(null)).toBe('');
  });
  it('date helpers return "" for empty', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate('2026-09-03T10:00:00Z')).toMatch(/Sep.*2026/);
    expect(formatLongDate(null)).toBe('—');
  });
  it('kitchen formatters', () => {
    expect(formatSignedPct(12.5)).toBe('+12.5%');
    expect(formatSignedPct(-3)).toBe('-3.0%');
    expect(formatSignedPct(null)).toBe('—');
    expect(formatFieldName('dailyBudgetRs')).toBe('Daily Budget Rs');
    expect(formatFieldName('daily_budget')).toBe('Daily budget');
  });
});

describe('friendlyApiError', () => {
  it('429 with and without retry hint', () => {
    expect(friendlyApiError({ statusCode: 429, payload: { retryAfterSeconds: 30 } }, 'f')).toContain('30 seconds');
    expect(friendlyApiError({ statusCode: 429, payload: { retryAfterSeconds: 120 } }, 'f')).toContain('2 minutes');
    expect(friendlyApiError({ statusCode: 429 }, 'f')).toContain('wait a few minutes');
    expect(friendlyApiError({ statusCode: 200, code: 'RATE_LIMITED' }, 'f')).toContain('Too many attempts');
  });
  it('uses message, else fallback for non-API errors', () => {
    expect(friendlyApiError({ statusCode: 400, message: 'Bad' }, 'f')).toBe('Bad');
    expect(friendlyApiError(new Error('raw'), 'fallback')).toBe('fallback');
    expect(friendlyApiError(null, 'fallback')).toBe('fallback');
  });
});
