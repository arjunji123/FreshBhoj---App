import { ApiError } from '@api';
import { resolveLoginFlow } from '@features/authentication/utils/resolveLoginFlow';

const api = (identify: any, accountType: any = jest.fn()) => ({ identify, accountType } as any);

describe('resolveLoginFlow (/auth/identify)', () => {
  it('unknown number -> new customer', async () => {
    await expect(resolveLoginFlow('9876543210', api(async () => ({ isUser: false, isKitchen: false, isBlocked: false })))).resolves.toEqual({ kind: 'send', accountType: 'CUSTOMER' });
  });
  it('customer only -> customer; kitchen only -> kitchen', async () => {
    await expect(resolveLoginFlow('9', api(async () => ({ isUser: true, isKitchen: false, isBlocked: false })))).resolves.toEqual({ kind: 'send', accountType: 'CUSTOMER' });
    await expect(resolveLoginFlow('9', api(async () => ({ isUser: false, isKitchen: true, isBlocked: false })))).resolves.toEqual({ kind: 'send', accountType: 'KITCHEN' });
  });
  it('both -> chooser', async () => {
    await expect(resolveLoginFlow('9', api(async () => ({ isUser: true, isKitchen: true, isBlocked: false })))).resolves.toEqual({ kind: 'choose' });
  });
  it('blocked single account -> blocked (no OTP)', async () => {
    await expect(resolveLoginFlow('9', api(async () => ({ isUser: true, isKitchen: false, isBlocked: true })))).resolves.toEqual({ kind: 'blocked' });
    await expect(resolveLoginFlow('9', api(async () => ({ isUser: false, isKitchen: true, isBlocked: true })))).resolves.toEqual({ kind: 'blocked' });
  });
  it('blocked flag with both accounts still offers the chooser', async () => {
    await expect(resolveLoginFlow('9', api(async () => ({ isUser: true, isKitchen: true, isBlocked: true })))).resolves.toEqual({ kind: 'choose' });
  });
  it('404 from identify falls back to /auth/account-type', async () => {
    const fallback = jest.fn(async () => ({ accountType: 'KITCHEN' }));
    await expect(resolveLoginFlow('9', api(async () => { throw new ApiError('nf', 404); }, fallback))).resolves.toEqual({ kind: 'send', accountType: 'KITCHEN' });
    expect(fallback).toHaveBeenCalled();
  });
  it('non-404 errors (network, 500, 429) propagate', async () => {
    const fallback = jest.fn();
    await expect(resolveLoginFlow('9', api(async () => { throw new ApiError('off', 0); }, fallback))).rejects.toMatchObject({ statusCode: 0 });
    await expect(resolveLoginFlow('9', api(async () => { throw new Error('x'); }, fallback))).rejects.toThrow('x');
    expect(fallback).not.toHaveBeenCalled();
  });
});
