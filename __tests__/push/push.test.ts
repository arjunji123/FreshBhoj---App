import { kitchensApi, notificationsApi, tokenStore } from '@api';
import { useAuthStore } from '@features/authentication/store/authStore';
import { useKitchenAuthStore } from '@features/kitchenPartner/store/kitchenAuthStore';
import { kitchenTokenStore } from '@features/kitchenPartner/api/kitchenTokenStore';
import { noopPushProvider, setPushProvider, type PushProvider } from '@features/notifications/push/pushProvider';
import {
  REREGISTER_AFTER_MS, getDeviceId, handleTokenRefresh, removePushToken, syncPushToken,
} from '@features/notifications/push/pushRegistration';
import {
  resolveCustomerTarget, resolveCustomerTargetAsync, resolveKitchenTarget, resolvePushTarget,
} from '@features/notifications/push/pushLinks';
import { installFetch } from '../helpers/fetchMock';

const BASE = 'http://localhost:3000/api/v1';
const okBody = { status: 200, body: { success: true, data: { id: 'd1', registered: true, removed: 1 } } };

function fakeProvider(over: Partial<PushProvider> = {}): PushProvider & { refresh: (t: string) => void; open: (p: any) => void } {
  const refreshListeners: Array<(t: string) => void> = [];
  const openListeners: Array<(p: any) => void> = [];
  return {
    isAvailable: true,
    requestPermission: async () => 'granted',
    getToken: async () => 'fcm-token-AAAAAAAAAAAAAAAAAAAA',
    onTokenRefresh: (l) => { refreshListeners.push(l); return () => undefined; },
    onNotificationOpened: (l) => { openListeners.push(l); return () => undefined; },
    ...over,
    refresh: (t) => refreshListeners.forEach((l) => l(t)),
    open: (p) => openListeners.forEach((l) => l(p)),
  };
}

beforeEach(async () => {
  jest.restoreAllMocks();
  setPushProvider(null);
  tokenStore.setTokens('AT', 'RT');
  // forget what earlier tests stored
  const { calls } = installFetch(() => okBody);
  await removePushToken('customer');
  await removePushToken('kitchen');
  void calls;
});
afterEach(() => new Promise<void>((r) => setTimeout(() => r(), 5)));

describe('push links (customer app)', () => {
  it.each([
    ['/orders', { name: 'Orders', params: { tab: 'orders' } }],
    ['/orders/abc-123', { name: 'OrderTracking', params: { orderId: 'abc-123' } }],
    ['/subscriptions', { name: 'Orders', params: { tab: 'subscriptions' } }],
    ['/subscriptions/s-9', { name: 'ManageSubscription', params: { subscriptionId: 's-9' } }],
    ['/wallet', { name: 'Wallet' }],
    ['/cart', { name: 'Cart' }],
    ['/referral', { name: 'Referral' }],
    ['/notifications', { name: 'NotificationInbox' }],
    ['/meal/m-1', { name: 'MealDetail', params: { mealId: 'm-1' } }],
    ['/explore', { name: 'MainTabs', params: { screen: 'Home' } }],
    ['/feed', { name: 'MainTabs', params: { screen: 'FoodFeed' } }],
    ['/orders/abc-123/', { name: 'OrderTracking', params: { orderId: 'abc-123' } }],
    ['/wallet?src=push', { name: 'Wallet' }],
  ])('%s opens the right screen', (link, expected) => {
    expect(resolveCustomerTarget(link)).toEqual(expected);
  });

  it.each([
    'https://evil.example/phish', '//evil.example', 'javascript:alert(1)', '/unknown', '/orders/a/b/c', '/wallet/extra',
    '', null, undefined, '/orders/<script>', '/k/', 'orders',
  ])('rejects %p', (link) => {
    expect(resolveCustomerTarget(link as any)).toBeNull();
  });

  it('resolves a /k/<slug> link to the kitchen id before navigating', async () => {
    const detail = jest.spyOn(kitchensApi, 'detail').mockResolvedValue({ id: 'k-uuid', name: 'Maa Rasoi' } as any);
    await expect(resolveCustomerTargetAsync('/k/maa-rasoi')).resolves.toEqual({ name: 'KitchenProfile', params: { kitchenId: 'k-uuid', kitchenName: 'Maa Rasoi' } });
    expect(detail).toHaveBeenCalledWith('maa-rasoi');
    detail.mockRejectedValue(new Error('404'));
    await expect(resolveCustomerTargetAsync('/k/gone')).resolves.toBeNull();
  });

  it('kitchen app links', async () => {
    expect(resolveKitchenTarget('/partner/orders')).toEqual({ name: 'KitchenTabs', params: { screen: 'KitchenOrders' } });
    expect(resolveKitchenTarget('/partner/payouts')).toEqual({ name: 'Payouts' });
    expect(resolveKitchenTarget('/partner/notifications')).toEqual({ name: 'Notifications' });
    expect(resolveKitchenTarget('/orders')).toBeNull();
    expect(resolveKitchenTarget('https://x.y')).toBeNull();
    await expect(resolvePushTarget('kitchen', '/partner/menu')).resolves.toEqual({ name: 'KitchenTabs', params: { screen: 'KitchenMenu' } });
    await expect(resolvePushTarget('customer', '/partner/menu')).resolves.toBeNull();
  });
});

