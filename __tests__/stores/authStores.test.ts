import { addressesApi, cartApi, tokenStore, queryClient, apiClient } from '@api';
import { useAuthStore } from '@features/authentication/store/authStore';
import { useKitchenAuthStore } from '@features/kitchenPartner/store/kitchenAuthStore';
import { kitchenTokenStore } from '@features/kitchenPartner/api/kitchenTokenStore';
import { AppAlert } from '@components/AppAlert';
import { installFetch } from '../helpers/fetchMock';

const user: any = { id: 'u1', phone: '+919876543210', fullName: 'Asha', email: 'a@b.c', status: 'ACTIVE' };

beforeEach(() => {
  tokenStore.clear();
  kitchenTokenStore.clear();
  useAuthStore.getState().reset();
  useKitchenAuthStore.setState({ isAuthenticated: false, account: null });
  jest.restoreAllMocks();
  jest.spyOn(addressesApi, 'getDefault').mockResolvedValue(null as any);
  jest.spyOn(cartApi, 'get' as any).mockResolvedValue({ items: [] } as any);
});
afterEach(() => new Promise<void>((r) => setTimeout(() => r(), 5)));

describe('customer auth store', () => {
  it('signIn for an existing active user authenticates and stores tokens', async () => {
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user, isNewUser: false } as any);
    const s = useAuthStore.getState();
    expect(s.isAuthenticated).toBe(true);
    expect(s.isProfilePending).toBe(false);
    expect(s.phoneNumber).toBe('9876543210');
    expect(tokenStore.getAccessToken()).toBe('A');
  });

  it('new user / PENDING_PROFILE is routed to profile completion, not authenticated', async () => {
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user, isNewUser: true } as any);
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: false, isProfilePending: true });
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user: { ...user, status: 'PENDING_PROFILE' }, isNewUser: false } as any);
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: false, isProfilePending: true });
  });

  it('restores location from the default address', async () => {
    jest.spyOn(addressesApi, 'getDefault').mockResolvedValue({ line1: '1 MG Rd', locality: 'Indiranagar', city: 'Bengaluru', latitude: 12.9, longitude: 77.6, pincode: '560038' } as any);
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user, isNewUser: false } as any);
    expect(useAuthStore.getState().location).toMatchObject({ city: 'Bengaluru', latitude: 12.9, pincode: '560038' });
  });

  it('signOut clears tokens, query cache and state', async () => {
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user, isNewUser: false } as any);
    queryClient.setQueryData(['cart'], { x: 1 });
    useAuthStore.getState().signOut();
    expect(tokenStore.isAuthenticated()).toBe(false);
    expect(queryClient.getQueryData(['cart'])).toBeUndefined();
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: false, user: null, phoneNumber: '' });
  });

  it('guest mode toggles and is cleared by signIn', async () => {
    useAuthStore.getState().continueAsGuest();
    expect(useAuthStore.getState().isGuest).toBe(true);
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user, isNewUser: false } as any);
    expect(useAuthStore.getState().isGuest).toBe(false);
  });

  it('session-expired from the API client signs out and alerts only when a reason is given', async () => {
    const alert = jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user, isNewUser: false } as any);
    installFetch((url) => (url.endsWith('/auth/token/refresh') ? { status: 401, body: { message: 'Your account has been suspended' } } : { status: 401 }));
    await expect(apiClient.get('/customer/profile')).rejects.toBeTruthy();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(alert).toHaveBeenCalledWith('Signed out', 'Your account has been suspended', expect.any(Array));
  });

  it('plain expiry signs out with NO alert', async () => {
    const alert = jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
    await new Promise<void>((r) => setTimeout(() => r(), 5));
    await useAuthStore.getState().signIn({ accessToken: 'A', refreshToken: 'R', user, isNewUser: false } as any);
    installFetch(() => ({ status: 401, body: { message: 'Unauthorized' } }));
    await expect(apiClient.get('/customer/profile')).rejects.toBeTruthy();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe('kitchen auth store', () => {
  const account: any = { id: 'k1', phone: '+919999999999' };

  it('signIn persists kitchen tokens separately from customer tokens', () => {
    useKitchenAuthStore.getState().signIn({ account, tokens: { accessToken: 'KA', refreshToken: 'KR' } as any });
    expect(useKitchenAuthStore.getState().isAuthenticated).toBe(true);
    expect(kitchenTokenStore.getAccessToken()).toBe('KA');
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it('signOut wipes kitchen tokens + cache but leaves customer tokens alone', () => {
    tokenStore.setTokens('CA', 'CR');
    useKitchenAuthStore.getState().signIn({ account, tokens: { accessToken: 'KA', refreshToken: 'KR' } as any });
    useKitchenAuthStore.getState().signOut();
    expect(kitchenTokenStore.isAuthenticated()).toBe(false);
    expect(useKitchenAuthStore.getState().account).toBeNull();
    expect(tokenStore.getAccessToken()).toBe('CA');
  });

  it('kitchen 401 with a suspension reason signs out and alerts', async () => {
    const alert = jest.spyOn(AppAlert, 'alert').mockImplementation(() => {});
    const { kitchenClient } = require('@features/kitchenPartner/api/kitchenClient');
    useKitchenAuthStore.getState().signIn({ account, tokens: { accessToken: 'KA', refreshToken: 'KR' } as any });
    installFetch((url) => (url.endsWith('/partner/auth/token/refresh') ? { status: 403, body: { message: 'Kitchen has been suspended' } } : { status: 401 }));
    await expect(kitchenClient.get('/partner/dashboard')).rejects.toBeTruthy();
    expect(useKitchenAuthStore.getState().isAuthenticated).toBe(false);
    expect(alert).toHaveBeenCalledWith('Signed out', 'Kitchen has been suspended', expect.any(Array));
  });
});
