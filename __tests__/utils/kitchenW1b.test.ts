import { timingProblem, hhmmToMinutes } from '@features/kitchenPartner/utils/timing';
import { findNewOrderIds } from '@features/kitchenPartner/utils/newOrders';
import { exportRangeProblem } from '@features/kitchenPartner/components/EarningsExportCard';
import { friendlyApiError } from '@utils/apiErrors';

describe('timingProblem (parity with backend)', () => {
  it('accepts a normal window', () => expect(timingProblem('09:00', '14:00', false)).toBeNull());
  it('rejects end before start unless overnight', () => {
    expect(timingProblem('18:00', '02:00', false)).toMatch(/must be after opening/);
    expect(timingProblem('18:00', '02:00', true)).toBeNull();
  });
  it('rejects 00:01-00:00 and equal times', () => {
    expect(timingProblem('00:01', '00:00', false)).not.toBeNull();
    expect(timingProblem('09:00', '09:00', true)).toMatch(/different/);
  });
  it('rejects an overnight flag on a same-day window', () => {
    expect(timingProblem('09:00', '14:00', true)).toMatch(/after midnight/);
  });
  it('hhmmToMinutes', () => expect(hhmmToMinutes('01:30')).toBe(90));
});

describe('findNewOrderIds', () => {
  const o = (id: string, status = 'PLACED') => ({ id, status });
  it('does not alert on first load', () => expect(findNewOrderIds(null, [o('a')])).toEqual([]));
  it('alerts only for unseen PLACED orders', () => {
    expect(findNewOrderIds(new Set(['a']), [o('a'), o('b'), o('c', 'ACCEPTED')])).toEqual(['b']);
  });
});

describe('exportRangeProblem', () => {
  it('validates the range', () => {
    expect(exportRangeProblem('2026-12-01', '2026-12-31')).toBeNull();
    expect(exportRangeProblem('2026-12-05', '2026-12-01')).toMatch(/on or after/);
    expect(exportRangeProblem('x', '2026-12-01')).toMatch(/dates like/);
  });
});

describe('friendlyApiError ACCOUNT_SUSPENDED', () => {
  it('includes reason and support', () => {
    const err = { statusCode: 401, code: 'ACCOUNT_SUSPENDED', message: 'Suspended.', payload: { reason: 'Spam', support: { phone: '123' } } };
    expect(friendlyApiError(err, 'x')).toBe('Suspended.\nReason: Spam\nContact support: 123');
  });
});