describe('push registration adapter', () => {
  it('is a safe no-op without a native provider (the default)', async () => {
    expect(noopPushProvider.isAvailable).toBe(false);
    const { fn } = installFetch(() => okBody);
    await expect(syncPushToken('customer')).resolves.toBe('unavailable');
    expect(fn).not.toHaveBeenCalled();
  });

  it('registers once, skips an unchanged token, re-registers after the window or on rotation', async () => {
    setPushProvider(fakeProvider());
    const { calls } = installFetch(() => okBody);
    await expect(syncPushToken('customer')).resolves.toBe('registered');
    expect(calls[0].url).toBe(`${BASE}/customer/devices`);
    const sent = JSON.parse(calls[0].init.body);
    expect(sent).toMatchObject({ token: 'fcm-token-AAAAAAAAAAAAAAAAAAAA', platform: 'IOS', deviceId: getDeviceId() });
    expect(calls[0].init.headers.Authorization).toBe('Bearer AT');

    await expect(syncPushToken('customer')).resolves.toBe('unchanged');
    expect(calls).toHaveLength(1);

    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now + REREGISTER_AFTER_MS + 1000);
    await expect(syncPushToken('customer')).resolves.toBe('registered');
    expect(calls).toHaveLength(2);

    await expect(handleTokenRefresh('customer', 'fcm-token-ROTATED-BBBBBBBBBBB')).resolves.toBe('registered');
    expect(JSON.parse(calls[2].init.body)).toMatchObject({ token: 'fcm-token-ROTATED-BBBBBBBBBBB', deviceId: getDeviceId() });
  });

  it('keeps one stable device id per install', () => {
    expect(getDeviceId()).toBe(getDeviceId());
    expect(getDeviceId().length).toBeGreaterThan(8);
  });

  it('does nothing when permission is denied or there is no token, and survives API failures without remembering the token', async () => {
    const { fn } = installFetch(() => okBody);
    setPushProvider(fakeProvider({ requestPermission: async () => 'denied' }));
    await expect(syncPushToken('customer')).resolves.toBe('denied');
    setPushProvider(fakeProvider({ getToken: async () => null }));
    await expect(syncPushToken('customer')).resolves.toBe('no-token');
    setPushProvider(fakeProvider({ getToken: async () => { throw new Error('boom'); } }));
    await expect(syncPushToken('customer')).resolves.toBe('failed');
    expect(fn).not.toHaveBeenCalled();

    setPushProvider(fakeProvider());
    installFetch(() => ({ status: 500, body: { message: 'down' } }));
    await expect(syncPushToken('customer')).resolves.toBe('failed');
    const { calls } = installFetch(() => okBody);
    await expect(syncPushToken('customer')).resolves.toBe('registered'); // failure was not cached
    expect(calls).toHaveLength(1);
  });

  it('kitchen tokens go to the partner endpoint and are tracked separately', async () => {
    kitchenTokenStore.setTokens('KAT', 'KRT');
    setPushProvider(fakeProvider());
    const { calls } = installFetch(() => okBody);
    await syncPushToken('kitchen');
    expect(calls[0].url).toBe(`${BASE}/partner/devices`);
    expect(calls[0].init.headers.Authorization).toBe('Bearer KAT');
    await expect(syncPushToken('customer')).resolves.toBe('registered'); // customer slot is independent
    expect(calls[1].url).toBe(`${BASE}/customer/devices`);
  });

  it('removePushToken unregisters the stored token once and forgets it', async () => {
    setPushProvider(fakeProvider());
    installFetch(() => okBody);
    await syncPushToken('customer');
    const { calls } = installFetch(() => okBody);
    await removePushToken('customer');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(`${BASE}/customer/devices/unregister`);
    expect(JSON.parse(calls[0].init.body)).toEqual({ token: 'fcm-token-AAAAAAAAAAAAAAAAAAAA' });
    await removePushToken('customer');
    expect(calls).toHaveLength(1); // nothing stored any more
  });

  it('removePushToken never throws when the request fails', async () => {
    setPushProvider(fakeProvider());
    installFetch(() => okBody);
    await syncPushToken('customer');
    installFetch(() => new Error('offline'));
    await expect(removePushToken('customer')).resolves.toBeUndefined();
  });

  it('customer sign-out unregisters the token with the still-valid session, then clears it', async () => {
    jest.spyOn(require('@api').addressesApi, 'getDefault').mockResolvedValue(null);
    setPushProvider(fakeProvider());
    installFetch(() => okBody);
    await syncPushToken('customer');
    const { calls } = installFetch(() => okBody);
    useAuthStore.getState().signOut();
    expect(tokenStore.isAuthenticated()).toBe(false);
    await new Promise((r) => setTimeout(r, 5));
    expect(calls[0].url).toBe(`${BASE}/customer/devices/unregister`);
    expect(calls[0].init.headers.Authorization).toBe('Bearer AT');
  });

  it('kitchen sign-out unregisters too', async () => {
    kitchenTokenStore.setTokens('KAT', 'KRT');
    setPushProvider(fakeProvider());
    installFetch(() => okBody);
    await syncPushToken('kitchen');
    const { calls } = installFetch(() => okBody);
    useKitchenAuthStore.getState().signOut();
    await new Promise((r) => setTimeout(r, 5));
    expect(calls[0].url).toBe(`${BASE}/partner/devices/unregister`);
    expect(calls[0].init.headers.Authorization).toBe('Bearer KAT');
  });
});

