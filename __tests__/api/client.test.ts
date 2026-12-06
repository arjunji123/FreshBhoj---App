import { apiClient, ApiError, setSessionExpiredHandler, tokenStore } from '@api';
import { installFetch } from '../helpers/fetchMock';

const BASE = 'http://localhost:3000/api/v1'; // from jest.setup Config mock

// the client clears its shared refresh promise on the next macrotask
afterEach(() => new Promise<void>((r) => setTimeout(() => r(), 5)));

beforeEach(() => {
  tokenStore.clear();
  setSessionExpiredHandler(null);
});

describe('ApiError', () => {
  it('exposes flags derived from status/code', () => {
    expect(new ApiError('x', 0).isNetworkError).toBe(true);
    expect(new ApiError('x', 401).isUnauthorized).toBe(true);
    expect(new ApiError('x', 409, { code: 'CART_KITCHEN_CONFLICT' }).isKitchenConflict).toBe(true);
    expect(new ApiError('x', 400, { code: 'CART_KITCHEN_CONFLICT' }).isKitchenConflict).toBe(true);
    expect(new ApiError('x', 400, { code: 'PAYMENTS_DISABLED' }).isPaymentsDisabled).toBe(true);
    expect(new ApiError('x', 409, { code: 'COUPON_UNAVAILABLE' }).isCouponUnavailable).toBe(true);
    expect(new ApiError('x', 409, { code: 'CART_KITCHEN_CONFLICT' }).isCouponUnavailable).toBe(false);
    expect(new ApiError('x', 429).isRateLimited).toBe(true);
    expect(new ApiError('x', 429, { retryAfterSeconds: 42 }).retryAfterSeconds).toBe(42);
    expect(new ApiError('x', 429, { retryAfterSeconds: -1 }).retryAfterSeconds).toBeUndefined();
    expect(new ApiError('x', 400, { errors: ['a', 'b'] }).errors).toEqual(['a', 'b']);
  });
});

describe('apiClient request/response', () => {
  it('unwraps the {success,data} envelope and sends bearer + json headers', async () => {
    tokenStore.setTokens('AT', 'RT');
    const { calls } = installFetch(() => ({ status: 200, body: { success: true, data: { a: 1 } } }));
    await expect(apiClient.get('/x', { query: { q: 'hi' } })).resolves.toEqual({ a: 1 });
    expect(calls[0].url).toBe(`${BASE}/x?q=hi`);
    expect(calls[0].init.headers.Authorization).toBe('Bearer AT');
    expect(calls[0].init.headers['Content-Type']).toBe('application/json');
  });

  it('returns null (not the envelope) when data is null', async () => {
    installFetch(() => ({ status: 200, body: { success: true, data: null } }));
    await expect(apiClient.get('/default-address')).resolves.toBeNull();
  });

  it('handles 204/empty body', async () => {
    installFetch(() => ({ status: 204 }));
    await expect(apiClient.delete('/x')).resolves.toBeNull();
  });

  it('omits Authorization when skipAuth and omits Content-Type for FormData', async () => {
    tokenStore.setTokens('AT', 'RT');
    const { calls } = installFetch(() => ({ status: 200, body: { success: true, data: 1 } }));
    await apiClient.post('/a', { x: 1 }, { skipAuth: true });
    expect(calls[0].init.headers.Authorization).toBeUndefined();
    await apiClient.post('/b', new FormData());
    expect(calls[1].init.headers['Content-Type']).toBeUndefined();
  });

  it('repeats array query keys and drops empty values', async () => {
    const { calls } = installFetch(() => ({ status: 200, body: { success: true, data: [] } }));
    await apiClient.get('/m', { query: { goalTags: ['A', 'B'], q: '', n: null, page: 0 } });
    expect(calls[0].url).toBe(`${BASE}/m?goalTags=A&goalTags=B&page=0`);
  });

  it('joins the first two validation errors instead of the generic message', async () => {
    installFetch(() => ({ status: 400, body: { message: 'Validation failed', errors: ['Name is required', 'Email invalid', 'third'] } }));
    await expect(apiClient.post('/x', {})).rejects.toMatchObject({ message: 'Name is required. Email invalid', statusCode: 400 });
  });

  it('uses server message, then a friendly 5xx / generic fallback; HTML bodies are not shown', async () => {
    installFetch(() => ({ status: 403, body: { message: 'Nope' } }));
    await expect(apiClient.get('/x')).rejects.toMatchObject({ message: 'Nope' });
    installFetch(() => ({ status: 502, text: '<html>Bad gateway</html>' }));
    await expect(apiClient.get('/x')).rejects.toMatchObject({ message: 'Something went wrong on our side. Please try again.' });
    installFetch(() => ({ status: 404, text: '' }));
    await expect(apiClient.get('/x')).rejects.toMatchObject({ message: 'Something went wrong (404)' });
  });

  it('maps offline and abort to status-0 ApiErrors with distinct copy', async () => {
    installFetch(() => new TypeError('Network request failed'));
    await expect(apiClient.get('/x')).rejects.toMatchObject({ statusCode: 0, message: 'No internet connection. Please try again.' });
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    installFetch(() => abort);
    await expect(apiClient.get('/x')).rejects.toMatchObject({ statusCode: 0, message: expect.stringContaining('took too long') });
  });
});

