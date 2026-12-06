import { kitchenClient, KitchenApiError, setKitchenSessionExpiredHandler, suspensionMessage } from '@features/kitchenPartner/api/kitchenClient';
import { kitchenTokenStore } from '@features/kitchenPartner/api/kitchenTokenStore';
import { tokenStore } from '@api';
import { installFetch } from '../helpers/fetchMock';

// the client clears its shared refresh promise on the next macrotask
afterEach(() => new Promise<void>((r) => setTimeout(() => r(), 5)));

beforeEach(() => {
  kitchenTokenStore.clear();
  tokenStore.clear();
  setKitchenSessionExpiredHandler(null);
});

describe('kitchenClient response shape (documented behaviour)', () => {
  it('returns json.data when the envelope has data', async () => {
    installFetch(() => ({ status: 200, body: { success: true, data: { id: 1 } } }));
    await expect(kitchenClient.get('/partner/x')).resolves.toEqual({ id: 1 });
  });

  it('falls back to the WHOLE json when there is no `data` key (`data ?? json`)', async () => {
    installFetch(() => ({ status: 200, body: { items: [1, 2] } }));
    await expect(kitchenClient.get('/partner/x')).resolves.toEqual({ items: [1, 2] });
  });

  it('DIFFERS from apiClient: envelope with data:null returns the envelope, not null', async () => {
    installFetch(() => ({ status: 200, body: { success: true, data: null } }));
    await expect(kitchenClient.get('/partner/x')).resolves.toEqual({ success: true, data: null });
  });

  it('empty 204 body resolves to null', async () => {
    installFetch(() => ({ status: 204 }));
    await expect(kitchenClient.delete('/partner/x')).resolves.toBeNull();
  });
});

describe('kitchenClient errors', () => {
  it('joins validation errors; supports legacy message[]', async () => {
    installFetch(() => ({ status: 400, body: { message: 'Validation failed', errors: ['A', 'B', 'C'] } }));
    await expect(kitchenClient.post('/partner/x', {})).rejects.toMatchObject({ message: 'A. B' });
    installFetch(() => ({ status: 400, body: { message: ['one', 'two'] } }));
    await expect(kitchenClient.post('/partner/x', {})).rejects.toMatchObject({ message: 'one. two' });
  });

  it('network failure -> status 0', async () => {
    installFetch(() => new TypeError('Network request failed'));
    await expect(kitchenClient.get('/partner/x')).rejects.toMatchObject({ statusCode: 0 });
    expect(new KitchenApiError('x', 0).isNetworkError).toBe(true);
  });

  it('non-JSON error body is surfaced as message text', async () => {
    installFetch(() => ({ status: 500, text: 'boom' }));
    await expect(kitchenClient.get('/partner/x')).rejects.toMatchObject({ message: 'boom' });
  });
});

describe('kitchen 401 / refresh', () => {
  it('refreshes via /partner/auth/token/refresh and retries', async () => {
    kitchenTokenStore.setTokens('OLD', 'RT');
    const { calls } = installFetch((url, init) => {
      if (url.endsWith('/partner/auth/token/refresh')) return { status: 200, body: { success: true, data: { accessToken: 'NEW', refreshToken: 'RT2' } } };
      return init.headers.Authorization === 'Bearer NEW' ? { status: 200, body: { data: 'ok' } } : { status: 401 };
    });
    await expect(kitchenClient.get('/partner/secure')).resolves.toBe('ok');
    expect(kitchenTokenStore.getAccessToken()).toBe('NEW');
    expect(calls).toHaveLength(3);
  });

  it('rejected refresh clears ONLY kitchen tokens and passes suspension reason', async () => {
    kitchenTokenStore.setTokens('OLD', 'RT');
    tokenStore.setTokens('CUST', 'CUSTRT');
    const handler = jest.fn();
    setKitchenSessionExpiredHandler(handler);
    installFetch((url) =>
      url.endsWith('/partner/auth/token/refresh')
        ? { status: 403, body: { message: 'Kitchen suspended by admin' } }
        : { status: 401, body: { message: 'Unauthorized' } },
    );
    await expect(kitchenClient.get('/partner/secure')).rejects.toMatchObject({ statusCode: 401 });
    expect(kitchenTokenStore.isAuthenticated()).toBe(false);
    expect(tokenStore.getAccessToken()).toBe('CUST');
    expect(handler).toHaveBeenCalledWith('Kitchen suspended by admin');
  });

  it('banned kitchens also get the server reason (parity with the customer client)', async () => {
    kitchenTokenStore.setTokens('OLD', 'RT');
    const handler = jest.fn();
    setKitchenSessionExpiredHandler(handler);
    installFetch((url) => (url.endsWith('/partner/auth/token/refresh') ? { status: 401, body: { message: 'Account banned' } } : { status: 401 }));
    await expect(kitchenClient.get('/partner/secure')).rejects.toBeTruthy();
    expect(handler).toHaveBeenCalledWith('Account banned');
  });

  it('unreachable refresh keeps the session and surfaces an offline error', async () => {
    kitchenTokenStore.setTokens('OLD', 'RT');
    const handler = jest.fn();
    setKitchenSessionExpiredHandler(handler);
    installFetch((url) => (url.endsWith('/partner/auth/token/refresh') ? { status: 502 } : { status: 401 }));
    await expect(kitchenClient.get('/partner/secure')).rejects.toMatchObject({ statusCode: 0 });
    expect(handler).not.toHaveBeenCalled();
    expect(kitchenTokenStore.getAccessToken()).toBe('OLD');
  });
});

describe('structured ACCOUNT_SUSPENDED (moderation reason + support)', () => {
  const body = {
    message: 'Your kitchen has been suspended.',
    code: 'ACCOUNT_SUSPENDED',
    reason: 'Hygiene complaint',
    support: { phone: '+91 99999 00000', email: 'help@freshbhoj.com' },
  };

  it('suspensionMessage builds reason + contact, ignores other bodies', () => {
    expect(suspensionMessage(body)).toBe(
      'Your kitchen has been suspended.\nReason: Hygiene complaint\nContact support: +91 99999 00000 / help@freshbhoj.com',
    );
    expect(suspensionMessage({ message: 'nope' })).toBeUndefined();
    expect(suspensionMessage({ code: 'ACCOUNT_SUSPENDED' })).toContain('suspended');
  });

  it('refresh failure hands the full reason to the session-expired handler', async () => {
    kitchenTokenStore.setTokens('OLD', 'RT');
    const handler = jest.fn();
    setKitchenSessionExpiredHandler(handler);
    installFetch((url) => (url.endsWith('/partner/auth/token/refresh') ? { status: 401, body } : { status: 401, body: { message: 'Unauthorized' } }));
    await expect(kitchenClient.get('/partner/secure')).rejects.toBeTruthy();
    expect(handler).toHaveBeenCalledWith(expect.stringContaining('Reason: Hygiene complaint'));
    expect(handler).toHaveBeenCalledWith(expect.stringContaining('help@freshbhoj.com'));
  });
});