describe('notification inbox API with offers (BROADCAST)', () => {
  it('filters the inbox by BROADCAST and encodes the broadcast id when marking read', async () => {
    const { calls } = installFetch((url) =>
      url.includes('/read')
        ? { status: 200, body: { success: true, data: { notificationId: 'broadcast:u1', category: 'BROADCAST', readAt: 'now', unreadCount: 0, categoryUnreadCount: 0, unreadByCategory: { ORDER: 0, SUBSCRIPTION: 0, WALLET: 0, BROADCAST: 0 } } } }
        : { status: 200, body: { success: true, data: { items: [{ id: 'broadcast:u1', category: 'BROADCAST', title: 'Offer', body: 'x', data: { deepLink: '/explore' }, isRead: false, createdAt: '2026-12-06T10:00:00Z' }], meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasNextPage: false }, unreadCount: 1 } } },
    );
    const inbox = await notificationsApi.inbox({ page: 1, limit: 20, category: 'BROADCAST' });
    expect(calls[0].url).toBe(`${BASE}/customer/notifications?page=1&limit=20&category=BROADCAST`);
    expect(inbox.items[0].data?.deepLink).toBe('/explore');
    const read = await notificationsApi.markRead('broadcast:u1');
    expect(calls[1].url).toBe(`${BASE}/customer/notifications/broadcast%3Au1/read`);
    expect(read.unreadByCategory.BROADCAST).toBe(0);
  });
});