describe('401 handling / token refresh', () => {
  it('refreshes once and retries with the new token', async () => {
    tokenStore.setTokens('OLD', 'RT');
    const { calls } = installFetch((url, init) => {
      if (url.endsWith('/auth/token/refresh')) return { status: 200, body: { success: true, data: { accessToken: 'NEW', refreshToken: 'RT2' } } };
      return init.headers.Authorization === 'Bearer NEW'
        ? { status: 200, body: { success: true, data: 'ok' } }
        : { status: 401, body: { message: 'expired' } };
    });
    await expect(apiClient.get('/secure')).resolves.toBe('ok');
    expect(tokenStore.getAccessToken()).toBe('NEW');
    expect(tokenStore.getRefreshToken()).toBe('RT2');
    expect(calls.map((c) => c.url.replace(BASE, ''))).toEqual(['/secure', '/auth/token/refresh', '/secure']);
  });

  it('shares ONE refresh between parallel 401s', async () => {
    tokenStore.setTokens('OLD', 'RT');
    const { calls } = installFetch((url, init) => {
      if (url.endsWith('/auth/token/refresh')) return { status: 200, body: { success: true, data: { accessToken: 'NEW', refreshToken: 'RT2' } } };
      return init.headers.Authorization === 'Bearer NEW' ? { status: 200, body: { success: true, data: 1 } } : { status: 401 };
    });
    await Promise.all([apiClient.get('/a'), apiClient.get('/b'), apiClient.get('/c')]);
    expect(calls.filter((c) => c.url.endsWith('/auth/token/refresh'))).toHaveLength(1);
  });

  it('rejected refresh clears tokens and fires the handler with the server reason when it is a ban', async () => {
    tokenStore.setTokens('OLD', 'RT');
    const handler = jest.fn();
    setSessionExpiredHandler(handler);
    installFetch((url) =>
      url.endsWith('/auth/token/refresh')
        ? { status: 401, body: { message: 'This account is no longer active' } }
        : { status: 401, body: { message: 'Unauthorized' } },
    );
    await expect(apiClient.get('/secure')).rejects.toMatchObject({ statusCode: 401 });
    expect(tokenStore.isAuthenticated()).toBe(false);
    expect(handler).toHaveBeenCalledWith('This account is no longer active');
  });

  it('plain expiry signs out silently (handler called with undefined reason)', async () => {
    tokenStore.setTokens('OLD', 'RT');
    const handler = jest.fn();
    setSessionExpiredHandler(handler);
    installFetch(() => ({ status: 401, body: { message: 'Invalid refresh token' } }));
    await expect(apiClient.get('/secure')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledWith(undefined);
  });

  it('keeps the session when refresh is unreachable (5xx / network)', async () => {
    tokenStore.setTokens('OLD', 'RT');
    const handler = jest.fn();
    setSessionExpiredHandler(handler);
    installFetch((url) => (url.endsWith('/auth/token/refresh') ? { status: 503 } : { status: 401 }));
    await expect(apiClient.get('/secure')).rejects.toMatchObject({ statusCode: 401 });
    expect(handler).not.toHaveBeenCalled();
    expect(tokenStore.getAccessToken()).toBe('OLD');
  });

  it('a guest 401 (no access token) never forces sign-out', async () => {
    const handler = jest.fn();
    setSessionExpiredHandler(handler);
    installFetch(() => ({ status: 401 }));
    await expect(apiClient.get('/secure')).rejects.toMatchObject({ statusCode: 401 });
    expect(handler).not.toHaveBeenCalled();
  });

  it('skipAuth 401 does not attempt a refresh', async () => {
    tokenStore.setTokens('A', 'R');
    const { calls } = installFetch(() => ({ status: 401, body: { message: 'bad otp' } }));
    await expect(apiClient.post('/auth/otp/verify', {}, { skipAuth: true })).rejects.toMatchObject({ message: 'bad otp' });
    expect(calls).toHaveLength(1);
  });
});
